import type { Fixture } from "../domain/types";
import { SeededRandom } from "./random";

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function generateRoundRobinFixtures(
  clubIds: string[], competitionId: string, startDate: string,
  legs = 2, seed = 1, season?: string, stage = "League", homeTargets?: number[]
): Fixture[] {
  if (clubIds.length < 2) return [];
  if (!Number.isInteger(legs) || legs < 1 || legs > 4) throw new Error("Round robins support one to four meetings per pair.");
  const rotation: Array<string | null> = [...clubIds];
  if (rotation.length % 2 !== 0) rotation.push(null);
  const roundsPerLeg = rotation.length - 1;
  const gamesPerRound = rotation.length / 2;
  const firstLeg: Array<Array<{ home: string; away: string }>> = [];
  const random = new SeededRandom(seed);

  for (let round = 0; round < roundsPerLeg; round++) {
    const games: Array<{ home: string; away: string }> = [];
    for (let index = 0; index < gamesPerRound; index++) {
      const a = rotation[index];
      const b = rotation[rotation.length - 1 - index];
      if (a === null || b === null) continue;
      const flip = (round + index + random.int(0, 1)) % 2 === 0;
      games.push(flip ? { home: a, away: b } : { home: b, away: a });
    }
    firstLeg.push(games);
    const last = rotation.pop();
    if (last !== undefined) rotation.splice(1, 0, last);
  }

  if (homeTargets) {
    if (homeTargets.length !== clubIds.length || homeTargets.some((value) => !Number.isInteger(value) || value < 0) ||
      homeTargets.reduce((sum, value) => sum + value, 0) !== clubIds.length * (clubIds.length - 1) / 2) {
      throw new Error("Home allocation targets must cover every club and total one home match per pair.");
    }
    const pairs = firstLeg.flat().map((game) => [game.home, game.away] as const);
    const targets = new Map(clubIds.map((id, index) => [id, homeTargets[index]]));
    const current = new Map(clubIds.map((id) => [id, 0]));
    const remaining = new Map(clubIds.map((id) => [id, clubIds.length - 1]));
    const selected = new Map<string, string>();
    function assign(pairIndex: number): boolean {
      if (pairIndex === pairs.length) return clubIds.every((id) => current.get(id) === targets.get(id));
      const [a, b] = pairs[pairIndex];
      remaining.set(a, remaining.get(a)! - 1);
      remaining.set(b, remaining.get(b)! - 1);
      const options = [a, b].sort((left, right) =>
        (targets.get(left)! - current.get(left)!) - (targets.get(right)! - current.get(right)!)
      );
      for (const home of options) {
        const away = home === a ? b : a;
        current.set(home, current.get(home)! + 1);
        const possible = [a, b].every((id) =>
          current.get(id)! <= targets.get(id)! && current.get(id)! + remaining.get(id)! >= targets.get(id)!
        );
        const key = [a, b].sort().join("|");
        if (possible) selected.set(key, home);
        if (possible && assign(pairIndex + 1)) return true;
        selected.delete(key);
        current.set(home, current.get(home)! - 1);
      }
      remaining.set(a, remaining.get(a)! + 1);
      remaining.set(b, remaining.get(b)! + 1);
      return false;
    }
    if (!assign(0)) throw new Error("The requested home allocation cannot be satisfied for this round robin.");
    for (const round of firstLeg) for (const game of round) {
      const key = [game.home, game.away].sort().join("|");
      const home = selected.get(key)!;
      const away = home === game.home ? game.away : game.home;
      game.home = home;
      game.away = away;
    }
  }

  const fixtures: Fixture[] = [];
  const seasonSuffix = season ? `-season-${season.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` : "";
  const stageSuffix = stage === "League" ? "" : `-${stage.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  for (let leg = 1; leg <= legs; leg++) {
    for (let round = 0; round < roundsPerLeg; round++) {
      const games = firstLeg[round];
      for (let gameIndex = 0; gameIndex < games.length; gameIndex++) {
        const game = games[gameIndex];
        const home = leg % 2 === 1 ? game.home : game.away;
        const away = leg % 2 === 1 ? game.away : game.home;
        fixtures.push({
          id: `${competitionId}${seasonSuffix}${stageSuffix}-r${round + 1}-l${leg}-${home}-${away}`,
          date: addDays(startDate, ((leg - 1) * roundsPerLeg + round) * 7),
          season, competitionId, stage,
          round: (leg - 1) * roundsPerLeg + round + 1,
          homeClubId: home, awayClubId: away, status: "scheduled",
          homeGoals: null, awayGoals: null,
          matchSeed: seed + round * 101 + leg * 1009 + gameIndex * 17,
          leg: leg as 1 | 2 | 3 | 4
        });
      }
    }
  }
  return fixtures.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}


export function generateSeededKnockoutRound(
  seededClubIds: string[], competitionId: string, stage: string,
  date: string, seed: number, twoLegged = true, season?: string
): Fixture[] {
  if (seededClubIds.length < 2 || seededClubIds.length % 2 !== 0) {
    throw new Error("Seeded knockout rounds require an even number of clubs.");
  }
  // Historical function name retained for compatibility. Pairings are an open,
  // fully randomized draw; league position does not create protected pots or fixed
  // 1-v-4 / 2-v-3 semi-final paths. The seed only makes the draw reproducible.
  const random = new SeededRandom(seed);
  const drawnClubIds = random.shuffle(seededClubIds);
  const pairs: Array<[string, string]> = [];
  for (let index = 0; index < drawnClubIds.length; index += 2) {
    pairs.push([drawnClubIds[index], drawnClubIds[index + 1]]);
  }
  const fixtures: Fixture[] = [];
  const seasonSuffix = season ? `-season-${season.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` : "";
  pairs.forEach(([first, second], index) => {
    const firstLegHome = random.int(0, 1) === 0 ? first : second;
    const firstLegAway = firstLegHome === first ? second : first;
    const tieId = `${competitionId}${seasonSuffix}-${stage.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-")}-tie${index + 1}`;
    fixtures.push({
      id: `${tieId}-leg1`, date, season, competitionId, stage, round: 1,
      homeClubId: firstLegHome, awayClubId: firstLegAway, status: "scheduled", homeGoals: null, awayGoals: null,
      matchSeed: seed + index * 2, leg: 1, tieId
    });
    if (twoLegged) fixtures.push({
      id: `${tieId}-leg2`, date: addDays(date, 7), season, competitionId, stage, round: 1,
      homeClubId: firstLegAway, awayClubId: firstLegHome, status: "scheduled", homeGoals: null, awayGoals: null,
      matchSeed: seed + index * 2 + 1, leg: 2, tieId
    });
  });
  return fixtures;
}

export function generateKnockoutRound(
  clubIds: string[], competitionId: string, round: number,
  date: string, seed: number, twoLegged = false, season?: string, stageName?: string, dates?: string[],
  secondLegDates?: string[], fixedPairings?: Array<[string, string]>
): Fixture[] {
  if (clubIds.length < 2 || clubIds.length % 2 !== 0) throw new Error("Knockout draws require an even number of clubs.");
  const shuffled = new SeededRandom(seed).shuffle(clubIds);
  const pairs: Array<[string, string]> = fixedPairings ?? Array.from(
    { length: shuffled.length / 2 }, (_, index) => [shuffled[index * 2], shuffled[index * 2 + 1]]
  );
  if (pairs.length * 2 !== clubIds.length ||
    new Set(pairs.flat()).size !== clubIds.length ||
    pairs.flat().some((clubId) => !clubIds.includes(clubId))) {
    throw new Error("Fixed knockout pairings must include every entrant exactly once.");
  }
  const fixtures: Fixture[] = [];
  for (let index = 0; index < pairs.length; index++) {
    const [a, b] = pairs[index];
    const seasonSuffix = season ? `-season-${season.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` : "";
    const tieId = `${competitionId}${seasonSuffix}-r${round}-tie${index + 1}`;
    const matchDate = dates?.length ? dates[index % dates.length] : date;
    fixtures.push({
      id: `${tieId}-leg1`, date: matchDate, season, competitionId, stage: stageName ?? `Round ${round}`, round,
      homeClubId: a, awayClubId: b, status: "scheduled", homeGoals: null, awayGoals: null,
      matchSeed: seed + index, leg: 1, tieId
    });
    if (twoLegged) fixtures.push({
      id: `${tieId}-leg2`, date: secondLegDates?.length ? secondLegDates[index % secondLegDates.length] : addDays(matchDate, 7),
      season, competitionId, stage: stageName ?? `Round ${round}`, round,
      homeClubId: b, awayClubId: a, status: "scheduled", homeGoals: null, awayGoals: null,
      matchSeed: seed + index + 1, leg: 2, tieId
    });
  }
  return fixtures;
}
