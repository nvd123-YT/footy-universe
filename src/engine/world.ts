import type { Club, CompetitionDefinition, Fixture, LeagueDefinition, NewsItem, WorldDataPack, WorldState } from "../domain/types";
import { ASSOCIATIONS, ASSOCIATION_BY_ID } from "../data/associations";
import { buildUefaCompetitionDefinitions } from "../data/uefaFormats";
import { generateSquad } from "./playerGenerator";
import { generateRoundRobinFixtures, generateKnockoutRound } from "./fixtures";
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
    retiredPlayers: [], watchedMatch: null, dataMode: "empty",
    dataCoverage: { complete: false, loadedAssociations: [], missingAssociations: ASSOCIATIONS.map((association) => association.id), missingDivisions: [] }
  };
}

export function createWorldFromDataPack(pack: WorldDataPack, seed = pack.seed ?? 20261202): WorldState {
  validateDataPack(pack);
  const random = new SeededRandom(seed);
  const leagues: LeagueDefinition[] = pack.leagues.map((item) => ({
    id: item.id, associationId: item.associationId, name: item.name, tier: item.tier,
    clubIds: [...item.clubIds], teams: item.clubIds.length, legs: item.legs,
    pointsForWin: item.pointsForWin ?? 3, promotionPlaces: item.promotionPlaces ?? 0,
    relegationPlaces: item.relegationPlaces ?? 0, playoffPlaces: item.playoffPlaces ?? 0,
    playoffFormat: item.playoffFormat, tieBreakers: item.tieBreakers ?? [],
    splitAfterRounds: item.splitAfterRounds, splitGroups: item.splitGroups,
    seasonStart: item.seasonStart, seasonEnd: item.seasonEnd,
    verification: item.verification, source: item.source, season: pack.season
  }));
  const leagueById = new Map(leagues.map((league) => [league.id, league]));
  const clubs: Club[] = pack.clubs.map((entry) => {
    const league = leagueById.get(entry.leagueId)!;
    const baseline = clamp(78 - (league.tier - 1) * 10 + random.int(-8, 8), 0, 99);
    const baseRating = clamp(Math.round(entry.baseRating ?? baseline), 0, 99);
    return {
      id: entry.id, name: entry.name, shortName: entry.shortName ?? entry.name,
      nation: entry.nation, city: entry.city ?? "", leagueId: entry.leagueId, tier: league.tier,
      baseRating, currentRating: baseRating, reputation: entry.reputation ?? baseRating,
      stadium: entry.stadium ?? "", foundedYear: entry.foundedYear ?? 0,
      seasonStats: { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 }, history: []
    };
  });
  const players = clubs.flatMap((club, index) => generateSquad(club, seed + index * 37, pack.season));
  const fixtures: Fixture[] = leagues.flatMap((league, index) =>
    generateRoundRobinFixtures(league.clubIds, league.id, league.seasonStart ?? "2026-08-01",
      league.legs, seed + index * 991, pack.season)
  );
  const competitions: CompetitionDefinition[] = [
    ...leagues.map((league): CompetitionDefinition => ({
      id: league.id, name: league.name, shortName: league.name, kind: "league",
      associationId: league.associationId, season: pack.season,
      format: `${league.teams} teams · ${league.legs} legs · ${(league.teams - 1) * league.legs} rounds`,
      entrantClubIds: [...league.clubIds], status: "active", verification: league.verification, source: league.source
    })),
    ...buildUefaCompetitionDefinitions(pack.season),
    ...(pack.domesticCompetitions ?? []).map((item): CompetitionDefinition => ({
      id: item.id, name: item.name, shortName: item.shortName, kind: item.kind,
      associationId: item.associationId, season: pack.season, format: item.format,
      entrantClubIds: [...item.entrantClubIds], status: "scheduled", verification: item.verification, source: item.source
    }))
  ];
  const world: WorldState = {
    schemaVersion: 1, worldId: `world-${seed}`, worldName: "European Football Universe",
    seed, date: pack.leagues.map((league) => league.seasonStart).sort()[0] ?? "2026-07-01",
    season: pack.season, dayNumber: 1, associations: structuredClone(ASSOCIATIONS),
    clubs, players, leagues, competitions, fixtures, news: [], retiredPlayers: [],
    watchedMatch: null, dataMode: "real_data_pack",
    dataCoverage: (() => {
      const loadedAssociations = [...new Set(leagues.map((league) => league.associationId))].sort();
      const missingAssociations = ASSOCIATIONS.filter((association) => !loadedAssociations.includes(association.id)).map((association) => association.id);
      const missingDivisions = [...(pack.coverage?.missingDivisions ?? [])];
      return {
        complete: pack.coverage?.complete === true && missingAssociations.length === 0 && missingDivisions.length === 0,
        loadedAssociations,
        missingAssociations,
        missingDivisions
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
  if (!pack.season || !Array.isArray(pack.clubs) || !Array.isArray(pack.leagues) || pack.clubs.length === 0 || pack.leagues.length === 0) {
    throw new Error("The data pack must include real club and league entries.");
  }
  if (!pack.sourceManifest?.length) throw new Error("A source manifest is required for every imported data pack.");
  const associationIds = new Set(ASSOCIATIONS.map((association) => association.id));
  const clubs = new Map<string, typeof pack.clubs[number]>();
  for (const club of pack.clubs) {
    if (!club.id || !club.name || !associationIds.has(club.nation)) throw new Error(`Invalid club record: ${club.id || club.name || "unknown"}.`);
    if (clubs.has(club.id)) throw new Error(`Duplicate club ID: ${club.id}.`);
    clubs.set(club.id, club);
    if (club.baseRating !== undefined && (club.baseRating < 0 || club.baseRating > 99)) throw new Error(`Club rating outside 0–99: ${club.name}.`);
  }
  const leagueIds = new Set<string>();
  for (const league of pack.leagues) {
    if (!league.id || leagueIds.has(league.id)) throw new Error(`Missing or duplicate league ID: ${league.id}.`);
    if (!associationIds.has(league.associationId)) throw new Error(`Unknown association for league ${league.name}.`);
    if (!league.clubIds.length || league.legs < 1 || league.legs > 2) throw new Error(`Invalid league structure: ${league.name}.`);
    if (!league.seasonStart || !league.seasonEnd || !league.source) throw new Error(`League ${league.name} is missing season dates or a source.`);
    leagueIds.add(league.id);
  }
  const assigned = new Set<string>();
  for (const league of pack.leagues) for (const clubId of league.clubIds) {
    const club = clubs.get(clubId);
    if (!club) throw new Error(`League ${league.name} references missing club ${clubId}.`);
    if (club.leagueId !== league.id || club.nation !== league.associationId) throw new Error(`Club ${club.name} has a mismatched league/association assignment.`);
    if (assigned.has(clubId)) throw new Error(`Club ${club.name} is assigned to multiple divisions in the same season.`);
    assigned.add(clubId);
  }
  if (assigned.size !== clubs.size) throw new Error("Every club must belong to exactly one league division in the data pack.");
}

export function getLeagueTable(world: WorldState, leagueId: string) {
  const league = world.leagues.find((item) => item.id === leagueId);
  if (!league) return [];
  const clubs = world.clubs.filter((club) => league.clubIds.includes(club.id));
  const fixtures = world.fixtures.filter((fixture) => fixture.competitionId === leagueId && (!fixture.season || fixture.season === world.season));
  return calculateLeagueTable(clubs, fixtures);
}
export function advanceOneDay(world: WorldState): number {
  world.date = addDays(world.date, 1); world.dayNumber++;
  if (world.date.slice(5) === "07-01" && world.dataMode === "real_data_pack") beginNewSeason(world, world.date);
  return simulateFixturesForDate(world, world.date);
}
export function simulateNextMatchday(world: WorldState): number {
  const nextDate = world.fixtures.filter((fixture) => fixture.status === "scheduled" && fixture.date >= world.date && (!fixture.season || fixture.season === world.season))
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
  const fixture = world.fixtures.find((item) => item.id === fixtureId && item.status === "scheduled" && (!item.season || item.season === world.season));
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
  const due = world.fixtures.filter((fixture) => fixture.date === date && fixture.status === "scheduled" && (!fixture.season || fixture.season === world.season));
  for (const fixture of due) simulateFixture(world, fixture);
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
  recordMatchForPlayers(match, home, away, world.players, world.season);
  home.seasonStats.played++; away.seasonStats.played++;
  home.seasonStats.goalsFor += match.homeScore; home.seasonStats.goalsAgainst += match.awayScore;
  away.seasonStats.goalsFor += match.awayScore; away.seasonStats.goalsAgainst += match.homeScore;
  if (match.homeScore > match.awayScore) { home.seasonStats.won++; away.seasonStats.lost++; home.seasonStats.points += 3; }
  else if (match.homeScore < match.awayScore) { away.seasonStats.won++; home.seasonStats.lost++; away.seasonStats.points += 3; }
  else { home.seasonStats.drawn++; away.seasonStats.drawn++; home.seasonStats.points++; away.seasonStats.points++; }
  home.currentRating = Math.round(clamp(home.currentRating + (match.homeScore > match.awayScore ? 0.25 : match.homeScore < match.awayScore ? -0.18 : 0.03), 1, 99));
  away.currentRating = Math.round(clamp(away.currentRating + (match.awayScore > match.homeScore ? 0.25 : match.awayScore < match.homeScore ? -0.18 : 0.03), 1, 99));
  world.news.unshift({ id: `result-${fixture.id}`, date: fixture.date, category: "match",
    headline: `${home.shortName} ${match.homeScore}–${match.awayScore} ${away.shortName}`,
    body: `${fixture.stage} · ${home.name} hosted ${away.name}. Expected goals: ${match.homeStats.xg.toFixed(2)}–${match.awayStats.xg.toFixed(2)}.`,
    clubIds: [home.id, away.id], playerIds: match.scorerIds });
  world.news = world.news.slice(0, 1000);
  if (world.watchedMatch?.fixtureId === fixture.id) world.watchedMatch = match;
}
export function nextScheduledFixtures(world: WorldState, limit = 20): Fixture[] {
  return world.fixtures.filter((fixture) => fixture.status === "scheduled" && fixture.date >= world.date && (!fixture.season || fixture.season === world.season))
    .sort((a, b) => a.date.localeCompare(b.date) || a.round - b.round).slice(0, limit);
}
export function beginNewSeason(world: WorldState, startDate: string): void {
  const year = Number(world.season.slice(0, 4)) + 1;
  const nextSeason = `${year}/${String(year + 1).slice(-2)}`;
  storeSeasonHistoryAndApplyMovement(world);
  const lifecycle = advanceSeasonLifecycle(world.players, world.clubs, nextSeason, world.seed + world.dayNumber, startDate);
  const youthCount = lifecycle.activePlayers.filter((player) => player.isYouth).length;
  world.players = lifecycle.activePlayers; world.retiredPlayers.push(...lifecycle.retiredPlayers);
  for (const league of world.leagues) {
    league.season = nextSeason;
    if (league.seasonStart) league.seasonStart = shiftDateYear(league.seasonStart, 1);
    if (league.seasonEnd) league.seasonEnd = shiftDateYear(league.seasonEnd, 1);
    world.fixtures.push(...generateRoundRobinFixtures(league.clubIds, league.id, league.seasonStart ?? `${year}-08-01`, league.legs, world.seed + year + league.tier * 137, nextSeason));
  }
  for (const competition of world.competitions) competition.season = nextSeason;
  for (const club of world.clubs) club.seasonStats = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 };
  world.season = nextSeason; world.date = startDate; world.watchedMatch = null;
  world.news.unshift(...lifecycle.news, {
    id: `season-start-${nextSeason}`, date: startDate, category: "world",
    headline: `${nextSeason} season begins`,
    body: `${lifecycle.retiredPlayers.length} players retired. ${youthCount} academy players entered the senior player pool. Promotion and relegation decisions have been applied.`,
    clubIds: [], playerIds: []
  });
  world.news = world.news.slice(0, 1000);
}
function storeSeasonHistoryAndApplyMovement(world: WorldState): void {
  const tables = new Map<string, ReturnType<typeof getLeagueTable>>();
  for (const league of world.leagues) {
    const table = getLeagueTable(world, league.id); tables.set(league.id, table);
    for (const row of table) {
      const club = world.clubs.find((item) => item.id === row.clubId);
      if (club) club.history.push({ season: world.season, leagueId: league.id, position: row.position, points: row.points });
    }
  }
  const byAssociation = new Map<string, LeagueDefinition[]>();
  for (const league of world.leagues) { const list = byAssociation.get(league.associationId) ?? []; list.push(league); byAssociation.set(league.associationId, list); }
  for (const leagueGroup of byAssociation.values()) {
    leagueGroup.sort((a, b) => a.tier - b.tier);
    for (let index = 0; index < leagueGroup.length - 1; index++) {
      const upper = leagueGroup[index]; const lower = leagueGroup[index + 1];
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
  if (world.dataMode !== "real_data_pack") throw new Error("Saves without a sourced club database are not supported.");
  if (!world.dataCoverage) {
    const loadedAssociations = [...new Set(world.leagues.map((league) => league.associationId))].sort();
    world.dataCoverage = {
      complete: false,
      loadedAssociations,
      missingAssociations: ASSOCIATIONS.filter((association) => !loadedAssociations.includes(association.id)).map((association) => association.id),
      missingDivisions: []
    };
  }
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
