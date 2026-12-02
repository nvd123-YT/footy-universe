import type { CompetitionDefinition } from "../domain/types";

export interface UefaFormatTemplate {
  id: string; name: string; shortName: string; leaguePhaseTeams: 36;
  leaguePhaseGames: 8 | 6; homeGames: 4 | 3; awayGames: 4 | 3;
  pots: 4 | 6; opponentsPerPot: 2 | 1; directRoundOf16: 8;
  playoffPlaces: [number, number]; eliminatedPlaces: [number, number];
  qualifying: { path: string; rounds: string[] }[];
  qualifyingTies: "two_legged"; final: "single_match_neutral_venue"; source: string; season: "2026/27";
}
const UCL_SOURCE = "https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27-Online";
const UEL_SOURCE = "https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27-Online";
const UECL_SOURCE = "https://documents.uefa.com/r/Regulations-of-the-UEFA-Conference-League-2026/27-Online";

export const UEFA_FORMATS: UefaFormatTemplate[] = [
  {
    id: "uefa-champions-league", name: "UEFA Champions League", shortName: "UCL",
    leaguePhaseTeams: 36, leaguePhaseGames: 8, homeGames: 4, awayGames: 4,
    pots: 4, opponentsPerPot: 2, directRoundOf16: 8, playoffPlaces: [9, 24], eliminatedPlaces: [25, 36],
    qualifying: [
      { path: "Champions Path", rounds: ["First qualifying round", "Second qualifying round", "Third qualifying round", "Play-offs"] },
      { path: "League Path", rounds: ["Second qualifying round", "Third qualifying round", "Play-offs"] }
    ],
    qualifyingTies: "two_legged", final: "single_match_neutral_venue", source: UCL_SOURCE, season: "2026/27"
  },
  {
    id: "uefa-europa-league", name: "UEFA Europa League", shortName: "UEL",
    leaguePhaseTeams: 36, leaguePhaseGames: 8, homeGames: 4, awayGames: 4,
    pots: 4, opponentsPerPot: 2, directRoundOf16: 8, playoffPlaces: [9, 24], eliminatedPlaces: [25, 36],
    qualifying: [
      { path: "Main Path", rounds: ["First qualifying round", "Second qualifying round", "Third qualifying round", "Play-offs"] },
      { path: "Champions Path", rounds: ["Third qualifying round", "Play-offs"] }
    ],
    qualifyingTies: "two_legged", final: "single_match_neutral_venue", source: UEL_SOURCE, season: "2026/27"
  },
  {
    id: "uefa-conference-league", name: "UEFA Conference League", shortName: "UECL",
    leaguePhaseTeams: 36, leaguePhaseGames: 6, homeGames: 3, awayGames: 3,
    pots: 6, opponentsPerPot: 1, directRoundOf16: 8, playoffPlaces: [9, 24], eliminatedPlaces: [25, 36],
    qualifying: [
      { path: "Main Path", rounds: ["First qualifying round", "Second qualifying round", "Third qualifying round", "Play-offs"] },
      { path: "Champions Path", rounds: ["Second qualifying round", "Third qualifying round", "Play-offs"] }
    ],
    qualifyingTies: "two_legged", final: "single_match_neutral_venue", source: UECL_SOURCE, season: "2026/27"
  }
];

export interface UefaTransferRoute {
  id: string; from: string; to: string; source: "UCL" | "UEL"; target: "UEL" | "UECL";
  sourcePath: "Champions Path" | "League Path" | "Main Path";
  sourceRound: string; targetPath: "Champions Path" | "Main Path" | "League Phase";
  targetRound: string;
}
// Article 15.03 of the UCL rules and Article 3.06 of the UECL rules, 2026/27.
// These are elimination transfers, not domestic access-list places.
export const UEFA_QUALIFYING_TRANSFERS: UefaTransferRoute[] = [
  { id: "ucl-cp-q1-uecl-cp-q2", from: "UCL · Champions Path · Q1", to: "UECL · Champions Path · Q2", source: "UCL", target: "UECL", sourcePath: "Champions Path", sourceRound: "Q1", targetPath: "Champions Path", targetRound: "Q2" },
  { id: "ucl-cp-q2-uel-cp-q3", from: "UCL · Champions Path · Q2", to: "UEL · Champions Path · Q3", source: "UCL", target: "UEL", sourcePath: "Champions Path", sourceRound: "Q2", targetPath: "Champions Path", targetRound: "Q3" },
  { id: "uel-cp-q3-uecl-cp-po", from: "UEL · Champions Path · Q3", to: "UECL · Champions Path · Play-offs", source: "UEL", target: "UECL", sourcePath: "Champions Path", sourceRound: "Q3", targetPath: "Champions Path", targetRound: "Play-offs" },
  { id: "ucl-cp-q3-uel-cp-po", from: "UCL · Champions Path · Q3", to: "UEL · Play-offs", source: "UCL", target: "UEL", sourcePath: "Champions Path", sourceRound: "Q3", targetPath: "Champions Path", targetRound: "Play-offs" },
  { id: "uel-cp-po-uecl-lp", from: "UEL · Champions Path · Play-offs", to: "UECL · League phase", source: "UEL", target: "UECL", sourcePath: "Champions Path", sourceRound: "Play-offs", targetPath: "League Phase", targetRound: "League phase" },
  { id: "ucl-cp-po-uel-lp", from: "UCL · Champions Path · Play-offs", to: "UEL · League phase", source: "UCL", target: "UEL", sourcePath: "Champions Path", sourceRound: "Play-offs", targetPath: "League Phase", targetRound: "League phase" },
  { id: "ucl-lp-q2-uel-main-q3", from: "UCL · League Path · Q2", to: "UEL · Main Path · Q3", source: "UCL", target: "UEL", sourcePath: "League Path", sourceRound: "Q2", targetPath: "Main Path", targetRound: "Q3" },
  { id: "uel-main-q3-uecl-main-po", from: "UEL · Main Path · Q3", to: "UECL · Main Path · Play-offs", source: "UEL", target: "UECL", sourcePath: "Main Path", sourceRound: "Q3", targetPath: "Main Path", targetRound: "Play-offs" },
  { id: "ucl-lp-q3-uel-lp", from: "UCL · League Path · Q3", to: "UEL · League phase", source: "UCL", target: "UEL", sourcePath: "League Path", sourceRound: "Q3", targetPath: "League Phase", targetRound: "League phase" },
  { id: "ucl-lp-po-uel-lp", from: "UCL · League Path · Play-offs", to: "UEL · League phase", source: "UCL", target: "UEL", sourcePath: "League Path", sourceRound: "Play-offs", targetPath: "League Phase", targetRound: "League phase" },
  { id: "uel-main-q1-uecl-main-q2", from: "UEL · Main Path · Q1", to: "UECL · Main Path · Q2", source: "UEL", target: "UECL", sourcePath: "Main Path", sourceRound: "Q1", targetPath: "Main Path", targetRound: "Q2" },
  { id: "uel-main-q2-uecl-main-q3", from: "UEL · Main Path · Q2", to: "UECL · Main Path · Q3", source: "UEL", target: "UECL", sourcePath: "Main Path", sourceRound: "Q2", targetPath: "Main Path", targetRound: "Q3" },
  { id: "uel-main-po-uecl-lp", from: "UEL · Main Path · Play-offs", to: "UECL · League phase", source: "UEL", target: "UECL", sourcePath: "Main Path", sourceRound: "Play-offs", targetPath: "League Phase", targetRound: "League phase" }
];

export function buildUefaCompetitionDefinitions(season: string): CompetitionDefinition[] {
  return UEFA_FORMATS.map((format) => ({
    id: format.id, name: format.name, shortName: format.shortName, kind: "continental",
    season, format: `${format.leaguePhaseTeams}-team league phase; ${format.leaguePhaseGames} matches per club`,
    entrantClubIds: [], status: "scheduled", verification: "verified", source: format.source
  }));
}
