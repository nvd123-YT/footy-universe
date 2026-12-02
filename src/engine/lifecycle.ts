import type { Club, NewsItem, Player } from "../domain/types";
import { generateYouthPlayer } from "./playerGenerator";
import { SeededRandom, clamp } from "./random";

export interface LifecycleResult {
  activePlayers: Player[];
  retiredPlayers: Player[];
  news: NewsItem[];
}

export function advanceSeasonLifecycle(
  players: Player[],
  clubs: Club[],
  nextSeason: string,
  seed: number,
  date: string
): LifecycleResult {
  const random = new SeededRandom(seed);
  const activePlayers: Player[] = [];
  const retiredPlayers: Player[] = [];
  const news: NewsItem[] = [];

  for (const source of players) {
    const player = structuredClone(source);
    player.age += 1;
    const growth = player.age <= 20 ? random.int(0, 3)
      : player.age <= 23 ? random.int(0, 2)
      : player.age <= 28 ? random.int(-1, 1)
      : player.age <= 31 ? random.int(-2, 0)
      : random.int(-4, -1);
    const professionalismOffset = player.isYouth ? 1 : 0;
    player.overall = Math.round(clamp(player.overall + growth + professionalismOffset, 1, player.potential));
    if (player.age >= 35) {
      const retirementChance = clamp(0.12 + (player.age - 35) * 0.18 + (player.overall < 45 ? 0.15 : 0), 0, 0.92);
      if (random.next() < retirementChance) {
        player.retired = true;
        retiredPlayers.push(player);
        news.push({
          id: `retirement-${player.id}-${nextSeason}`, date, category: "retirement",
          headline: `${player.fullName} announces retirement`,
          body: `${player.fullName} ends a playing career at age ${player.age}.`,
          clubIds: [player.clubId], playerIds: [player.id]
        });
        continue;
      }
    }
    player.isYouth = false;
    player.seasonStats[nextSeason] = { appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRatingTotal: 0 };
    activePlayers.push(player);
  }

  for (const club of clubs) {
    const intakeSize = random.int(3, 5);
    for (let i = 0; i < intakeSize; i++) {
      const youth = generateYouthPlayer(club, seed + i * 131 + club.baseRating, nextSeason, i + 1);
      activePlayers.push(youth);
      news.push({
        id: `youth-${youth.id}`, date, category: "development",
        headline: `${club.shortName} promote academy prospect ${youth.fullName}`,
        body: `${youth.fullName}, aged ${youth.age}, joins the senior player pool with an overall of ${youth.overall} and potential of ${youth.potential}.`,
        clubIds: [club.id], playerIds: [youth.id]
      });
    }
  }
  return { activePlayers, retiredPlayers, news };
}
