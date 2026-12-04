import type { Club, CompetitionDefinition, CupRulesDefinition, Fixture, LeagueDefinition, NewsItem, UefaQualification, WorldDataPack, WorldState } from "../domain/types";
import { ASSOCIATIONS, ASSOCIATION_BY_ID } from "../data/associations";
import { clubRatingFromElo, getAssociationClubRatingBaseline } from "../data/clubEloRatings";
import { buildUefaCompetitionDefinitions } from "../data/uefaFormats";
import { getUefaAssociationAccess, getUefaAssociationRoutes, UEFA_ACCESS_LIST_SEASON } from "../data/uefaAccessList2027_28";
import { progressUefaQualifying, scheduleUefaQualifyingDraws, startUefaLeaguePhases } from "./uefaQualifying";
import { generateSquad } from "./playerGenerator";
import { generateRoundRobinFixtures, generateKnockoutRound, generateSeededKnockoutRound } from "./fixtures";
import { calculateLeagueTable } from "./competition";
import { createLiveMatch, recordMatchForPlayers, simulateMatch, stepLiveMatch } from "./match";
import { advanceSeasonLifecycle } from "./lifecycle";
import { SeededRandom, clamp } from "./random";

export function createEmptyWorld(seed = 20261202): WorldState {
  return {
    schemaVersion: 1, worldId: `world-${seed}`, worldName: "European Football Universe",
    seed, date: "2026-07-01", season: "2026/27", dayNumber: 1,
    associations: structuredClone(ASSOCIATIONS), clubs: [], players: [], leagues: [],
    competitions: buildUefaCompetitionDefinitions("2026/27"), fixtures: [], news: [],
    retiredPlayers: [], watchedMatch: null, dataMode: "empty", uefaQualifications: [],
    dataCoverage: { complete: false, loadedAssociations: [], missingAssociations: ASSOCIATIONS.map((association) => association.id), missingDivisions: [], missingCups: [], missingFormats: [], missingUefa: [] }
  };
}

export function createWorldFromDataPack(pack: WorldDataPack, seed = pack.seed ?? 20261202): WorldState {
  validateDataPack(pack);
  const leagues: LeagueDefinition[] = pack.leagues.map((item) => ({
    id: item.id, associationId: item.associationId, name: item.name, tier: item.tier,
    clubIds: [...item.clubIds], teams: item.clubIds.length, legs: item.legs,
    pointsForWin: item.pointsForWin ?? 3, promotionPlaces: item.promotionPlaces ?? 0,
    relegationPlaces: item.relegationPlaces ?? 0, playoffPlaces: item.playoffPlaces ?? 0,
    playoffFormat: item.playoffFormat, tieBreakers: item.tieBreakers ?? [],
    calendarType: item.calendarType ?? "split-season",
    splitAfterRounds: item.splitAfterRounds, splitGroups: item.splitGroups,
    splitGroupSizes: item.splitGroupSizes, splitGroupLegs: item.splitGroupLegs,
    splitGroupNames: item.splitGroupNames, splitPointsPolicy: item.splitPointsPolicy,
    splitGroupPointsPolicies: item.splitGroupPointsPolicies, splitGoalDifferencePolicy: item.splitGoalDifferencePolicy,
    splitGroupHomeTargets: item.splitGroupHomeTargets,
    placementPlayoff: item.placementPlayoff, formatVerification: item.formatVerification,
    formatSource: item.formatSource, formatNotes: item.formatNotes,
    seasonStart: item.seasonStart, seasonEnd: item.seasonEnd,
    verification: item.verification, source: item.source, season: item.season ?? pack.season
  }));
  const leagueById = new Map(leagues.map((league) => [league.id, league]));
  const clubs: Club[] = pack.clubs.map((entry) => {
    const league = entry.cupOnly ? undefined : leagueById.get(entry.leagueId);
    // A stable competition prior is only a fallback for clubs without a sourced Elo record.
    // It deliberately avoids the old random league-tier ratings, which could reorder
    // established clubs arbitrarily every time a world was created.
    const stableHash = entry.id.split("").reduce((hash, character) =>
      (Math.imul(hash, 31) + character.charCodeAt(0)) | 0, 7);
    const offset = (Math.abs(stableHash) % 11) - 5;
    const associationPrior = getAssociationClubRatingBaseline(entry.nation);
    // Associations without a ClubElo sample use a conservative European baseline;
    // small associations with a sample inherit their real, much lower rating band.
    const baseline = league
      ? clamp((associationPrior ?? 54) - (league.tier - 1) * 8 + offset, 0, 99)
      : clamp((associationPrior ?? 30) - 8 + offset, 0, 99);
    const baseRating = clamp(Math.round(entry.baseRating ?? (entry.eloRating !== undefined
      ? clubRatingFromElo(entry.eloRating) : baseline)), 0, 99);
    return {
      id: entry.id, name: entry.name, shortName: entry.shortName ?? entry.name,
      nation: entry.nation, city: entry.city ?? "", leagueId: league?.id ?? "", cupOnly: entry.cupOnly,
      tier: league?.tier ?? 0, baseRating, currentRating: baseRating, reputation: entry.reputation ?? baseRating,
      eloRating: entry.eloRating, eloAsOf: entry.eloAsOf, eloSource: entry.eloSource,
      ratingSource: entry.eloRating !== undefined ? "ClubElo" : "Estimated competition prior",
      stadium: entry.stadium ?? "", foundedYear: entry.foundedYear ?? 0,
      seasonStats: { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 }, history: []
    };
  });
  const players = clubs.flatMap((club, index) => {
    const league = leagueById.get(club.leagueId);
    return generateSquad(club, seed + index * 37, league?.season ?? pack.season);
  });
  const fixtures: Fixture[] = leagues.flatMap((league, index) => {
    const initialStage = league.splitAfterRounds && league.splitGroups ? "Regular season" : "League";
    return generateRoundRobinFixtures(league.clubIds, league.id, league.seasonStart ?? "2026-08-01",
      league.legs, seed + index * 991, league.season ?? pack.season, initialStage);
  });
  const competitions: CompetitionDefinition[] = [
    ...leagues.map((league): CompetitionDefinition => ({
      id: league.id, name: league.name, shortName: league.name, kind: "league",
      associationId: league.associationId, season: league.season ?? pack.season, calendarType: league.calendarType,
      format: league.teams + " teams · " + league.legs + " meetings · " + ((league.teams - 1) * league.legs) + " regular rounds" + (league.splitGroups ? " · " + league.splitGroups + " final groups" : ""),
      entrantClubIds: [...league.clubIds], status: "active", verification: league.verification, source: league.source
    })),
    ...buildUefaCompetitionDefinitions(pack.season),
    ...(pack.domesticCompetitions ?? []).map((item): CompetitionDefinition => ({
      id: item.id, name: item.name, shortName: item.shortName, kind: item.kind,
      associationId: item.associationId, season: item.season ?? pack.season, calendarType: item.calendarType, format: item.format,
      entrantClubIds: [...item.entrantClubIds], cupRules: item.cupRules,
      researchLevel: item.researchLevel, knownEntrantCount: item.knownEntrantCount, missingData: item.missingData,
      status: "scheduled", verification: item.verification, source: item.source
    }))
  ];
  for (const competition of competitions) {
    if (competition.kind !== "cup" || !competition.cupRules?.rounds.length) continue;
    const firstRound = competition.cupRules.rounds[0];
    if (!firstRound.dates?.length) continue;
    const entryRoundByClub = competition.cupRules.entryRoundByClub;
    const initialEntrants = competition.entrantClubIds.filter((clubId) =>
      (entryRoundByClub[clubId] ?? 0) === 0
    );
    if (initialEntrants.length < 2 || initialEntrants.length % 2 !== 0) {
      throw new Error("The initial entrant list for " + competition.name + " must contain an even number of teams.");
    }
    fixtures.push(...generateKnockoutRound(
      initialEntrants, competition.id, 1, firstRound.dates[0],
      seed + competition.id.length * 101, firstRound.twoLegged ?? false,
      competition.season, firstRound.name, firstRound.dates,
      firstRound.secondLegDates, competition.cupRules.fixedPairingsByRound?.[0]
    ));
  }
  const world: WorldState = {
    schemaVersion: 1, worldId: `world-${seed}`, worldName: "European Football Universe",
    seed, date: pack.leagues.map((league) => league.seasonStart).sort()[0] ?? "2026-07-01",
    season: pack.season, dayNumber: 1, associations: structuredClone(ASSOCIATIONS),
    clubs, players, leagues, competitions, fixtures, news: [], retiredPlayers: [],
    dataAssumptions: [...(pack.assumptions ?? [])], uefaQualifications: [],
    watchedMatch: null, dataMode: "real_data_pack",
    dataCoverage: (() => {
      const loadedAssociations = [...new Set([...leagues.map((league) => league.associationId), ...clubs.map((club) => club.nation)])].sort();
      const missingAssociations = ASSOCIATIONS.filter((association) => !loadedAssociations.includes(association.id)).map((association) => association.id);
      const missingDivisions = [...(pack.coverage?.missingDivisions ?? [])];
      const missingCups = [...(pack.coverage?.missingCups ?? [])];
      const missingFormats = [...(pack.coverage?.missingFormats ?? [])];
      const missingUefa = [...(pack.coverage?.missingUefa ?? [])];
      return {
        complete: pack.coverage?.complete === true && missingAssociations.length === 0 &&
          missingDivisions.length === 0 && missingCups.length === 0 && missingFormats.length === 0 && missingUefa.length === 0,
        loadedAssociations,
        missingAssociations,
        missingDivisions,
        missingCups,
        missingFormats,
        missingUefa
      };
    })()
  };
  world.news.push({
    id: "world-created", date: world.date, category: "world",
    headline: `${pack.season} European football universe created`,
    body: `${clubs.length} sourced clubs and ${leagues.length} domestic league divisions were loaded from the selected data pack. Player identities and squads are fictional and generated for this world.`,
    clubIds: [], playerIds: []
  });
  return world;
}

export function validateDataPack(pack: WorldDataPack): void {
  if (pack.kind !== "footy-universe-data-pack" || pack.schemaVersion !== 1) throw new Error("Unsupported data pack format.");
  if (!pack.season || !Array.isArray(pack.clubs) || !Array.isArray(pack.leagues) || pack.clubs.length === 0 ||
    (pack.leagues.length === 0 && !(pack.domesticCompetitions?.length))) {
    throw new Error("The data pack must include real clubs and at least one league or domestic cup competition.");
  }
  if (!pack.sourceManifest?.length) throw new Error("A source manifest is required for every imported data pack.");
  const associationIds = new Set(ASSOCIATIONS.map((association) => association.id));
  const clubs = new Map<string, typeof pack.clubs[number]>();
  for (const club of pack.clubs) {
    if (!club.id || !club.name || !associationIds.has(club.nation)) throw new Error(`Invalid club record: ${club.id || club.name || "unknown"}.`);
    if (!club.cupOnly && !club.leagueId) throw new Error("League-affiliated club " + club.name + " is missing its league ID.");
    if (club.cupOnly && club.leagueId) throw new Error("Cup-only entrant " + club.name + " must not be assigned to a domestic league.");
    if (clubs.has(club.id)) throw new Error(`Duplicate club ID: ${club.id}.`);
    clubs.set(club.id, club);
    if (club.baseRating !== undefined && (club.baseRating < 0 || club.baseRating > 99)) throw new Error(`Club rating outside 0–99: ${club.name}.`);
  }
  const leagueIds = new Set<string>();
  for (const league of pack.leagues) {
    if (!league.id || leagueIds.has(league.id)) throw new Error(`Missing or duplicate league ID: ${league.id}.`);
    if (!associationIds.has(league.associationId)) throw new Error(`Unknown association for league ${league.name}.`);
    if (!league.clubIds.length || !Number.isInteger(league.legs) || league.legs < 1 || league.legs > 4) {
      throw new Error("Invalid league structure: " + league.name + ". Round-robin leagues must have one to four meetings per opponent.");
    }
    if (!league.seasonStart || !league.seasonEnd || !league.source) throw new Error("League " + league.name + " is missing season dates or a source.");
    if ((league.splitAfterRounds !== undefined) !== (league.splitGroups !== undefined)) {
      throw new Error("Split league " + league.name + " must define both splitAfterRounds and splitGroups.");
    }
    if (league.splitGroups !== undefined) {
      if (!Number.isInteger(league.splitGroups) || league.splitGroups < 2 || !Number.isInteger(league.splitAfterRounds) || league.splitAfterRounds! < 1) {
        throw new Error("Invalid split settings for " + league.name + ".");
      }
      const sizes = deriveSplitGroupSizes(league.clubIds.length, league.splitGroups, league.splitGroupSizes);
      if (sizes.length !== league.splitGroups || sizes.some((size) => !Number.isInteger(size) || size < 2) ||
        sizes.reduce((total, size) => total + size, 0) !== league.clubIds.length) {
        throw new Error("Split group sizes do not match the clubs in " + league.name + ".");
      }
      const expectedRegularRounds = (league.clubIds.length % 2 === 0 ? league.clubIds.length - 1 : league.clubIds.length) * league.legs;
      if (league.splitAfterRounds !== expectedRegularRounds) {
        throw new Error("Split league " + league.name + " requires " + expectedRegularRounds + " generated regular-season rounds, not " + league.splitAfterRounds + ".");
      }
      if (!league.splitPointsPolicy && !league.splitGroupPointsPolicies) throw new Error("Split league " + league.name + " needs an explicit points-carry policy; unresolved rules must not be guessed.");
      if (league.splitGroupPointsPolicies && (
        league.splitGroupPointsPolicies.length !== league.splitGroups ||
        league.splitGroupPointsPolicies.some((policy) => !["carry", "halve-floor", "halve-nearest", "reset"].includes(policy))
      )) throw new Error("Split league " + league.name + " has invalid group-specific points-carry policies.");
      if (!league.splitGoalDifferencePolicy) throw new Error("Split league " + league.name + " needs an explicit goal-difference policy.");
      if (!league.splitGroupLegs || league.splitGroupLegs.length !== league.splitGroups ||
        league.splitGroupLegs.some((legs, index) => !Number.isInteger(legs) || legs < 0 || legs > 3 ||
          (legs === 0 && league.placementPlayoff?.groupIndex !== index))) {
        throw new Error("Split league " + league.name + " needs a valid meeting count for every final group.");
      }
      if (league.placementPlayoff && (!Number.isInteger(league.placementPlayoff.groupIndex) || league.placementPlayoff.groupIndex < 0 || league.placementPlayoff.groupIndex >= league.splitGroups || sizes[league.placementPlayoff.groupIndex] !== 4)) {
        throw new Error("League placement play-off requires a four-club split group in " + league.name + ".");
      }
      if (league.splitGroupHomeTargets) {
        if (league.splitGroupHomeTargets.length !== league.splitGroups) {
          throw new Error("Invalid split-group home allocations for " + league.name + ".");
        }
        for (let index = 0; index < league.splitGroupHomeTargets.length; index++) {
          const targets = league.splitGroupHomeTargets[index];
          if (targets.length > 0 && (
            targets.length !== sizes[index] ||
            targets.some((value) => !Number.isInteger(value) || value < 0) ||
            targets.reduce((sum, value) => sum + value, 0) !== sizes[index] * (sizes[index] - 1) / 2
          )) {
            throw new Error("Invalid split-group home allocations for " + league.name + ".");
          }
        }
      }
      if (league.splitGroupNames && (league.splitGroupNames.length !== league.splitGroups || new Set(league.splitGroupNames).size !== league.splitGroupNames.length)) {
        throw new Error("Split group names must be unique and match the groups in " + league.name + ".");
      }
    }
    leagueIds.add(league.id);
  }
  const assigned = new Set<string>();
  for (const league of pack.leagues) for (const clubId of league.clubIds) {
    const club = clubs.get(clubId);
    if (!club) throw new Error(`League ${league.name} references missing club ${clubId}.`);
    if (club.leagueId !== league.id) throw new Error(`Club ${club.name} has a mismatched league assignment.`);
    if (assigned.has(clubId)) throw new Error(`Club ${club.name} is assigned to multiple divisions in the same season.`);
    assigned.add(clubId);
  }
  const leagueClubCount = pack.clubs.filter((club) => !club.cupOnly).length;
  if (assigned.size !== leagueClubCount) throw new Error("Every league-affiliated club must belong to exactly one league division in the data pack.");

  const competitionIds = new Set(leagueIds);
  for (const competition of pack.domesticCompetitions ?? []) {
    if (!competition.id || competitionIds.has(competition.id)) throw new Error("Missing or duplicate domestic competition ID: " + competition.id + ".");
    if (!associationIds.has(competition.associationId)) throw new Error("Unknown association for domestic competition " + competition.name + ".");
    const isCupResearchStub = competition.kind === "cup" && competition.entrantClubIds.length === 0 &&
      Boolean(competition.researchLevel) && Boolean(competition.source) && !competition.cupRules;
    if (competition.entrantClubIds.length < 2 && !isCupResearchStub) {
      throw new Error("Domestic competition " + competition.name + " needs at least two entrants or a sourced research-only record.");
    }
    if (new Set(competition.entrantClubIds).size !== competition.entrantClubIds.length) {
      throw new Error("Domestic competition " + competition.name + " contains duplicate entrants.");
    }
    for (const clubId of competition.entrantClubIds) {
      if (!clubs.has(clubId)) throw new Error("Domestic competition " + competition.name + " references missing club " + clubId + ".");
    }
    if (competition.cupRules) {
      if (!competition.cupRules.rounds.length) throw new Error("Cup " + competition.name + " needs at least one round definition.");
      const roundNames = competition.cupRules.rounds.map((round) => round.name);
      if (roundNames.some((name) => !name) || new Set(roundNames).size !== roundNames.length) {
        throw new Error("Cup " + competition.name + " has missing or duplicate round names.");
      }
      const entryMap = competition.cupRules.entryRoundByClub;
      for (const clubId of competition.entrantClubIds) {
        const entryRound = entryMap[clubId] ?? 0;
        if (!Number.isInteger(entryRound) || entryRound < 0 || entryRound >= competition.cupRules.rounds.length) {
          throw new Error("Cup " + competition.name + " has an invalid entry round for " + clubId + ".");
        }
      }
      const initialEntrants = competition.entrantClubIds.filter((clubId) => (entryMap[clubId] ?? 0) === 0);
      if (initialEntrants.length < 2 || initialEntrants.length % 2 !== 0) {
        throw new Error("Cup " + competition.name + " must begin with an even number of active entrants.");
      }
    }
    competitionIds.add(competition.id);
  }
}

export function getLeagueTable(world: WorldState, leagueId: string) {
  const league = world.leagues.find((item) => item.id === leagueId);
  if (!league) return [];
  const clubs = world.clubs.filter((club) => league.clubIds.includes(club.id));
  const season = league.season ?? world.season;
  const fixtures = world.fixtures.filter((fixture) => fixture.competitionId === leagueId && (!fixture.season || fixture.season === season));
  return calculateSplitLeagueTable(league, clubs, fixtures);
}
export function resolveDomesticUefaQualifications(
  world: WorldState,
  targetSeason = UEFA_ACCESS_LIST_SEASON,
  associationIds: string[] = ASSOCIATIONS.map((association) => association.id)
): UefaQualification[] {
  if (targetSeason !== UEFA_ACCESS_LIST_SEASON) return [];
  const requested = new Set(associationIds);
  const resolved: UefaQualification[] = [];
  const codes = {
    ucl: "uefa-champions-league",
    uel: "uefa-europa-league",
    uecl: "uefa-conference-league"
  } as const;

  for (const associationId of requested) {
    const routes = getUefaAssociationRoutes(associationId);
    if (!routes.length) continue;
    const league = world.leagues.find((item) => item.associationId === associationId && item.tier === 1);
    const table = league ? getLeagueTable(world, league.id) : [];
    if (league) {
      const leagueSeason = league.season ?? world.season;
      const leagueFixtures = world.fixtures.filter((fixture) =>
        fixture.competitionId === league.id && (!fixture.season || fixture.season === leagueSeason)
      );
      if (!leagueFixtures.length || leagueFixtures.some((fixture) => fixture.status !== "played")) continue;
    }
    const cupSeason = league?.season ?? world.season;
    const cupsByCompetition = new Map<"ucl" | "uel" | "uecl", string>();
    const pendingCupRoutes = new Set<"ucl" | "uel" | "uecl">();
    for (const domesticCup of world.competitions) {
      if (domesticCup.kind !== "cup" || domesticCup.associationId !== associationId ||
        domesticCup.season !== cupSeason || !domesticCup.cupRules?.winnerQualification) continue;
      const target = domesticCup.cupRules.winnerQualification.competition;
      if (domesticCup.status === "completed" && domesticCup.winnerClubId) {
        cupsByCompetition.set(target, domesticCup.winnerClubId);
      } else {
        pendingCupRoutes.add(target);
      }
    }
    if (routes.some((route) => route.sourceSelector === "cup-winner" &&
      pendingCupRoutes.has(route.competition))) continue;
    const selectedClubIds = new Set<string>();

    const addQualification = (
      clubId: string,
      route: typeof routes[number],
      sourceSelector: "league-position" | "cup-winner" | "cup-winner-replacement",
      domesticPosition?: number
    ) => {
      if (selectedClubIds.has(clubId) || !world.clubs.some((club) => club.id === clubId)) return false;
      selectedClubIds.add(clubId);
      resolved.push({
        id: targetSeason + "-" + associationId + "-" + route.competition + "-" + clubId,
        season: targetSeason, associationId, associationRank: getUefaAssociationAccess(associationId)?.rank ?? 0,
        clubId, competition: route.competition, entryStage: route.entryStage,
        entryRound: route.entryRound, path: route.path, sourceSelector, domesticPosition,
        accessListSeason: targetSeason, status: "provisional"
      });
      return true;
    };

    const nextEligibleLeagueClub = (fromPosition: number, route: typeof routes[number], selector: "league-position" | "cup-winner-replacement") => {
      for (let position = Math.max(1, fromPosition); position <= table.length; position++) {
        const clubId = table[position - 1]?.clubId;
        if (!clubId || selectedClubIds.has(clubId)) continue;
        if (addQualification(clubId, route, selector, position)) return true;
      }
      return false;
    };

    for (const route of routes) {
      if (route.sourceSelector === "cup-winner") {
        const cupWinnerId = cupsByCompetition.get(route.competition);
        if (!cupWinnerId) continue;
        if (selectedClubIds.has(cupWinnerId)) {
          nextEligibleLeagueClub(1, route, "cup-winner-replacement");
        } else {
          addQualification(cupWinnerId, route, "cup-winner");
        }
      } else if (route.leaguePosition !== undefined) {
        nextEligibleLeagueClub(route.leaguePosition, route, "league-position");
      }
    }
  }

  const preserved = (world.uefaQualifications ?? []).filter((record) =>
    record.season !== targetSeason || !requested.has(record.associationId)
  );
  world.uefaQualifications = [...preserved, ...resolved];
  scheduleUefaQualifyingDraws(world, targetSeason);
  startUefaLeaguePhases(world, targetSeason);
  for (const [code, competitionId] of Object.entries(codes) as Array<[keyof typeof codes, string]>) {
    const competition = world.competitions.find((item) => item.id === competitionId);
    if (!competition) continue;
    competition.season = targetSeason;
    competition.entrantClubIds = world.uefaQualifications
      .filter((record) => record.season === targetSeason && record.competition === code)
      .map((record) => record.clubId);
    competition.status = "scheduled";
  }
  if (resolved.length) {
    const associationsUpdated = new Set(resolved.map((record) => record.associationId)).size;
    world.news.unshift({
      id: "uefa-qualification-" + targetSeason + "-" + world.dayNumber,
      date: world.date, category: "competition",
      headline: "Domestic UEFA places assigned for " + targetSeason,
      body: resolved.length + " clubs from " + associationsUpdated +
        " associations were assigned base access-list places. Titleholder and European Performance Spot rebalancing is still pending.",
      clubIds: resolved.map((record) => record.clubId), playerIds: []
    });
    world.news = world.news.slice(0, 1000);
  }
  return resolved;
}

export function advanceOneDay(world: WorldState): number {
  world.date = addDays(world.date, 1); world.dayNumber++;
  if (world.dataMode === "real_data_pack") {
    if (world.date.slice(5) === "01-01") beginCalendarYearSeason(world, world.date);
    if (world.date.slice(5) === "07-01") beginNewSeason(world, world.date);
  }
  return simulateFixturesForDate(world, world.date);
}
export function simulateNextMatchday(world: WorldState): number {
  const nextDate = world.fixtures.filter((fixture) => fixture.status === "scheduled" && fixture.date >= world.date && isCurrentSeasonFixture(world, fixture))
    .map((fixture) => fixture.date).sort()[0];
  if (!nextDate) return 0;
  let simulated = 0;
  while (world.date < nextDate) simulated += advanceOneDay(world);
  simulated += simulateFixturesForDate(world, world.date);
  return simulated;
}
export function fastForwardDays(world: WorldState, days: number): number {
  const count = Math.max(0, Math.min(3650, Math.floor(days)));
  let matches = 0;
  for (let i = 0; i < count; i++) matches += advanceOneDay(world);
  return matches;
}
export function startWatchingMatch(world: WorldState, fixtureId: string): boolean {
  const fixture = world.fixtures.find((item) => item.id === fixtureId && item.status === "scheduled" && isCurrentSeasonFixture(world, item));
  if (!fixture) return false;
  const home = world.clubs.find((club) => club.id === fixture.homeClubId);
  const away = world.clubs.find((club) => club.id === fixture.awayClubId);
  if (!home || !away) return false;
  world.watchedMatch = createLiveMatch(fixture, fixture.matchSeed);
  fixture.status = "live"; fixture.watched = true;
  return true;
}
export function advanceWatchedMatch(world: WorldState, minutes = 1): boolean {
  const match = world.watchedMatch;
  if (!match || match.status === "finished") return false;
  const fixture = world.fixtures.find((item) => item.id === match.fixtureId);
  if (!fixture) return false;
  const home = world.clubs.find((club) => club.id === fixture.homeClubId);
  const away = world.clubs.find((club) => club.id === fixture.awayClubId);
  if (!home || !away) return false;
  for (let i = 0; i < Math.max(1, Math.min(90, minutes)); i++) { if (String(match.status) === "finished") break; stepLiveMatch(match, home, away, world.players); }
  if (String(match.status) === "finished") finishFixture(world, fixture, match, home, away);
  return true;
}
function simulateFixturesForDate(world: WorldState, date: string): number {
  const due = world.fixtures.filter((fixture) => fixture.date === date && fixture.status === "scheduled" && isCurrentSeasonFixture(world, fixture));
  for (const fixture of due) simulateFixture(world, fixture);
  advanceLeaguePhases(world);
  return due.length;
}
function simulateFixture(world: WorldState, fixture: Fixture): void {
  const home = world.clubs.find((club) => club.id === fixture.homeClubId);
  const away = world.clubs.find((club) => club.id === fixture.awayClubId);
  if (home && away) finishFixture(world, fixture, simulateMatch(fixture, home, away, world.players), home, away);
}
function finishFixture(world: WorldState, fixture: Fixture, match: NonNullable<WorldState["watchedMatch"]>, home: Club, away: Club): void {
  if (fixture.status === "played") return;
  fixture.status = "played"; fixture.homeGoals = match.homeScore; fixture.awayGoals = match.awayScore;
  fixture.homeXg = Number(match.homeStats.xg.toFixed(2)); fixture.awayXg = Number(match.awayStats.xg.toFixed(2));
  recordMatchForPlayers(match, home, away, world.players, fixture.season ?? world.season);
  home.seasonStats.played++; away.seasonStats.played++;
  home.seasonStats.goalsFor += match.homeScore; home.seasonStats.goalsAgainst += match.awayScore;
  away.seasonStats.goalsFor += match.awayScore; away.seasonStats.goalsAgainst += match.homeScore;
  const leaguePointsForWin = world.leagues.find((league) => league.id === fixture.competitionId)?.pointsForWin ?? 3;
  if (match.homeScore > match.awayScore) { home.seasonStats.won++; away.seasonStats.lost++; home.seasonStats.points += leaguePointsForWin; }
  else if (match.homeScore < match.awayScore) { away.seasonStats.won++; home.seasonStats.lost++; away.seasonStats.points += leaguePointsForWin; }
  else { home.seasonStats.drawn++; away.seasonStats.drawn++; home.seasonStats.points++; away.seasonStats.points++; }
  // Result-based Elo-style form update. Home advantage is included in expectation,
  // not added as a post-match bonus, so a home win is worth slightly less than an
  // otherwise identical away win. Upsets remain fully possible and are rewarded.
  const resultDifference = match.homeScore - match.awayScore;
  const actualHome = resultDifference > 0 ? 1 : resultDifference < 0 ? 0 : 0.5;
  const expectedHome = 1 / (1 + Math.pow(10, -((home.currentRating + 3) - away.currentRating) / 35));
  const marginMultiplier = 1 + Math.min(0.45, Math.log1p(Math.abs(resultDifference)) * 0.12);
  const ratingChange = 2.2 * marginMultiplier * (actualHome - expectedHome);
  home.currentRating = Math.round(clamp((home.currentRating + ratingChange) * 10, 0, 990)) / 10;
  away.currentRating = Math.round(clamp((away.currentRating - ratingChange) * 10, 0, 990)) / 10;
  world.news.unshift({ id: `result-${fixture.id}`, date: fixture.date, category: "match",
    headline: `${home.shortName} ${match.homeScore}–${match.awayScore} ${away.shortName}`,
    body: `${fixture.stage} · ${home.name} hosted ${away.name}. Expected goals: ${match.homeStats.xg.toFixed(2)}–${match.awayStats.xg.toFixed(2)}.`,
    clubIds: [home.id, away.id], playerIds: match.scorerIds });
  world.news = world.news.slice(0, 1000);
  if (world.watchedMatch?.fixtureId === fixture.id) world.watchedMatch = match;
  advanceLeaguePhases(world);
}
export function nextScheduledFixtures(world: WorldState, limit = 20): Fixture[] {
  return world.fixtures.filter((fixture) => fixture.status === "scheduled" && fixture.date >= world.date && isCurrentSeasonFixture(world, fixture))
    .sort((a, b) => a.date.localeCompare(b.date) || a.round - b.round).slice(0, limit);
}
export function beginNewSeason(world: WorldState, startDate: string): void {
  const year = Number(startDate.slice(0, 4));
  const nextSeason = String(year) + "/" + String(year + 1).slice(-2);
  const splitSeasonLeagues = world.leagues.filter((league) => leagueCalendarType(league) === "split-season");
  const advancingLeagues = splitSeasonLeagues.filter((league) => (league.season ?? world.season) !== nextSeason);
  if (!splitSeasonLeagues.length) return;
  if (!advancingLeagues.length) { world.season = nextSeason; return; }
  resolveDomesticUefaQualifications(world, UEFA_ACCESS_LIST_SEASON, [
    ...advancingLeagues.map((league) => league.associationId),
    ...world.competitions.filter((competition) => competition.kind === "cup" && competition.status === "completed" &&
      competition.season === world.season && competition.associationId).map((competition) => competition.associationId!)
  ]);
  storeSeasonHistoryAndApplyMovement(world, advancingLeagues);
  const advancingClubIds = new Set(advancingLeagues.flatMap((league) => league.clubIds));
  const advancingClubs = world.clubs.filter((club) => advancingClubIds.has(club.id));
  const advancingPlayers = world.players.filter((player) => advancingClubIds.has(player.clubId));
  const unaffectedPlayers = world.players.filter((player) => !advancingClubIds.has(player.clubId));
  const lifecycle = advanceSeasonLifecycle(advancingPlayers, advancingClubs, nextSeason, world.seed + world.dayNumber, startDate);
  const youthCount = lifecycle.activePlayers.filter((player) => player.isYouth).length;
  world.players = [...lifecycle.activePlayers, ...unaffectedPlayers];
  world.retiredPlayers.push(...lifecycle.retiredPlayers);
  advanceLeaguesIntoSeason(world, advancingLeagues, year, startDate);
  updateCompetitionSeasons(world, "split-season", nextSeason);
  world.season = nextSeason; world.date = startDate; world.watchedMatch = null;
  world.news.unshift(...lifecycle.news, {
    id: "season-start-" + nextSeason, date: startDate, category: "world",
    headline: nextSeason + " season begins",
    body: lifecycle.retiredPlayers.length + " players retired. " + youthCount + " academy players entered the senior player pool. Split-season league tables have been finalized and their new schedules created.",
    clubIds: [], playerIds: []
  });
  world.news = world.news.slice(0, 1000);
}

export function beginCalendarYearSeason(world: WorldState, startDate: string): void {
  const year = Number(startDate.slice(0, 4));
  const advancingLeagues = world.leagues.filter((league) => leagueCalendarType(league) === "calendar-year" && (league.season ?? "") !== String(year));
  if (!advancingLeagues.length) return;
  resolveDomesticUefaQualifications(world, UEFA_ACCESS_LIST_SEASON,
    advancingLeagues.map((league) => league.associationId));
  storeSeasonHistoryAndApplyMovement(world, advancingLeagues);
  const advancingClubIds = new Set(advancingLeagues.flatMap((league) => league.clubIds));
  const advancingClubs = world.clubs.filter((club) => advancingClubIds.has(club.id));
  const advancingPlayers = world.players.filter((player) => advancingClubIds.has(player.clubId));
  const unaffectedPlayers = world.players.filter((player) => !advancingClubIds.has(player.clubId));
  const lifecycle = advanceSeasonLifecycle(advancingPlayers, advancingClubs, String(year), world.seed + world.dayNumber, startDate);
  world.players = [...lifecycle.activePlayers, ...unaffectedPlayers];
  world.retiredPlayers.push(...lifecycle.retiredPlayers);
  advanceLeaguesIntoSeason(world, advancingLeagues, year, startDate);
  updateCompetitionSeasons(world, "calendar-year", String(year));
  world.news.unshift(...lifecycle.news, {
    id: "calendar-season-start-" + year, date: startDate, category: "world",
    headline: year + " calendar-year league seasons begin",
    body: "The new calendar-year schedules have been created for " + advancingLeagues.length + " domestic divisions. " + lifecycle.retiredPlayers.length + " players retired and " + lifecycle.activePlayers.filter((player) => player.isYouth).length + " academy players entered the senior squads. Autumn-to-spring competitions retain their separate season labels.",
    clubIds: [], playerIds: []
  });
  world.news = world.news.slice(0, 1000);
}

function advanceLeaguesIntoSeason(world: WorldState, leagues: LeagueDefinition[], year: number, fallbackDate: string): void {
  for (const league of leagues) {
    league.season = leagueCalendarType(league) === "calendar-year" ? String(year) : String(year) + "/" + String(year + 1).slice(-2);
    if (league.seasonStart) league.seasonStart = shiftDateYear(league.seasonStart, 1);
    if (league.seasonEnd) league.seasonEnd = shiftDateYear(league.seasonEnd, 1);
    const initialStage = league.splitAfterRounds && league.splitGroups ? "Regular season" : "League";
    world.fixtures.push(...generateRoundRobinFixtures(
      league.clubIds, league.id, league.seasonStart ?? fallbackDate, league.legs,
      world.seed + year + league.tier * 137, league.season, initialStage
    ));
    for (const clubId of league.clubIds) {
      const club = world.clubs.find((item) => item.id === clubId);
      if (club) club.seasonStats = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 };
    }
  }
}

function updateCompetitionSeasons(world: WorldState, calendarType: "calendar-year" | "split-season", season: string): void {
  for (const competition of world.competitions) {
    const league = world.leagues.find((item) => item.id === competition.id);
    if (league) {
      competition.season = league.season ?? season;
      continue;
    }
    if (competitionCalendarType(world, competition) === calendarType) competition.season = season;
  }
}

function leagueCalendarType(league: LeagueDefinition): "calendar-year" | "split-season" {
  return league.calendarType ?? "split-season";
}
function competitionCalendarType(world: WorldState, competition: CompetitionDefinition): "calendar-year" | "split-season" {
  if (competition.calendarType) return competition.calendarType;
  if (competition.associationId) {
    const associatedLeague = world.leagues.find((league) => league.associationId === competition.associationId);
    if (associatedLeague) return leagueCalendarType(associatedLeague);
  }
  return "split-season";
}
function isCurrentSeasonFixture(world: WorldState, fixture: Fixture): boolean {
  if (!fixture.season) return true;
  const league = world.leagues.find((item) => item.id === fixture.competitionId);
  if (league) return fixture.season === (league.season ?? world.season);
  const competition = world.competitions.find((item) => item.id === fixture.competitionId);
  return fixture.season === (competition?.season ?? world.season);
}
function deriveSplitGroupSizes(teamCount: number, groupCount: number, explicitSizes?: number[]): number[] {
  if (explicitSizes) return [...explicitSizes];
  const baseSize = Math.floor(teamCount / groupCount);
  const remainder = teamCount % groupCount;
  return Array.from({ length: groupCount }, (_, index) => baseSize + (index < remainder ? 1 : 0));
}
function splitGroupName(league: LeagueDefinition, index: number): string {
  return league.splitGroupNames?.[index] ??
    (index === 0 ? "Championship group" : league.splitGroups === 2 && index === 1 ? "Relegation group" : "Group " + (index + 1));
}

function calculateSplitLeagueTable(league: LeagueDefinition, clubs: Club[], fixtures: Fixture[]) {
  if (!league.splitAfterRounds || !league.splitGroups) return calculateLeagueTable(clubs, fixtures, league.pointsForWin);
  const regularFixtures = fixtures.filter((fixture) => fixture.stage === "Regular season");
  const phaseFixtures = fixtures.filter((fixture) => fixture.stage !== "Regular season");
  if (!regularFixtures.length || !phaseFixtures.length) return calculateLeagueTable(clubs, fixtures, league.pointsForWin);

  const tableAtSplit = calculateLeagueTable(clubs, regularFixtures, league.pointsForWin);
  const sizes = deriveSplitGroupSizes(league.clubIds.length, league.splitGroups, league.splitGroupSizes);
  const finalRows = [] as ReturnType<typeof calculateLeagueTable>;
  let positionOffset = 0;
  let clubOffset = 0;

  sizes.forEach((groupSize, index) => {
    const groupName = splitGroupName(league, index);
    const seededClubIds = tableAtSplit.slice(clubOffset, clubOffset + groupSize).map((row) => row.clubId);
    const isPlacementPlayoff = league.placementPlayoff?.groupIndex === index;
    let orderedClubIds = seededClubIds;
    let groupPhaseResults: Fixture[] = [];

    if (isPlacementPlayoff) {
      const semiFinals = phaseFixtures.filter((fixture) => fixture.stage === "Placement play-off · Semi-final");
      const final = phaseFixtures.filter((fixture) => fixture.stage === "Placement play-off · Final");
      if (semiFinals.length && semiFinals.every((fixture) => fixture.status === "played")) {
        const semiWinners = semiFinals.length ? resolveKnockoutTieWinners(semiFinals) : [];
        if (final.length && final.every((fixture) => fixture.status === "played")) {
          const finalWinner = resolveKnockoutTieWinners(final)[0];
          const semiLosers = seededClubIds.filter((clubId) => !semiWinners.some((tie) => tie.winnerClubId === clubId))
            .sort((a, b) => seededClubIds.indexOf(a) - seededClubIds.indexOf(b));
          orderedClubIds = [finalWinner.winnerClubId, finalWinner.loserClubId, ...semiLosers];
        } else {
          orderedClubIds = [...semiWinners.map((tie) => tie.winnerClubId), ...seededClubIds.filter((clubId) => !semiWinners.some((tie) => tie.winnerClubId === clubId))]
            .slice(0, groupSize);
        }
      }
    } else {
      groupPhaseResults = phaseFixtures.filter((fixture) => fixture.stage === groupName);
    }

    const groupClubs = clubs.filter((club) => seededClubIds.includes(club.id));
    const beforeByClub = new Map(tableAtSplit.map((row) => [row.clubId, row]));
    const afterRows = calculateLeagueTable(groupClubs, groupPhaseResults, league.pointsForWin);
    const afterByClub = new Map(afterRows.map((row) => [row.clubId, row]));
    const combined = orderedClubIds.map((clubId) => {
      const before = beforeByClub.get(clubId)!;
      const after = afterByClub.get(clubId)!;
      const pointsPolicy = league.splitGroupPointsPolicies?.[index] ?? league.splitPointsPolicy ?? "carry";
      const carriedPoints = pointsPolicy === "reset" ? 0
        : pointsPolicy === "halve-floor" ? Math.floor(before.points / 2)
        : pointsPolicy === "halve-nearest" ? Math.round(before.points / 2)
        : before.points;
      const resetGoalDifference = league.splitGoalDifferencePolicy === "reset";
      const goalsFor = resetGoalDifference ? after.goalsFor : before.goalsFor + after.goalsFor;
      const goalsAgainst = resetGoalDifference ? after.goalsAgainst : before.goalsAgainst + after.goalsAgainst;
      return {
        ...before,
        played: before.played + after.played,
        won: before.won + after.won,
        drawn: before.drawn + after.drawn,
        lost: before.lost + after.lost,
        goalsFor, goalsAgainst, goalDifference: goalsFor - goalsAgainst,
        points: carriedPoints + after.points,
        form: [...before.form, ...after.form].slice(-5),
        groupName, groupPosition: 0
      };
    });
    combined.sort((a, b) => isPlacementPlayoff
      ? orderedClubIds.indexOf(a.clubId) - orderedClubIds.indexOf(b.clubId)
      : b.points - a.points || b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor || a.clubId.localeCompare(b.clubId)
    );
    combined.forEach((row, groupIndex) => {
      row.position = positionOffset + groupIndex + 1;
      row.groupPosition = groupIndex + 1;
      finalRows.push(row);
    });
    clubOffset += groupSize;
    positionOffset += groupSize;
  });
  return finalRows;
}

function resolveKnockoutTieWinners(
  fixtures: Fixture[],
  decision: "aggregate-goals" | "match-points-then-goal-difference" = "aggregate-goals"
): Array<{ winnerClubId: string; loserClubId: string; tieId: string }> {
  const byTie = new Map<string, Fixture[]>();
  for (const fixture of fixtures) {
    if (!fixture.tieId || fixture.status !== "played" || fixture.homeGoals === null || fixture.awayGoals === null) continue;
    const tie = byTie.get(fixture.tieId) ?? [];
    tie.push(fixture);
    byTie.set(fixture.tieId, tie);
  }
  return [...byTie.entries()].map(([tieId, tieFixtures]) => {
    const goals = new Map<string, number>();
    const matchPoints = new Map<string, number>();
    for (const fixture of tieFixtures) {
      goals.set(fixture.homeClubId, (goals.get(fixture.homeClubId) ?? 0) + fixture.homeGoals!);
      goals.set(fixture.awayClubId, (goals.get(fixture.awayClubId) ?? 0) + fixture.awayGoals!);
      matchPoints.set(fixture.homeClubId, matchPoints.get(fixture.homeClubId) ?? 0);
      matchPoints.set(fixture.awayClubId, matchPoints.get(fixture.awayClubId) ?? 0);
      if (fixture.homeGoals! > fixture.awayGoals!) {
        matchPoints.set(fixture.homeClubId, (matchPoints.get(fixture.homeClubId) ?? 0) + 3);
      } else if (fixture.homeGoals! < fixture.awayGoals!) {
        matchPoints.set(fixture.awayClubId, (matchPoints.get(fixture.awayClubId) ?? 0) + 3);
      } else {
        matchPoints.set(fixture.homeClubId, (matchPoints.get(fixture.homeClubId) ?? 0) + 1);
        matchPoints.set(fixture.awayClubId, (matchPoints.get(fixture.awayClubId) ?? 0) + 1);
      }
    }
    let clubs: Array<[string, number]>;
    if (decision === "match-points-then-goal-difference") {
      const points = [...matchPoints.entries()].sort((a, b) => b[1] - a[1]);
      if (points[0][1] !== points[1][1]) {
        return { winnerClubId: points[0][0], loserClubId: points[1][0], tieId };
      }
      // When match points are level, regulations compare the total goal difference.
      clubs = [...goals.entries()].sort((a, b) => b[1] - a[1]);
    } else {
      clubs = [...goals.entries()].sort((a, b) => b[1] - a[1]);
    }
    if (clubs[0][1] !== clubs[1][1]) return { winnerClubId: clubs[0][0], loserClubId: clubs[1][0], tieId };
    // The simulation resolves a level tie with a deterministic penalty-shootout placeholder.
    const seed = tieFixtures.reduce((sum, fixture) => sum + fixture.matchSeed, 0) + tieId.length;
    const winnerIndex = new SeededRandom(seed).int(0, 1);
    return { winnerClubId: clubs[winnerIndex][0], loserClubId: clubs[1 - winnerIndex][0], tieId };
  });
}

function advanceLeaguePhases(world: WorldState): void {
  for (const league of world.leagues) {
    if (!league.splitAfterRounds || !league.splitGroups) continue;
    const season = league.season ?? world.season;
    const fixtures = world.fixtures.filter((fixture) =>
      fixture.competitionId === league.id && (!fixture.season || fixture.season === season)
    );
    const regularFixtures = fixtures.filter((fixture) => fixture.stage === "Regular season");
    const groupFixtures = fixtures.filter((fixture) => fixture.stage !== "Regular season");
    if (regularFixtures.length && !groupFixtures.length && regularFixtures.every((fixture) => fixture.status === "played")) {
      const clubs = world.clubs.filter((club) => league.clubIds.includes(club.id));
      const regularTable = calculateLeagueTable(clubs, regularFixtures, league.pointsForWin);
      const sizes = deriveSplitGroupSizes(league.clubIds.length, league.splitGroups, league.splitGroupSizes);
      const lastRegularDate = regularFixtures.map((fixture) => fixture.date).sort().at(-1) ?? world.date;
      const startDate = addDays(lastRegularDate, 7);
      let clubOffset = 0;

      sizes.forEach((groupSize, index) => {
        const groupName = splitGroupName(league, index);
        const groupClubIds = regularTable.slice(clubOffset, clubOffset + groupSize).map((row) => row.clubId);
        if (league.placementPlayoff?.groupIndex === index) {
          world.fixtures.push(...generateSeededKnockoutRound(
            groupClubIds, league.id, "Placement play-off · Semi-final", startDate,
            world.seed + world.dayNumber + league.tier * 173 + index * 7919,
            league.placementPlayoff.semiFinalLegs === 2, season
          ));
        } else {
          const groupLegs = league.splitGroupLegs?.[index] ?? 2;
          const homeTargets = league.splitGroupHomeTargets?.[index]?.length ? league.splitGroupHomeTargets[index] : undefined;
          world.fixtures.push(...generateRoundRobinFixtures(
            groupClubIds, league.id, startDate, groupLegs,
            world.seed + world.dayNumber + league.tier * 173 + index * 7919,
            season, groupName, homeTargets
          ));
        }
        clubOffset += groupSize;
      });
      world.news.unshift({
        id: "split-" + league.id + "-" + season, date: world.date, category: "competition",
        headline: league.name + " enters its final phase",
        body: "The regular phase is complete. Clubs have been seeded into " + league.splitGroups + " final groups. The declared points and goal-difference carry-over policies apply; any separate open-draw placement play-off runs independently of the group standings.",
        clubIds: [...league.clubIds], playerIds: []
      });
      world.news = world.news.slice(0, 1000);
    }
    if (league.placementPlayoff) {
      const semiStage = "Placement play-off · Semi-final";
      const finalStage = "Placement play-off · Final";
      const currentSeasonFixtures = world.fixtures.filter((fixture) =>
        fixture.competitionId === league.id && (!fixture.season || fixture.season === season)
      );
      const semiFinals = currentSeasonFixtures.filter((fixture) => fixture.stage === semiStage);
      const finals = currentSeasonFixtures.filter((fixture) => fixture.stage === finalStage);
      if (semiFinals.length && semiFinals.every((fixture) => fixture.status === "played") && !finals.length) {
        const winners = resolveKnockoutTieWinners(semiFinals).map((tie) => tie.winnerClubId);
        if (winners.length === 2) {
          const lastSemiDate = semiFinals.map((fixture) => fixture.date).sort().at(-1)!;
          const finalDate = addDays(lastSemiDate, 7);
          world.fixtures.push(...generateSeededKnockoutRound(
            winners, league.id, finalStage, finalDate,
            world.seed + world.dayNumber + league.tier * 911,
            league.placementPlayoff.finalLegs === 2, season
          ));
          world.news.unshift({
            id: "placement-final-" + league.id + "-" + season, date: world.date, category: "competition",
            headline: league.name + " placement play-off final is set",
            body: "The open-draw semi-finals are complete. The two winners will contest the two-leg final to determine seventh and eighth place.",
            clubIds: winners, playerIds: []
          });
        }
      }
    }
  }
  advanceCupCompetitions(world);
  progressUefaQualifying(world);
}

function advanceCupCompetitions(world: WorldState): void {
  for (const competition of world.competitions) {
    const rules: CupRulesDefinition | undefined = competition.cupRules;
    if (competition.kind !== "cup" || !rules || competition.status === "completed") continue;
    const season = competition.season;
    for (let roundIndex = 0; roundIndex < rules.rounds.length; roundIndex++) {
      const round = rules.rounds[roundIndex];
      const roundFixtures = world.fixtures.filter((fixture) =>
        fixture.competitionId === competition.id && fixture.stage === round.name &&
        (!fixture.season || fixture.season === season)
      );
      if (!roundFixtures.length || !roundFixtures.every((fixture) => fixture.status === "played")) break;
      const tieWinners = resolveKnockoutTieWinners(roundFixtures, rules.twoLeggedDecision ?? "aggregate-goals");
      if (roundIndex === rules.rounds.length - 1) {
        if (tieWinners.length === 1) {
          competition.winnerClubId = tieWinners[0].winnerClubId;
          competition.status = "completed";
          const winner = world.clubs.find((club) => club.id === competition.winnerClubId);
          world.news.unshift({
            id: "cup-winner-" + competition.id + "-" + season, date: world.date, category: "competition",
            headline: (winner?.shortName ?? "A club") + " win the " + competition.name,
            body: competition.name + " has concluded. " + (winner?.name ?? "The winner") + " lift the trophy.",
            clubIds: winner ? [winner.id] : [], playerIds: []
          });
          world.news = world.news.slice(0, 1000);
        }
        break;
      }

      const nextIndex = roundIndex + 1;
      const nextRound = rules.rounds[nextIndex];
      if (!nextRound.dates?.length) break;
      const nextRoundAlreadyExists = world.fixtures.some((fixture) =>
        fixture.competitionId === competition.id && fixture.stage === nextRound.name &&
        (!fixture.season || fixture.season === season)
      );
      if (nextRoundAlreadyExists) continue;
      const directEntrants = competition.entrantClubIds.filter((clubId) =>
        rules.entryRoundByClub[clubId] === nextIndex
      );
      const nextEntrants = [...tieWinners.map((tie) => tie.winnerClubId), ...directEntrants];
      if (nextEntrants.length < 2 || nextEntrants.length % 2 !== 0 || new Set(nextEntrants).size !== nextEntrants.length) {
        throw new Error("Cup " + competition.name + " cannot progress to " + nextRound.name + ": the next entrant list is invalid.");
      }
      const publishedPairings = rules.fixedPairingsByRound?.[nextIndex];
      const publishedDrawMatchesThisTimeline = Boolean(publishedPairings &&
        publishedPairings.length * 2 === nextEntrants.length &&
        new Set(publishedPairings.flat()).size === nextEntrants.length &&
        publishedPairings.flat().every((clubId) => nextEntrants.includes(clubId)));

      // Some cup draws publish a bracket path as "winner of tie X vs winner of tie Y".
      // Resolve these by the stable order of first-leg fixtures from the preceding round.
      // Only reuse the published bracket when that preceding round itself used its published draw.
      const currentRoundFirstLegs = roundFixtures.filter((fixture) => fixture.leg !== 2);
      const currentRoundPublishedPairs = rules.fixedPairingsByRound?.[roundIndex];
      const currentRoundDrawMatchesPublished = Boolean(currentRoundPublishedPairs &&
        currentRoundFirstLegs.length === currentRoundPublishedPairs.length &&
        currentRoundFirstLegs.every((fixture, index) =>
          fixture.homeClubId === currentRoundPublishedPairs[index][0] &&
          fixture.awayClubId === currentRoundPublishedPairs[index][1]
        ));
      const winnerSlots = rules.fixedWinnerPairingsByRound?.[nextIndex];
      let resolvedWinnerPairings: Array<[string, string]> | undefined;
      if (winnerSlots && currentRoundDrawMatchesPublished) {
        const winnerByTie = new Map(tieWinners.map((tie) => [tie.tieId, tie.winnerClubId]));
        const tieIds = currentRoundFirstLegs.map((fixture) => fixture.tieId);
        const candidate = winnerSlots.map(([firstTieIndex, secondTieIndex]) => [
          winnerByTie.get(tieIds[firstTieIndex] ?? "") ?? "",
          winnerByTie.get(tieIds[secondTieIndex] ?? "") ?? ""
        ] as [string, string]);
        const allCandidateClubs = candidate.flat();
        const candidateIsValid = candidate.length * 2 === nextEntrants.length &&
          allCandidateClubs.every(Boolean) &&
          new Set(allCandidateClubs).size === nextEntrants.length &&
          allCandidateClubs.every((clubId) => nextEntrants.includes(clubId));
        if (candidateIsValid) resolvedWinnerPairings = candidate;
      }
      const fixedNextPairings = publishedDrawMatchesThisTimeline
        ? publishedPairings
        : resolvedWinnerPairings;
      const hasPublishedNextDraw = Boolean(publishedPairings || winnerSlots);
      const publishedNextDrawApplied = Boolean(fixedNextPairings);
      world.fixtures.push(...generateKnockoutRound(
        nextEntrants, competition.id, nextIndex + 1, nextRound.dates[0],
        world.seed + world.dayNumber + nextIndex * 7919,
        nextRound.twoLegged ?? false, season, nextRound.name, nextRound.dates,
        nextRound.secondLegDates, fixedNextPairings
      ));
      world.news.unshift({
        id: "cup-round-" + competition.id + "-" + season + "-" + nextIndex, date: world.date, category: "competition",
        headline: nextRound.name + " draw confirmed in the " + competition.name,
        body: tieWinners.length + " teams advanced from " + round.name + (directEntrants.length ? "; " + directEntrants.length + " teams enter at this stage." : "") +
          (hasPublishedNextDraw && !publishedNextDrawApplied
            ? " The published real-world draw or bracket path could not be reused because this save followed a different set of qualifiers or an alternate preceding draw, so an alternate draw was generated."
            : "") + ".",
        clubIds: nextEntrants, playerIds: []
      });
      world.news = world.news.slice(0, 1000);
      break;
    }
  }
}

function storeSeasonHistoryAndApplyMovement(world: WorldState, advancingLeagues: LeagueDefinition[]): void {
  const tables = new Map<string, ReturnType<typeof getLeagueTable>>();
  for (const league of advancingLeagues) {
    const table = getLeagueTable(world, league.id); tables.set(league.id, table);
    for (const row of table) {
      const club = world.clubs.find((item) => item.id === row.clubId);
      if (club) club.history.push({ season: league.season ?? world.season, leagueId: league.id, position: row.position, points: row.points });
    }
  }
  const byAssociation = new Map<string, LeagueDefinition[]>();
  for (const league of advancingLeagues) {
    const list = byAssociation.get(league.associationId) ?? [];
    list.push(league);
    byAssociation.set(league.associationId, list);
  }
  for (const leagueGroup of byAssociation.values()) {
    leagueGroup.sort((a, b) => a.tier - b.tier);
    for (let index = 0; index < leagueGroup.length - 1; index++) {
      const upper = leagueGroup[index]; const lower = leagueGroup[index + 1];
      if (leagueCalendarType(upper) !== leagueCalendarType(lower)) continue;
      const upperTable = tables.get(upper.id) ?? []; const lowerTable = tables.get(lower.id) ?? [];
      const promoted = lowerTable.slice(0, lower.promotionPlaces).map((row) => row.clubId);
      const relegated = upper.relegationPlaces > 0 ? upperTable.slice(-upper.relegationPlaces).map((row) => row.clubId) : [];
      if (promoted.length !== relegated.length || promoted.length === 0) continue;
      upper.clubIds = upper.clubIds.filter((id) => !relegated.includes(id)).concat(promoted);
      lower.clubIds = lower.clubIds.filter((id) => !promoted.includes(id)).concat(relegated);
      upper.clubIds.forEach((id) => { const club = world.clubs.find((item) => item.id === id); if (club) { club.leagueId = upper.id; club.tier = upper.tier; } });
      lower.clubIds.forEach((id) => { const club = world.clubs.find((item) => item.id === id); if (club) { club.leagueId = lower.id; club.tier = lower.tier; } });
      upper.teams = upper.clubIds.length; lower.teams = lower.clubIds.length;
    }
  }
}
export function exportWorld(world: WorldState): string { return JSON.stringify(world, null, 2); }
export function importWorld(json: string): WorldState {
  const parsed = JSON.parse(json) as Partial<WorldState> & Partial<WorldDataPack>;
  if (parsed.kind === "footy-universe-data-pack") return createWorldFromDataPack(parsed as WorldDataPack);
  if (parsed.schemaVersion !== 1 || !parsed.worldId || !Array.isArray(parsed.clubs) || !Array.isArray(parsed.players) || !Array.isArray(parsed.fixtures)) {
    throw new Error("Unsupported save or data pack. No real-world club data was found.");
  }
  const world = parsed as WorldState;
  if (!world.uefaQualifications) world.uefaQualifications = [];
  if (world.dataMode !== "real_data_pack") throw new Error("Saves without a sourced club database are not supported.");
  if (!world.dataCoverage) {
    const loadedAssociations = [...new Set(world.leagues.map((league) => league.associationId))].sort();
    world.dataCoverage = {
      complete: false,
      loadedAssociations,
      missingAssociations: ASSOCIATIONS.filter((association) => !loadedAssociations.includes(association.id)).map((association) => association.id),
      missingDivisions: [],
      missingCups: [],
      missingFormats: [],
      missingUefa: []
    };
  }
  if (!world.dataCoverage.missingCups) world.dataCoverage.missingCups = [];
  if (!world.dataCoverage.missingFormats) world.dataCoverage.missingFormats = [];
  if (!world.dataCoverage.missingUefa) world.dataCoverage.missingUefa = [];
  return world;
}
function shiftDateYear(date: string, years: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const targetYear = year + years;
  const safeDay = month === 2 && day === 29 ? 28 : day;
  return `${targetYear}-${String(month).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}
function addDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
