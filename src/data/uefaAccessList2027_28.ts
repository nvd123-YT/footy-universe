export type UefaCompetitionCode = "ucl" | "uel" | "uecl";
export type UefaEntryStage = "league-phase" | "play-offs" | "qualifying";
export type UefaPath = "champions" | "league" | "main";

export interface UefaDomesticRoute {
  competition: UefaCompetitionCode;
  sourceSelector: "league-position" | "cup-winner";
  leaguePosition?: number;
  entryStage: UefaEntryStage;
  entryRound?: "Q1" | "Q2" | "Q3";
  path: UefaPath;
}

export interface UefaAssociationAccess {
  associationId: string;
  rank: number;
  uclLeaguePhase: number;
  uclQualifying: number;
  uelLeaguePhase: number;
  uelQualifying: number;
  ueclPlayOffs: number;
  ueclQualifying: number;
  uclQualifyingRound?: "Q1" | "Q2" | "Q3";
  uelQualifyingRound?: "Q1" | "Q2" | "Q3";
  ueclQualifyingRound?: "Q1" | "Q2" | "Q3";
}

export const UEFA_ACCESS_LIST_SEASON = "2027/28";
export const UEFA_ACCESS_LIST_BASIS = "Association coefficients at the end of 2025/26 (2021/22–2025/26)";
export const UEFA_ACCESS_LIST_SOURCE = "https://fortheleague.com/rankings/places";
export const UEFA_ACCESS_LIST_NOTES = [
  "Base allocations are set by the association ranking at the end of 2025/26 and are for the 2027/28 season.",
  "The 2027/28 allocation is provisional: two European Performance Spots and three titleholder places are still in play for 2026/27.",
  "The access-stage and club-position routes below follow the published 9 September 2026 base access-list enclosure; titleholder/EPS rebalancing is not applied."
];
export const UEFA_REGULATION_SOURCES = [
  "https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Article-3-Entries-for-the-competition-Online",
  "https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27/Article-3-Entries-for-the-competition-Online",
  "https://documents.uefa.com/r/Regulations-of-the-UEFA-Conference-League-2026/27/Article-3-Entries-for-the-competition-Online"
];

export const UEFA_ACCESS_LIST_2027_28: UefaAssociationAccess[] = [
  { associationId: "england", rank: 1, uclLeaguePhase: 4, uclQualifying: 0, uelLeaguePhase: 2, uelQualifying: 0, ueclPlayOffs: 1, ueclQualifying: 0 },
  { associationId: "italy", rank: 2, uclLeaguePhase: 4, uclQualifying: 0, uelLeaguePhase: 2, uelQualifying: 0, ueclPlayOffs: 1, ueclQualifying: 0 },
  { associationId: "spain", rank: 3, uclLeaguePhase: 4, uclQualifying: 0, uelLeaguePhase: 2, uelQualifying: 0, ueclPlayOffs: 1, ueclQualifying: 0 },
  { associationId: "germany", rank: 4, uclLeaguePhase: 4, uclQualifying: 0, uelLeaguePhase: 2, uelQualifying: 0, ueclPlayOffs: 1, ueclQualifying: 0 },
  { associationId: "france", rank: 5, uclLeaguePhase: 3, uclQualifying: 1, uelLeaguePhase: 2, uelQualifying: 0, ueclPlayOffs: 1, ueclQualifying: 0, uclQualifyingRound: "Q3" },
  { associationId: "portugal", rank: 6, uclLeaguePhase: 2, uclQualifying: 1, uelLeaguePhase: 1, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 1, uclQualifyingRound: "Q3", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "netherlands", rank: 7, uclLeaguePhase: 1, uclQualifying: 1, uelLeaguePhase: 1, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 1, uclQualifyingRound: "Q3", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "belgium", rank: 8, uclLeaguePhase: 1, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 2, ueclPlayOffs: 0, ueclQualifying: 1, uclQualifyingRound: "Q3", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "turkiye", rank: 9, uclLeaguePhase: 1, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 2, ueclPlayOffs: 0, ueclQualifying: 1, uclQualifyingRound: "Q3", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "czechia", rank: 10, uclLeaguePhase: 1, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 2, ueclPlayOffs: 0, ueclQualifying: 1, uclQualifyingRound: "Q3", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "greece", rank: 11, uclLeaguePhase: 0, uclQualifying: 2, uelLeaguePhase: 0, uelQualifying: 2, ueclPlayOffs: 0, ueclQualifying: 1, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "poland", rank: 12, uclLeaguePhase: 0, uclQualifying: 2, uelLeaguePhase: 0, uelQualifying: 2, ueclPlayOffs: 0, ueclQualifying: 1, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "denmark", rank: 13, uclLeaguePhase: 0, uclQualifying: 2, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "norway", rank: 14, uclLeaguePhase: 0, uclQualifying: 2, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "cyprus", rank: 15, uclLeaguePhase: 0, uclQualifying: 2, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "switzerland", rank: 16, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "austria", rank: 17, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "scotland", rank: 18, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "sweden", rank: 19, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "croatia", rank: 20, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "israel", rank: 21, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "hungary", rank: 22, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "ukraine", rank: 23, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "serbia", rank: 24, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "romania", rank: 25, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "slovenia", rank: 26, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "azerbaijan", rank: 27, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q2", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "russia", rank: 28, uclLeaguePhase: 0, uclQualifying: 0, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 0 },
  { associationId: "slovakia", rank: 29, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q1", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "bulgaria", rank: 30, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q1", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "republic-of-ireland", rank: 31, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q1", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "iceland", rank: 32, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q1", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "armenia", rank: 33, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 1, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q1", uelQualifyingRound: "Q2", ueclQualifyingRound: "Q2" },
  { associationId: "moldova", rank: 34, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "finland", rank: 35, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "kosovo", rank: 36, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "kazakhstan", rank: 37, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "bosnia-herzegovina", rank: 38, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "latvia", rank: 39, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "faroe-islands", rank: 40, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "malta", rank: 41, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "liechtenstein", rank: 42, uclLeaguePhase: 0, uclQualifying: 0, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 1, ueclQualifyingRound: "Q1" },
  { associationId: "estonia", rank: 43, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "albania", rank: 44, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "north-macedonia", rank: 45, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "lithuania", rank: 46, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "northern-ireland", rank: 47, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "gibraltar", rank: 48, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "andorra", rank: 49, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "belarus", rank: 50, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 3, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q2" },
  { associationId: "luxembourg", rank: 51, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q1" },
  { associationId: "montenegro", rank: 52, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q1" },
  { associationId: "georgia", rank: 53, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q1" },
  { associationId: "wales", rank: 54, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q1" },
  { associationId: "san-marino", rank: 55, uclLeaguePhase: 0, uclQualifying: 1, uelLeaguePhase: 0, uelQualifying: 0, ueclPlayOffs: 0, ueclQualifying: 2, uclQualifyingRound: "Q1", ueclQualifyingRound: "Q1" }
];

export function getUefaAssociationAccess(associationId: string): UefaAssociationAccess | undefined {
  return UEFA_ACCESS_LIST_2027_28.find((row) => row.associationId === associationId);
}

function leagueRoute(
  competition: UefaCompetitionCode,
  leaguePosition: number,
  entryStage: UefaEntryStage,
  entryRound: "Q1" | "Q2" | "Q3" | undefined,
  path: UefaPath
): UefaDomesticRoute {
  return { competition, sourceSelector: "league-position", leaguePosition, entryStage, entryRound, path };
}
function cupRoute(
  competition: UefaCompetitionCode,
  entryStage: UefaEntryStage,
  entryRound: "Q1" | "Q2" | "Q3" | undefined,
  path: UefaPath = "main"
): UefaDomesticRoute {
  return { competition, sourceSelector: "cup-winner", entryStage, entryRound, path };
}
const LP = (competition: UefaCompetitionCode, position: number, stage: UefaEntryStage, round?: "Q1" | "Q2" | "Q3", path: UefaPath = "main") =>
  leagueRoute(competition, position, stage, round, path);
const CW = (competition: UefaCompetitionCode, stage: UefaEntryStage, round?: "Q1" | "Q2" | "Q3") =>
  cupRoute(competition, stage, round);

const routesByRank = new Map<number, UefaDomesticRoute[]>();
for (let rank = 1; rank <= 4; rank++) routesByRank.set(rank, [
  LP("ucl", 1, "league-phase", undefined, "champions"),
  LP("ucl", 2, "league-phase", undefined, "league"),
  LP("ucl", 3, "league-phase", undefined, "league"),
  LP("ucl", 4, "league-phase", undefined, "league"),
  CW("uel", "league-phase"),
  LP("uel", 5, "league-phase"),
  LP("uecl", 6, "play-offs")
]);
routesByRank.set(1, [
  LP("ucl", 1, "league-phase", undefined, "champions"),
  LP("ucl", 2, "league-phase", undefined, "league"),
  LP("ucl", 3, "league-phase", undefined, "league"),
  LP("ucl", 4, "league-phase", undefined, "league"),
  CW("uel", "league-phase"),
  LP("uel", 5, "league-phase"),
  CW("uecl", "play-offs")
]);
routesByRank.set(5, [
  LP("ucl", 1, "league-phase", undefined, "champions"),
  LP("ucl", 2, "league-phase", undefined, "league"),
  LP("ucl", 3, "league-phase", undefined, "league"),
  LP("ucl", 4, "qualifying", "Q3", "league"),
  CW("uel", "league-phase"),
  LP("uel", 5, "league-phase"),
  LP("uecl", 6, "play-offs")
]);
routesByRank.set(6, [
  LP("ucl", 1, "league-phase", undefined, "champions"),
  LP("ucl", 2, "league-phase", undefined, "league"),
  LP("ucl", 3, "qualifying", "Q3", "league"),
  CW("uel", "league-phase"),
  LP("uel", 4, "qualifying", "Q2"),
  LP("uecl", 5, "qualifying", "Q2")
]);
routesByRank.set(7, [
  LP("ucl", 1, "league-phase", undefined, "champions"),
  LP("ucl", 2, "qualifying", "Q3", "league"),
  CW("uel", "league-phase"),
  LP("uel", 3, "qualifying", "Q2"),
  LP("uecl", 4, "qualifying", "Q2")
]);
for (const rank of [8, 9]) routesByRank.set(rank, [
  LP("ucl", 1, "league-phase", undefined, "champions"),
  LP("ucl", 2, "qualifying", "Q3", "league"),
  CW("uel", "play-offs"),
  LP("uel", 3, "qualifying", "Q2"),
  LP("uecl", 4, "qualifying", "Q2")
]);
routesByRank.set(10, [
  LP("ucl", 1, "league-phase", undefined, "champions"),
  LP("ucl", 2, "qualifying", "Q2", "league"),
  CW("uel", "play-offs"),
  LP("uel", 3, "qualifying", "Q2"),
  LP("uecl", 4, "qualifying", "Q2")
]);
for (const rank of [11, 12]) routesByRank.set(rank, [
  LP("ucl", 1, "play-offs", undefined, "champions"),
  LP("ucl", 2, "qualifying", "Q2", "league"),
  CW("uel", "play-offs"),
  LP("uel", 3, "qualifying", "Q2"),
  LP("uecl", 4, "qualifying", "Q2")
]);
for (const rank of [13, 14]) routesByRank.set(rank, [
  LP("ucl", 1, "play-offs", undefined, "champions"),
  LP("ucl", 2, "qualifying", "Q2", "league"),
  CW("uel", "qualifying", "Q3"),
  LP("uecl", 3, "qualifying", "Q2"),
  LP("uecl", 4, "qualifying", "Q2")
]);
routesByRank.set(15, [
  LP("ucl", 1, "qualifying", "Q2", "champions"),
  LP("ucl", 2, "qualifying", "Q2", "league"),
  CW("uel", "qualifying", "Q3"),
  LP("uecl", 3, "qualifying", "Q2"),
  LP("uecl", 4, "qualifying", "Q2")
]);
for (let rank = 16; rank <= 22; rank++) routesByRank.set(rank, [
  LP("ucl", 1, "qualifying", "Q2", "champions"),
  CW("uel", "qualifying", "Q1"),
  LP("uecl", 2, "qualifying", "Q2"),
  LP("uecl", 3, "qualifying", "Q2")
]);
for (let rank = 23; rank <= 29; rank++) routesByRank.set(rank, [
  LP("ucl", 1, "qualifying", "Q1", "champions"),
  CW("uel", "qualifying", "Q1"),
  LP("uecl", 2, "qualifying", "Q2"),
  LP("uecl", 3, "qualifying", "Q2")
]);
for (let rank = 30; rank <= 33; rank++) routesByRank.set(rank, [
  LP("ucl", 1, "qualifying", "Q1", "champions"),
  CW("uel", "qualifying", "Q1"),
  LP("uecl", 2, "qualifying", "Q2"),
  LP("uecl", 3, "qualifying", "Q1")
]);
for (let rank = 34; rank <= 38; rank++) routesByRank.set(rank, [
  LP("ucl", 1, "qualifying", "Q1", "champions"),
  CW("uecl", "qualifying", "Q2"),
  LP("uecl", 2, "qualifying", "Q1"),
  LP("uecl", 3, "qualifying", "Q1")
]);
for (let rank = 39; rank <= 50; rank++) routesByRank.set(rank, [
  LP("ucl", 1, "qualifying", "Q1", "champions"),
  CW("uecl", "qualifying", "Q1"),
  LP("uecl", 2, "qualifying", "Q1"),
  LP("uecl", 3, "qualifying", "Q1")
]);
routesByRank.set(42, [CW("uecl", "qualifying", "Q1")]);
for (let rank = 51; rank <= 55; rank++) routesByRank.set(rank, [
  LP("ucl", 1, "qualifying", "Q1", "champions"),
  CW("uecl", "qualifying", "Q1"),
  LP("uecl", 2, "qualifying", "Q1")
]);

export function getUefaAssociationRoutes(associationId: string): UefaDomesticRoute[] {
  const access = getUefaAssociationAccess(associationId);
  if (!access || access.rank === 28) return [];
  return [...(routesByRank.get(access.rank) ?? [])];
}
