import type { Club, Fixture, LeagueRow } from "../domain/types";

export function calculateLeagueTable(clubs: Club[], fixtures: Fixture[], pointsForWin = 3): LeagueRow[] {
  const rows = new Map<string, LeagueRow>();
  for (const club of clubs) rows.set(club.id, {
    clubId: club.id, position: 0, played: 0, won: 0, drawn: 0, lost: 0,
    goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0, form: []
  });

  const ordered = [...fixtures].sort((a, b) => a.date.localeCompare(b.date) || a.round - b.round);
  for (const fixture of ordered) {
    if (fixture.status !== "played" || fixture.homeGoals === null || fixture.awayGoals === null) continue;
    const home = rows.get(fixture.homeClubId);
    const away = rows.get(fixture.awayClubId);
    if (!home || !away) continue;
    const hg = fixture.homeGoals;
    const ag = fixture.awayGoals;
    home.played++; away.played++;
    home.goalsFor += hg; home.goalsAgainst += ag;
    away.goalsFor += ag; away.goalsAgainst += hg;
    if (hg > ag) { home.won++; home.points += pointsForWin; away.lost++; home.form.push("W"); away.form.push("L"); }
    else if (hg < ag) { away.won++; away.points += pointsForWin; home.lost++; home.form.push("L"); away.form.push("W"); }
    else { home.drawn++; away.drawn++; home.points++; away.points++; home.form.push("D"); away.form.push("D"); }
  }

  const result = [...rows.values()];
  for (const row of result) row.goalDifference = row.goalsFor - row.goalsAgainst;
  result.sort((a, b) =>
    b.points - a.points ||
    b.goalDifference - a.goalDifference ||
    b.goalsFor - a.goalsFor ||
    a.clubId.localeCompare(b.clubId)
  );
  result.forEach((row, index) => { row.position = index + 1; row.form = row.form.slice(-5); });
  return result;
}

export function leagueProgress(fixtures: Fixture[]): { played: number; total: number; percent: number } {
  const total = fixtures.length;
  const played = fixtures.filter((fixture) => fixture.status === "played").length;
  return { played, total, percent: total ? Math.round(played / total * 100) : 0 };
}

export function resolvePromotionRelegation(
  tiers: Array<{ leagueId: string; clubs: Club[]; table: LeagueRow[]; promotionPlaces: number; relegationPlaces: number; playoffPlaces?: number }>
): { promoted: string[]; relegated: string[]; moves: Array<{ clubId: string; from: string; to: string; type: "promotion" | "relegation" }> } {
  const promoted: string[] = [];
  const relegated: string[] = [];
  const moves: Array<{ clubId: string; from: string; to: string; type: "promotion" | "relegation" }> = [];
  for (let tier = 0; tier < tiers.length - 1; tier++) {
    const upper = tiers[tier];
    const lower = tiers[tier + 1];
    const up = lower.table.slice(0, lower.promotionPlaces).map((row) => row.clubId);
    const down = upper.table.slice(-upper.relegationPlaces).map((row) => row.clubId);
    for (const id of up) { promoted.push(id); moves.push({ clubId: id, from: lower.leagueId, to: upper.leagueId, type: "promotion" }); }
    for (const id of down) { relegated.push(id); moves.push({ clubId: id, from: upper.leagueId, to: lower.leagueId, type: "relegation" }); }
  }
  return { promoted, relegated, moves };
}
