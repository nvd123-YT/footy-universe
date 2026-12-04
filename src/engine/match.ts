import type { Club, Fixture, LiveMatch, MatchEvent, MatchStats, Player } from "../domain/types";
import { clamp } from "./random";

export const HOME_ADVANTAGE_RATING_POINTS = 3;

function emptyStats(): MatchStats {
  return { possession: 0, shots: 0, shotsOnTarget: 0, xg: 0, passes: 0, accuratePasses: 0, tackles: 0, corners: 0, fouls: 0, yellowCards: 0, redCards: 0 };
}
function nextRandom(match: LiveMatch): number {
  let x = match.rngState | 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  match.rngState = x >>> 0;
  return (match.rngState >>> 0) / 4294967296;
}
function emit(match: LiveMatch, kind: MatchEvent["kind"], text: string, clubId?: string, playerId?: string): void {
  match.events.push({ id: `${match.fixtureId}-e${match.events.length + 1}`, minute: match.minute, kind, text, clubId, playerId,
    homeScore: match.homeScore, awayScore: match.awayScore });
}
function starters(players: Player[], clubId: string): Player[] {
  return players.filter((p) => p.clubId === clubId && !p.retired).sort((a, b) => b.overall - a.overall).slice(0, 11);
}
function choosePlayer(players: Player[], clubId: string, predicate: (p: Player) => boolean, roll: number): Player | undefined {
  const options = starters(players, clubId).filter(predicate);
  return options.length ? options[Math.floor(roll * options.length)] : undefined;
}
function teamPower(club: Club, players: Player[]): number {
  const firstTeam = starters(players, club.id);
  if (!firstTeam.length) return club.currentRating;
  const squadAverage = firstTeam.reduce((sum, player) => sum + player.overall, 0) / firstTeam.length;
  // Current rating reflects recent form; squad quality remains the larger component.
  return squadAverage * 0.78 + club.currentRating * 0.22;
}
export function createLiveMatch(fixture: Fixture, seed: number): LiveMatch {
  const rngSeed = (seed >>> 0) || 0x4f1bbcdc;
  return { fixtureId: fixture.id, minute: 0, status: "live", homeScore: 0, awayScore: 0,
    homeStats: emptyStats(), awayStats: emptyStats(), events: [], rngState: rngSeed,
    homePossessionTicks: 0, awayPossessionTicks: 0, scorerIds: [] };
}
export function stepLiveMatch(match: LiveMatch, home: Club, away: Club, players: Player[]): LiveMatch {
  if (match.status === "finished") return match;
  if (match.minute === 0 && match.events.length === 0) emit(match, "kickoff", `Kick-off: ${home.name} get the match under way against ${away.name}.`);
  match.minute = Math.min(90, match.minute + 1);
  const powerHome = teamPower(home, players);
  const powerAway = teamPower(away, players);
  const homeShare = clamp(0.5 + (powerHome + HOME_ADVANTAGE_RATING_POINTS - powerAway) / 180, 0.30, 0.70);
  const homeHasBall = nextRandom(match) < homeShare;
  const attackingClub = homeHasBall ? home : away;
  const defendingClub = homeHasBall ? away : home;
  const attackStats = homeHasBall ? match.homeStats : match.awayStats;
  const defenceStats = homeHasBall ? match.awayStats : match.homeStats;
  if (homeHasBall) match.homePossessionTicks++; else match.awayPossessionTicks++;
  // A side typically completes several hundred passes over a full match.
  const passCount = 8 + Math.floor(nextRandom(match) * 6);
  attackStats.passes += passCount;
  for (let pass = 0; pass < passCount; pass++) {
    if (nextRandom(match) < 0.84) attackStats.accuratePasses++;
  }
  if (nextRandom(match) < 0.25) defenceStats.tackles++;

  // Evaluate the current attacking side against the actual defending side. The old
  // implementation reused home-minus-away strength for both teams' shots, which
  // accidentally made a strong home club improve the away team's finishing too.
  const attackingStrength = teamPower(attackingClub, players) +
    (homeHasBall ? HOME_ADVANTAGE_RATING_POINTS : 0);
  const defendingStrength = teamPower(defendingClub, players);
  const attackingEdge = attackingStrength - defendingStrength;
  if (nextRandom(match) < clamp(0.26 + attackingEdge / 800, 0.08, 0.42)) {
    const attacker = choosePlayer(players, attackingClub.id, (p) => ["ST", "W", "AM", "CM"].includes(p.position), nextRandom(match));
    const shotQuality = clamp(0.055 + attackingEdge / 240 + nextRandom(match) * 0.16, 0.025, 0.70);
    attackStats.shots++; attackStats.xg += shotQuality;
    const onTarget = nextRandom(match) < clamp(0.31 + shotQuality * 0.42, 0.28, 0.78);
    if (onTarget) attackStats.shotsOnTarget++;
    const shooter = attacker?.fullName ?? (attackingClub.name + " forward");
    if (nextRandom(match) < shotQuality) {
      if (homeHasBall) match.homeScore++; else match.awayScore++;
      if (attacker) match.scorerIds.push(attacker.id);
      emit(match, "goal", `GOAL! ${shooter} finds the net for ${attackingClub.name} after a dangerous attacking move.`, attackingClub.id, attacker?.id);
    } else if (onTarget) emit(match, "save", `${shooter} tests the goalkeeper, who makes a smart save for ${defendingClub.name}.`, defendingClub.id, attacker?.id);
    else emit(match, "chance", `${shooter} gets a sight of goal but sends the effort wide.`, attackingClub.id, attacker?.id);
  }
  if (nextRandom(match) < 0.085) { attackStats.corners++; emit(match, "corner", `${attackingClub.name} win a corner.`, attackingClub.id); }
  if (nextRandom(match) < 0.22) {
    attackStats.fouls++;
    if (nextRandom(match) < 0.15) { attackStats.yellowCards++; emit(match, "yellow", `Yellow card shown to ${attackingClub.name} after a late challenge.`, attackingClub.id); }
  }
  match.homeStats.possession = Math.round(match.homePossessionTicks / Math.max(1, match.minute) * 100);
  match.awayStats.possession = 100 - match.homeStats.possession;
  if (match.minute === 45) {
    match.status = "halftime";
    emit(match, "halftime", `Half-time: ${home.name} ${match.homeScore}–${match.awayScore} ${away.name}.`);
  } else if (match.minute === 90) {
    match.status = "finished";
    emit(match, "fulltime", `Full-time: ${home.name} ${match.homeScore}–${match.awayScore} ${away.name}.`);
  } else if (match.minute === 46) {
    match.status = "live"; emit(match, "commentary", "The second half is under way.");
  }
  return match;
}
export function simulateMatch(fixture: Fixture, home: Club, away: Club, players: Player[]): LiveMatch {
  const match = createLiveMatch(fixture, fixture.matchSeed);
  while (match.status !== "finished") stepLiveMatch(match, home, away, players);
  return match;
}
export function recordMatchForPlayers(match: LiveMatch, home: Club, away: Club, players: Player[], season: string): void {
  const scorers = new Map<string, number>();
  for (const id of match.scorerIds) scorers.set(id, (scorers.get(id) ?? 0) + 1);
  const startersForMatch = new Set([...starters(players, home.id), ...starters(players, away.id)].map((player) => player.id));
  for (const player of players) {
    if (!startersForMatch.has(player.id)) continue;
    const stats = player.seasonStats[season] ?? {
      appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0,
      yellowCards: 0, redCards: 0, averageRatingTotal: 0
    };
    stats.appearances++; stats.starts++; stats.minutes += 90;
    stats.goals += scorers.get(player.id) ?? 0;
    if (player.position === "GK" && ((player.clubId === home.id && match.awayScore === 0) || (player.clubId === away.id && match.homeScore === 0))) stats.cleanSheets++;
    stats.averageRatingTotal += clamp(6.2 + player.overall / 100 * 1.5 + (scorers.get(player.id) ?? 0) * 1.4, 4, 10);
    player.seasonStats[season] = stats;
    player.career.appearances++; player.career.goals += scorers.get(player.id) ?? 0;
  }
}
