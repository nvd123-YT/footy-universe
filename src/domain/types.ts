export type CompetitionKind = "league" | "cup" | "continental" | "super_cup";
export type SeasonCalendarType = "calendar-year" | "split-season";
export type SplitPointsPolicy = "carry" | "halve-floor" | "halve-nearest" | "reset";
export type SplitGoalDifferencePolicy = "carry" | "reset";
export type CupResearchLevel = "complete-format" | "draw-and-dates" | "format-partial" | "competition-confirmed" | "name-only";
export type MatchStatus = "scheduled" | "live" | "played" | "postponed";
export type Position = "GK" | "CB" | "FB" | "DM" | "CM" | "AM" | "W" | "ST";
export interface Association { id: string; name: string; isoCode: string; region: "north" | "west" | "central" | "south" | "east"; status: "active" | "restricted" | "suspended"; }
export interface PlayerSeasonStats { appearances: number; starts: number; minutes: number; goals: number; assists: number; cleanSheets: number; yellowCards: number; redCards: number; averageRatingTotal: number; }
export interface Player {
  id: string; fullName: string; nation: string; age: number; overall: number; potential: number;
  position: Position; clubId: string; isGenerated: true; isYouth: boolean; retired: boolean;
  seasonStats: Record<string, PlayerSeasonStats>; career: { appearances: number; goals: number; assists: number };
}
export interface Club {
  id: string; name: string; shortName: string; nation: string; city: string; leagueId: string;
  cupOnly?: boolean; tier: number; baseRating: number; currentRating: number; reputation: number;
  eloRating?: number; eloAsOf?: string; eloSource?: string; ratingSource?: string;
  stadium: string; foundedYear: number;
  seasonStats: { played: number; won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number; points: number };
  history: Array<{ season: string; leagueId: string; position: number; points: number }>;
}
export interface LeagueDefinition {
  id: string; associationId: string; name: string; tier: number; clubIds: string[];
  teams: number; legs: number; pointsForWin: number; promotionPlaces: number;
  relegationPlaces: number; playoffPlaces: number; calendarType?: SeasonCalendarType;
  splitAfterRounds?: number; splitGroups?: number; splitGroupSizes?: number[]; splitGroupLegs?: number[];
  splitGroupNames?: string[]; splitPointsPolicy?: SplitPointsPolicy; splitGroupPointsPolicies?: SplitPointsPolicy[]; splitGoalDifferencePolicy?: SplitGoalDifferencePolicy;
  splitGroupHomeTargets?: number[][]; placementPlayoff?: { groupIndex: number; semiFinalLegs: 2; finalLegs: 2; seededSemiFinals: true };
  formatVerification?: "verified" | "provisional"; formatSource?: string; formatNotes?: string[];
  verification: "verified" | "provisional"; source?: string; season?: string;
  seasonStart?: string; seasonEnd?: string; playoffFormat?: string; tieBreakers?: string[];
}
export interface CupRoundDefinition { name: string; dates?: string[]; secondLegDates?: string[]; twoLegged?: boolean; }
export interface CupRulesDefinition {
  rounds: CupRoundDefinition[];
  entryRoundByClub: Record<string, number>;
  fixedPairingsByRound?: Record<number, Array<[string, string]>>;
  /** Pairs winners by zero-based fixture index from the immediately preceding round. */
  fixedWinnerPairingsByRound?: Record<number, Array<[number, number]>>;
  /** For two-leg ties, choose by match points, then total goal difference, then penalties. */
  twoLeggedDecision?: "aggregate-goals" | "match-points-then-goal-difference";
  source?: string;
  winnerQualification?: { competition: "uecl" | "uel" | "ucl"; stage: string; season: string; source: string };
}
export interface CompetitionDefinition {
  id: string; name: string; shortName: string; kind: CompetitionKind; associationId?: string;
  season: string; format: string; entrantClubIds: string[]; calendarType?: SeasonCalendarType;
  cupRules?: CupRulesDefinition; winnerClubId?: string;
  researchLevel?: CupResearchLevel; knownEntrantCount?: number; missingData?: string[];
  status: "active" | "scheduled" | "completed"; verification: "verified" | "provisional"; source?: string;
}
export interface UefaQualification {
  id: string; season: string; associationId: string; associationRank: number; clubId: string;
  competition: "ucl" | "uel" | "uecl";
  entryStage: "league-phase" | "play-offs" | "qualifying";
  entryRound?: "Q1" | "Q2" | "Q3";
  path: "champions" | "league" | "main";
  sourceSelector: "league-position" | "cup-winner" | "cup-winner-replacement" | "uefa-transfer";
  domesticPosition?: number; accessListSeason: string;
  currentRound?: "Q1" | "Q2" | "Q3" | "PO" | "LP" | "ELIMINATED";
  status: "provisional" | "scheduled" | "qualified" | "eliminated";
}
export interface Fixture {
  id: string; date: string; season?: string; competitionId: string; stage: string; round: number;
  homeClubId: string; awayClubId: string; status: MatchStatus; homeGoals: number | null;
  awayGoals: number | null; homeXg?: number; awayXg?: number; matchSeed: number;
  leg?: 1 | 2 | 3 | 4; tieId?: string; watched?: boolean;
}
export interface MatchStats {
  possession: number; shots: number; shotsOnTarget: number; xg: number; passes: number;
  accuratePasses: number; tackles: number; corners: number; fouls: number; yellowCards: number; redCards: number;
}
export interface MatchEvent {
  id: string; minute: number; addedTime?: number;
  kind: "kickoff" | "commentary" | "chance" | "save" | "goal" | "yellow" | "red" | "corner" | "halftime" | "fulltime" | "substitution";
  clubId?: string; playerId?: string; text: string; homeScore: number; awayScore: number;
}
export interface LiveMatch {
  fixtureId: string; minute: number; status: "live" | "halftime" | "finished";
  homeScore: number; awayScore: number; homeStats: MatchStats; awayStats: MatchStats;
  events: MatchEvent[]; rngState: number; homePossessionTicks: number; awayPossessionTicks: number; scorerIds: string[];
}
export interface NewsItem {
  id: string; date: string; category: "match" | "transfer" | "development" | "retirement" | "competition" | "world";
  headline: string; body: string; clubIds: string[]; playerIds: string[];
}
export interface LeagueRow {
  clubId: string; position: number; played: number; won: number; drawn: number; lost: number;
  goalsFor: number; goalsAgainst: number; goalDifference: number; points: number; form: string[];
  groupName?: string; groupPosition?: number;
}
export interface ClubDataEntry {
  id: string; name: string; shortName?: string; nation: string; city?: string; leagueId: string;
  cupOnly?: boolean; stadium?: string; foundedYear?: number; baseRating?: number; reputation?: number;
  eloRating?: number; eloAsOf?: string; eloSource?: string;
}
export interface LeagueDataEntry {
  id: string; associationId: string; name: string; tier: number; clubIds: string[]; legs: number;
  pointsForWin?: number; promotionPlaces?: number; relegationPlaces?: number; playoffPlaces?: number;
  playoffFormat?: string; tieBreakers?: string[]; seasonStart: string; seasonEnd: string;
  verification: "verified" | "provisional"; source: string; season?: string; calendarType?: SeasonCalendarType;
  splitAfterRounds?: number; splitGroups?: number; splitGroupSizes?: number[]; splitGroupLegs?: number[];
  splitGroupNames?: string[]; splitPointsPolicy?: SplitPointsPolicy; splitGroupPointsPolicies?: SplitPointsPolicy[]; splitGoalDifferencePolicy?: SplitGoalDifferencePolicy;
  splitGroupHomeTargets?: number[][]; placementPlayoff?: { groupIndex: number; semiFinalLegs: 2; finalLegs: 2; seededSemiFinals: true };
  formatVerification?: "verified" | "provisional"; formatSource?: string; formatNotes?: string[];
}
export interface CompetitionDataEntry {
  id: string; name: string; shortName: string; kind: "cup" | "super_cup"; associationId: string;
  season: string; format: string; entrantClubIds: string[]; source?: string; verification: "verified" | "provisional"; calendarType?: SeasonCalendarType;
  cupRules?: CupRulesDefinition;
  researchLevel?: CupResearchLevel;
  knownEntrantCount?: number;
  missingData?: string[];
}
export interface WorldDataPack {
  kind: "footy-universe-data-pack"; schemaVersion: 1; season: string; seed?: number;
  sourceManifest: Array<{ title: string; url: string; accessed: string; license?: string }>;
  clubs: ClubDataEntry[]; leagues: LeagueDataEntry[]; domesticCompetitions?: CompetitionDataEntry[];
  coverage?: { complete?: boolean; missingDivisions?: string[]; missingCups?: string[]; missingFormats?: string[]; missingUefa?: string[] };
  assumptions?: string[];
}
export interface WorldState {
  schemaVersion: 1; worldId: string; worldName: string; seed: number; date: string;
  season: string; dayNumber: number; associations: Association[]; clubs: Club[]; players: Player[];
  leagues: LeagueDefinition[]; competitions: CompetitionDefinition[]; fixtures: Fixture[];
  news: NewsItem[]; retiredPlayers: Player[]; watchedMatch: LiveMatch | null; dataMode: "empty" | "real_data_pack";
  dataCoverage: { complete: boolean; loadedAssociations: string[]; missingAssociations: string[]; missingDivisions: string[]; missingCups: string[]; missingFormats: string[]; missingUefa: string[] };
  dataAssumptions?: string[];
  uefaQualifications?: UefaQualification[];
}
