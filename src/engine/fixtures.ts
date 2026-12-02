import type { Fixture } from "../domain/types";
import { SeededRandom } from "./random";

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function generateRoundRobinFixtures(
  clubIds: string[], competitionId: string, startDate: string,
  legs = 2, seed = 1, season?: string, stage = "League"
): Fixture[] {
  if (clubIds.length < 2) return [];
  if (!Number.isInteger(legs) || legs < 1 || legs > 3) throw new Error("Round robins support one to three meetings per pair.");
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
          leg: leg as 1 | 2 | 3
        });
      }
    }
  }
  return fixtures.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function generateKnockoutRound(
  clubIds: string[], competitionId: string, round: number,
  date: string, seed: number, twoLegged = false, season?: string
): Fixture[] {
  if (clubIds.length < 2 || clubIds.length % 2 !== 0) throw new Error("Knockout draws require an even number of clubs.");
  const shuffled = new SeededRandom(seed).shuffle(clubIds);
  const fixtures: Fixture[] = [];
  for (let index = 0; index < shuffled.length; index += 2) {
    const a = shuffled[index]; const b = shuffled[index + 1];
    const seasonSuffix = season ? `-season-${season.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` : "";
    const tieId = `${competitionId}${seasonSuffix}-r${round}-tie${index / 2 + 1}`;
    fixtures.push({
      id: `${tieId}-leg1`, date, season, competitionId, stage: `Round ${round}`, round,
      homeClubId: a, awayClubId: b, status: "scheduled", homeGoals: null, awayGoals: null,
      matchSeed: seed + index, leg: 1, tieId
    });
    if (twoLegged) fixtures.push({
      id: `${tieId}-leg2`, date: addDays(date, 7), season, competitionId, stage: `Round ${round}`, round,
      homeClubId: b, awayClubId: a, status: "scheduled", homeGoals: null, awayGoals: null,
      matchSeed: seed + index + 1, leg: 2, tieId
    });
  }
  return fixtures;
}
