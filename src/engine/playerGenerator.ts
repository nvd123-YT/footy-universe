import type { Club, Player, Position } from "../domain/types";
import { NATION_NAME_POOLS, createFullName } from "../data/namePools";
import { SeededRandom, clamp } from "./random";

const SQUAD_POSITIONS: Position[] = [
  "GK", "GK", "GK",
  "CB", "CB", "CB", "CB", "FB", "FB", "FB", "FB",
  "DM", "DM", "CM", "CM", "CM", "CM", "AM",
  "W", "W", "ST", "ST", "ST"
];

export function generateSquad(club: Club, seed: number, season: string): Player[] {
  const random = new SeededRandom(seed ^ hash(club.id));
  return SQUAD_POSITIONS.map((position, index) => makePlayer(club, random, season, position, index, false));
}

export function generateYouthPlayer(club: Club, seed: number, season: string, sequence: number): Player {
  const random = new SeededRandom(seed ^ hash(`${club.id}-youth-${season}-${sequence}`));
  const positions: Position[] = ["GK", "CB", "FB", "DM", "CM", "AM", "W", "ST"];
  return makePlayer(club, random, season, positions[random.int(0, positions.length - 1)], sequence, true);
}

function makePlayer(club: Club, random: SeededRandom, season: string, position: Position, index: number, youth: boolean): Player {
  const age = youth ? random.int(15, 18) : random.int(18, 34);
  const ageCurve = age < 21 ? 3 : age < 25 ? 1 : age < 30 ? 0 : age < 33 ? -2 : -4;
  const roleAdjustment = position === "GK" ? 0 : position === "ST" ? 1 : 0;
  const overall = Math.round(clamp(club.baseRating + random.int(-13, 10) + roleAdjustment + ageCurve - (youth ? 17 : 0), 12, 97));
  const potential = Math.round(clamp(overall + random.int(0, youth ? 28 : age < 22 ? 22 : age < 26 ? 12 : 4), overall, 99));
  const pool = NATION_NAME_POOLS[club.nation];
  const fullName = pool ? createFullName(club.nation, () => random.next()) : `Generated Player ${index + 1}`;
  return {
    id: `${club.id}-p-${season.replace("/", "-")}-${youth ? "y" : "s"}-${String(index + 1).padStart(3, "0")}`,
    fullName, nation: club.nation, age, overall, potential, position, clubId: club.id,
    isGenerated: true, isYouth: youth, retired: false,
    seasonStats: { [season]: emptyPlayerStats() },
    career: { appearances: 0, goals: 0, assists: 0 }
  };
}

export function emptyPlayerStats() {
  return { appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRatingTotal: 0 };
}

export function nationNamePoolCoverage(): { associations: number; pools: number } {
  return { associations: 55, pools: Object.keys(NATION_NAME_POOLS).length };
}

function hash(value: string): number {
  let result = 2166136261;
  for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619);
  return result >>> 0;
}
