import type { Fixture, UefaQualification, WorldState } from "../domain/types";
import { UEFA_QUALIFYING_TRANSFERS } from "../data/uefaFormats";
import { SeededRandom } from "./random";
import { generateUefaLeaguePhase } from "./uefaDraw";

type UefaCompetitionCode = UefaQualification["competition"];
type UefaPath = UefaQualification["path"];
type QualifyingRound = "Q1" | "Q2" | "Q3" | "PO";
type DrawRound = QualifyingRound | "LP";

const COMPETITION_IDS: Record<UefaCompetitionCode, string> = {
  ucl: "uefa-champions-league",
  uel: "uefa-europa-league",
  uecl: "uefa-conference-league"
};

const COMPETITION_CODES = new Map(Object.entries(COMPETITION_IDS).map(([code, id]) => [id, code as UefaCompetitionCode]));

export const UEFA_QUALIFYING_2027_28_CALENDAR = {
  verification: "provisional",
  basis: "Provisional date windows extrapolated from UEFA's published 2026 qualifying calendar; 2027/28 round dates are not yet confirmed by UEFA.",
  rounds: {
    Q1: { first: ["2027-07-06", "2027-07-07", "2027-07-08"], second: ["2027-07-13", "2027-07-14", "2027-07-15"] },
    Q2: { first: ["2027-07-20", "2027-07-21", "2027-07-22", "2027-07-23"], second: ["2027-07-27", "2027-07-28", "2027-07-29", "2027-07-30"] },
    Q3: { first: ["2027-08-03", "2027-08-04", "2027-08-05", "2027-08-06"], second: ["2027-08-10", "2027-08-11", "2027-08-12", "2027-08-13"] },
    PO: { first: ["2027-08-17", "2027-08-18", "2027-08-19", "2027-08-20"], second: ["2027-08-24", "2027-08-25", "2027-08-26", "2027-08-27"] }
  },
  leaguePhaseMatchdays: ["2027-09-14", "2027-09-29", "2027-10-19", "2027-11-02", "2027-11-23", "2027-12-07", "2028-01-18", "2028-01-25"]
} as const;

function pathLabel(path: UefaPath): string {
  return path === "champions" ? "Champions Path" : path === "league" ? "League Path" : "Main Path";
}

function stageLabel(round: DrawRound): string {
  return round === "PO" ? "Play-offs" : round === "LP" ? "League Phase" : round;
}

function roundIndex(round: QualifyingRound): number {
  return round === "Q1" ? 1 : round === "Q2" ? 2 : round === "Q3" ? 3 : 4;
}

function nextRoundForWinner(
  competition: UefaCompetitionCode,
  path: UefaPath,
  round: QualifyingRound
): DrawRound | null {
  if (round === "PO") return "LP";
  if (competition === "ucl") {
    if (path === "champions") return round === "Q1" ? "Q2" : round === "Q2" ? "Q3" : "PO";
    return round === "Q2" ? "Q3" : round === "Q3" ? "PO" : null;
  }
  if (competition === "uel") {
    if (path === "champions") return round === "Q3" ? "PO" : null;
    return round === "Q1" ? "Q2" : round === "Q2" ? "Q3" : "PO";
  }
  if (path === "champions") return round === "Q1" ? "Q2" : round === "Q2" ? "Q3" : round === "Q3" ? "PO" : null;
  return round === "Q1" ? "Q2" : round === "Q2" ? "Q3" : "PO";
}

function transferPath(value: string): UefaPath | undefined {
  if (value === "Champions Path") return "champions";
  if (value === "League Path") return "league";
  if (value === "Main Path" || value === "League Phase") return "main";
  return undefined;
}

function roundFromTransfer(value: string): DrawRound | undefined {
  if (value === "Q1" || value === "Q2" || value === "Q3" || value === "Play-offs" || value === "League phase") {
    return value === "Play-offs" ? "PO" : value === "League phase" ? "LP" : value;
  }
  return undefined;
}

function competitionCode(value: string): UefaCompetitionCode | undefined {
  const upper = value.toLocaleUpperCase();
  if (upper.includes("CHAMPIONS LEAGUE") || upper.startsWith("UCL") || upper === "UCL") return "ucl";
  if (upper.includes("EUROPA LEAGUE") || upper.startsWith("UEL") || upper === "UEL") return "uel";
  if (upper.includes("CONFERENCE LEAGUE") || upper.startsWith("UECL") || upper === "UECL") return "uecl";
  return undefined;
}

function fixtureStage(path: UefaPath, round: QualifyingRound): string {
  return "Qualifying · " + pathLabel(path) + " · " + stageLabel(round);
}

function existingFixturesForStage(world: WorldState, competitionId: string, stage: string, season: string): Fixture[] {
  return world.fixtures.filter((fixture) => fixture.competitionId === competitionId &&
    fixture.season === season && fixture.stage === stage);
}

function fixtureDatePair(round: QualifyingRound, tieIndex: number): { first: string; second: string } {
  const window = UEFA_QUALIFYING_2027_28_CALENDAR.rounds[round];
  return {
    first: window.first[tieIndex % window.first.length],
    second: window.second[tieIndex % window.second.length]
  };
}

function ensureCompetition(world: WorldState, code: UefaCompetitionCode, season: string) {
  const id = COMPETITION_IDS[code];
  const existing = world.competitions.find((competition) => competition.id === id);
  if (existing) {
    existing.season = season;
    return existing;
  }
  const title = code === "ucl" ? "UEFA Champions League" : code === "uel" ? "UEFA Europa League" : "UEFA Conference League";
  const created = {
    id, name: title, shortName: code.toUpperCase(), kind: "continental" as const,
    season, format: "36-club league phase · qualifying paths and play-offs",
    entrantClubIds: [], status: "scheduled" as const, verification: "provisional" as const
  };
  world.competitions.push(created);
  return created;
}

function updateCompetitionEntrants(world: WorldState, season: string): void {
  for (const code of ["ucl", "uel", "uecl"] as const) {
    const competition = ensureCompetition(world, code, season);
    competition.entrantClubIds = [...new Set((world.uefaQualifications ?? [])
      .filter((record) => record.season === season && record.competition === code &&
        record.status !== "eliminated" && record.currentRound !== "ELIMINATED")
      .map((record) => record.clubId))];
    if (competition.entrantClubIds.length) competition.status = "scheduled";
  }
}

function updateToNextStage(record: UefaQualification, next: DrawRound): void {
  record.currentRound = next;
  if (next === "LP") {
    record.entryStage = "league-phase";
    record.entryRound = undefined;
    record.status = "qualified";
  } else if (next === "PO") {
    record.entryStage = "play-offs";
    record.entryRound = undefined;
    record.status = "provisional";
  } else {
    record.entryStage = "qualifying";
    record.entryRound = next;
    record.status = "provisional";
  }
}

function applyLoserTransfer(record: UefaQualification, sourceRound: QualifyingRound): boolean {
  const sourceCompetition = record.competition === "ucl" ? "UCL" : record.competition === "uel" ? "UEL" : "UECL";
  const sourcePath = pathLabel(record.path);
  const fromRound = stageLabel(sourceRound);
  const route = UEFA_QUALIFYING_TRANSFERS.find((item) =>
    item.from.toLocaleUpperCase().includes(sourceCompetition) &&
    item.from.includes(sourcePath) &&
    item.from.includes(fromRound)
  );
  if (!route) {
    record.status = "eliminated";
    record.currentRound = "ELIMINATED";
    return false;
  }
  const targetCompetition = competitionCode(route.to);
  const targetPathText = route.targetPath;
  const targetPath = transferPath(targetPathText);
  const targetRound = roundFromTransfer(route.targetRound);
  if (!targetCompetition || !targetPath || !targetRound) {
    record.status = "eliminated";
    record.currentRound = "ELIMINATED";
    return false;
  }
  record.competition = targetCompetition;
  record.path = targetPath;
  record.sourceSelector = "uefa-transfer";
  updateToNextStage(record, targetRound);
  return true;
}

function resolveAggregateTie(fixtures: Fixture[], world: WorldState): { winnerId: string; loserId: string } | undefined {
  if (!fixtures.length || fixtures.some((fixture) => fixture.homeGoals === null || fixture.awayGoals === null)) return undefined;
  const goals = new Map<string, number>();
  for (const fixture of fixtures) {
    goals.set(fixture.homeClubId, (goals.get(fixture.homeClubId) ?? 0) + (fixture.homeGoals ?? 0));
    goals.set(fixture.awayClubId, (goals.get(fixture.awayClubId) ?? 0) + (fixture.awayGoals ?? 0));
  }
  const entries = [...goals.entries()].sort((a, b) => b[1] - a[1]);
  if (entries.length !== 2) return undefined;
  if (entries[0][1] !== entries[1][1]) return { winnerId: entries[0][0], loserId: entries[1][0] };
  // Extra-time and penalty events are not simulated yet. A deterministic shoot-out
  // decision is used so that a drawn two-leg tie can still progress reproducibly.
  const seed = fixtures.reduce((sum, fixture) => sum + fixture.matchSeed, 0) + world.seed + world.dayNumber;
  const winnerIndex = new SeededRandom(seed).int(0, 1);
  return { winnerId: entries[winnerIndex][0], loserId: entries[1 - winnerIndex][0] };
}

/**
 * Schedules the next qualifying draw from all domestic base places currently loaded.
 * The access list determines which clubs enter each qualifying round. When an odd
 * number of clubs needs pairing, the highest-rated entrant receives the bye; all
 * remaining pairings are then made by a fully randomized open draw.
 */
export function scheduleUefaQualifyingDraws(world: WorldState, season = "2027/28"): number {
  const records = (world.uefaQualifications ?? []).filter((record) =>
    record.season === season && record.currentRound &&
    ["Q1", "Q2", "Q3", "PO"].includes(record.currentRound) &&
    record.status !== "eliminated" && record.status !== "qualified"
  );
  let fixtureCount = 0;
  const groups = new Map<string, UefaQualification[]>();
  for (const record of records) {
    const key = [record.competition, record.path, record.currentRound].join("|");
    const list = groups.get(key) ?? [];
    list.push(record);
    groups.set(key, list);
  }

  for (const [key, group] of groups) {
    const [code, path, round] = key.split("|") as [UefaCompetitionCode, UefaPath, QualifyingRound];
    const competitionId = COMPETITION_IDS[code];
    const stage = fixtureStage(path, round);
    const existing = existingFixturesForStage(world, competitionId, stage, season);
    if (existing.length) continue;
    const previousRound: Record<QualifyingRound, QualifyingRound | undefined> = {
      Q1: undefined, Q2: "Q1", Q3: "Q2", PO: "Q3"
    };
    const prior = previousRound[round];
    if (prior && (world.uefaQualifications ?? []).some((record) =>
      record.season === season && record.competition === code && record.path === path &&
      record.currentRound === prior && record.status !== "eliminated" && record.status !== "qualified"
    )) continue;
    const ranked = [...group].sort((a, b) => {
      const left = world.clubs.find((club) => club.id === a.clubId)?.currentRating ?? 0;
      const right = world.clubs.find((club) => club.id === b.clubId)?.currentRating ?? 0;
      return right - left || a.clubId.localeCompare(b.clubId);
    });
    const byeRecord = ranked.length % 2 === 1 ? ranked.shift() : undefined;
    if (byeRecord) {
      const next = nextRoundForWinner(code, path, round);
      if (next) updateToNextStage(byeRecord, next);
      else {
        byeRecord.currentRound = "LP";
        byeRecord.status = "qualified";
      }
    }
    if (ranked.length < 2) continue;
    const random = new SeededRandom(world.seed + world.dayNumber + key.length * 701);
    const drawn = random.shuffle(ranked);
    const half = drawn.length / 2;
    const roundNumber = roundIndex(round);
    for (let index = 0; index < half; index++) {
      const firstRecord = drawn[index * 2];
      const secondRecord = drawn[index * 2 + 1];
      const firstHome = random.int(0, 1) === 0 ? firstRecord.clubId : secondRecord.clubId;
      const firstAway = firstHome === firstRecord.clubId ? secondRecord.clubId : firstRecord.clubId;
      const tieId = competitionId + "-" + season.replace("/", "-") + "-" + path + "-" + round + "-tie" + (index + 1);
      const dates = fixtureDatePair(round, index);
      const matchSeed = world.seed + world.dayNumber + roundNumber * 1009 + index * 97;
      world.fixtures.push({
        id: tieId + "-leg1", tieId, date: dates.first, season, competitionId, stage,
        round: roundNumber, homeClubId: firstHome, awayClubId: firstAway,
        status: "scheduled", homeGoals: null, awayGoals: null, matchSeed, leg: 1
      });
      world.fixtures.push({
        id: tieId + "-leg2", tieId, date: dates.second, season, competitionId, stage,
        round: roundNumber, homeClubId: firstAway, awayClubId: firstHome,
        status: "scheduled", homeGoals: null, awayGoals: null, matchSeed: matchSeed + 1, leg: 2
      });
      seededRecord.status = "scheduled";
      unseededRecord.status = "scheduled";
      fixtureCount += 2;
    }
    const competition = ensureCompetition(world, code, season);
    competition.status = "active";
    world.news.unshift({
      id: "uefa-qualifying-draw-" + season + "-" + code + "-" + path + "-" + round,
      date: world.date, category: "competition",
      headline: stage + " draw confirmed",
      body: "An open random draw has been generated for " + ranked.length +
        " clubs" + (byeRecord ? "; " + world.clubs.find((club) => club.id === byeRecord.clubId)?.name + " receives a bye." : "") +
        ". The qualifying access list determined the entrants; pairings were not split into seeded and unseeded pots. The 2027/28 match-date window is provisional.",
      clubIds: group.map((record) => record.clubId), playerIds: []
    });
  }
  updateCompetitionEntrants(world, season);
  if (fixtureCount) world.news = world.news.slice(0, 1000);
  return fixtureCount;
}

/** Progresses finished two-leg UEFA ties, applies the official 2026/27 transfer
 * matrix, and schedules the next available qualifying phase. */
export function progressUefaQualifying(world: WorldState, season = "2027/28"): number {
  const qualifyingFixtures = world.fixtures.filter((fixture) =>
    fixture.season === season && COMPETITION_CODES.has(fixture.competitionId) &&
    fixture.stage.startsWith("Qualifying · ")
  );
  const byStage = new Map<string, Fixture[]>();
  for (const fixture of qualifyingFixtures) {
    const key = fixture.competitionId + "|" + fixture.stage;
    const list = byStage.get(key) ?? [];
    list.push(fixture);
    byStage.set(key, list);
  }
  let tiesResolved = 0;
  for (const [key, fixtures] of byStage) {
    if (!fixtures.length || fixtures.some((fixture) => fixture.status !== "played")) continue;
    const [competitionId, stage] = key.split("|");
    const code = COMPETITION_CODES.get(competitionId)!;
    const match = stage.match(/^Qualifying · (Champions Path|League Path|Main Path) · (Q1|Q2|Q3|Play-offs)$/);
    if (!match) continue;
    const path = transferPath(match[1]);
    const round = roundFromTransfer(match[2]);
    if (!path || !round || round === "LP") continue;
    const roundFixtures = new Map<string, Fixture[]>();
    for (const fixture of fixtures) {
      if (!fixture.tieId) continue;
      const list = roundFixtures.get(fixture.tieId) ?? [];
      list.push(fixture);
      roundFixtures.set(fixture.tieId, list);
    }
    const records = (world.uefaQualifications ?? []).filter((record) =>
      record.season === season && record.competition === code && record.path === path && record.currentRound === round
    );
    let changed = false;
    for (const tieFixtures of roundFixtures.values()) {
      if (tieFixtures.length !== 2 || tieFixtures.some((fixture) => fixture.status !== "played")) continue;
      const winnerLoser = resolveAggregateTie(tieFixtures, world);
      if (!winnerLoser) continue;
      const winner = records.find((record) => record.clubId === winnerLoser.winnerId);
      const loser = records.find((record) => record.clubId === winnerLoser.loserId);
      if (winner) {
        const next = nextRoundForWinner(code, path, round);
        if (next) {
          updateToNextStage(winner, next);
          changed = true;
        } else {
          winner.status = "eliminated";
          winner.currentRound = "ELIMINATED";
        }
      }
      if (loser) {
        applyLoserTransfer(loser, round);
        changed = true;
      }
      tiesResolved++;
    }
    if (changed) {
      world.news.unshift({
        id: "uefa-qualifying-progress-" + world.dayNumber + "-" + code + "-" + path + "-" + round,
        date: world.date, category: "competition",
        headline: "UEFA " + code.toUpperCase() + " " + stageLabel(round) + " ties completed",
        body: tiesResolved + " qualifying ties were resolved on aggregate. Drawn ties use a reproducible penalty shoot-out placeholder; extra time and event-by-event penalties are not yet simulated.",
        clubIds: fixtures.flatMap((fixture) => [fixture.homeClubId, fixture.awayClubId]), playerIds: []
      });
    }
  }
  updateCompetitionEntrants(world, season);
  scheduleUefaQualifyingDraws(world, season);
  startUefaLeaguePhases(world, season);
  return tiesResolved;
}

export function startUefaLeaguePhases(world: WorldState, season = "2027/28"): number {
  let created = 0;
  for (const code of ["ucl", "uel", "uecl"] as const) {
    const competitionId = COMPETITION_IDS[code];
    const existing = world.fixtures.some((fixture) =>
      fixture.competitionId === competitionId && fixture.season === season && fixture.stage === "League Phase"
    );
    if (existing) continue;
    const qualified = (world.uefaQualifications ?? []).filter((record) =>
      record.season === season && record.competition === code &&
      (record.currentRound === "LP" || record.status === "qualified") &&
      record.status !== "eliminated"
    );
    if (qualified.length !== 36) continue;
    const clubs = qualified.map((record) => world.clubs.find((club) => club.id === record.clubId))
      .filter((club): club is NonNullable<typeof club> => Boolean(club));
    if (clubs.length !== 36) continue;
    const fixtures = generateUefaLeaguePhase(clubs, competitionId, UEFA_QUALIFYING_2027_28_CALENDAR.leaguePhaseMatchdays[0], world.seed + code.length * 7919)
      .map((fixture) => ({
        ...fixture,
        date: UEFA_QUALIFYING_2027_28_CALENDAR.leaguePhaseMatchdays[fixture.round - 1] ?? fixture.date,
        season
      }));
    world.fixtures.push(...fixtures);
    const competition = ensureCompetition(world, code, season);
    competition.entrantClubIds = clubs.map((club) => club.id);
    competition.status = "active";
    world.news.unshift({
      id: "uefa-league-phase-" + season + "-" + code, date: world.date,
      category: "competition",
      headline: "The " + code.toUpperCase() + " league phase line-up is complete",
      body: "All 36 clubs have reached the league phase. The opponent schedule uses a generated eight-match skeleton and does not yet enforce the official pot, association or same-country draw constraints.",
      clubIds: clubs.map((club) => club.id), playerIds: []
    });
    created += fixtures.length;
  }
  if (created) world.news = world.news.slice(0, 1000);
  return created;
}
