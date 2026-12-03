import type { SplitGoalDifferencePolicy, SplitPointsPolicy } from "../domain/types";

export interface DomesticLeagueFormatProfile {
  associationId: string;
  expectedTeams: number;
  regularLegs: number;
  splitGroupSizes: number[];
  splitGroupNames: string[];
  splitGroupLegs: number[];
  splitPointsPolicy: SplitPointsPolicy;
  splitGoalDifferencePolicy: SplitGoalDifferencePolicy;
  formatVerification: "verified" | "provisional";
  formatSource: string;
  notes: string[];
  splitGroupHomeTargets?: number[][];
  splitGroupPointsPolicies?: SplitPointsPolicy[];
  seasonStart?: string;
  seasonEnd?: string;
  placementPlayoff?: {
    groupIndex: number;
    semiFinalLegs: 2;
    finalLegs: 2;
    seededSemiFinals: true;
  };
}

const sources = {
  albania: "https://fshf.org/sq/komiteti-ekzekutiv-i-fshf-se-miraton-ndryshimin-e-formatit-te-kampionatit-abissnet-superiore-per-sezonet-2026-2027-2027-2028-dhe-2028-2029/",
  austria: "https://www.bundesliga.at/de/news/artikel/alles-wissenswerte-zur-saison-2026-27",
  bulgaria: "https://bulgarian-football.com/reglament.html",
  czechia: "https://www.chanceliga.cz/text/122-",
  denmark: "https://www.superliga.dk/datoplaner",
  romania: "https://superbet.ro/wiki/ghid-complet-superliga",
  scotland: "https://spfl.co.uk/league/premiership/table",
  switzerland: "https://www.sfl-org.ch/fileadmin/user_upload/www.sfl.ch/Downloads/Reglemente_de/statuten_spielbetrieb/SFL_Reglement_Spielbetrieb_01-07-2024.pdf",
  cyprus: "https://www.cfa.com.cy/images/DownloadsGr/%CE%A0%CF%81%CE%BF%CE%BA%CE%AE%CF%81%CF%85%CE%BE%CE%B7%20Cyprus%20League%20by%20Stoiximan.pdf",
  greece: "https://www.foxbet.gr/338995/protathlima-elladas-stoiximan-super-league-2026-27"
};

export const DOMESTIC_LEAGUE_FORMATS: DomesticLeagueFormatProfile[] = [
  {
    associationId: "cyprus", expectedTeams: 14, regularLegs: 2,
    splitGroupSizes: [6, 8], splitGroupNames: ["Championship group", "Relegation group"],
    splitGroupLegs: [2, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    splitGroupHomeTargets: [[], [4, 4, 4, 4, 3, 3, 3, 3]],
    seasonStart: "2026-08-29", seasonEnd: "2027-05-23",
    formatVerification: "verified", formatSource: sources.cyprus,
    notes: ["26-round double round robin before the split", "Top six play ten further matches; bottom eight play seven", "All teams retain their first-phase points", "In the lower group, original places 7–10 receive four home games and 11–14 receive three"]
  },
  {
    associationId: "greece", expectedTeams: 14, regularLegs: 2,
    splitGroupSizes: [4, 4, 6], splitGroupNames: ["Championship play-offs", "European play-offs", "Relegation play-outs"],
    splitGroupLegs: [2, 2, 2], splitPointsPolicy: "carry",
    splitGroupPointsPolicies: ["carry", "halve-nearest", "carry"],
    splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-22", seasonEnd: "2027-05-23",
    formatVerification: "provisional", formatSource: sources.greece,
    notes: ["26-round double round robin before the split", "Places 1–4 play six further matches; places 5–8 play six; places 9–14 play ten", "The top and bottom groups carry full points; the 5–8 group starts with half the regular-season points rounded up", "Secondary format source; verify the detailed phase tiebreakers and date adjustments against the league's competition regulations"]
  },
  {
    associationId: "albania", expectedTeams: 10, regularLegs: 3,
    splitGroupSizes: [6, 4], splitGroupNames: ["Championship play-off", "Relegation play-out"],
    splitGroupLegs: [2, 3], splitPointsPolicy: "halve-floor", splitGoalDifferencePolicy: "carry",
    formatVerification: "verified", formatSource: sources.albania,
    notes: ["27-round triple round robin before the split", "Points are halved at the split", "Top six play ten further matches; bottom four play nine"]
  },
  {
    associationId: "austria", expectedTeams: 12, regularLegs: 2,
    splitGroupSizes: [6, 6], splitGroupNames: ["Championship group", "Qualification group"],
    splitGroupLegs: [2, 2], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "verified", formatSource: sources.austria,
    notes: ["22-round home-and-away regular phase", "Six-team groups play a further ten matches each", "Points are no longer halved from 2026/27", "European play-off route is not yet simulated"]
  },
  {
    associationId: "bulgaria", expectedTeams: 14, regularLegs: 2,
    splitGroupSizes: [4, 4, 6], splitGroupNames: ["Championship group", "European play-off group", "Relegation group"],
    splitGroupLegs: [2, 2, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "provisional", formatSource: sources.bulgaria,
    splitGroupHomeTargets: [[], [], [3, 3, 3, 2, 2, 2]],
    notes: ["26-round double round robin before the split", "Top four and next four play six more matches each", "Bottom six play five more matches", "For the lower group, original places 9–11 receive three home games and 12–14 receive two; secondary format source pending federation regulation cross-check"]
  },
  {
    associationId: "czechia", expectedTeams: 16, regularLegs: 2,
    splitGroupSizes: [6, 4, 6], splitGroupNames: ["Championship group", "Placement play-off", "Relegation group"],
    splitGroupLegs: [1, 0, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "verified", formatSource: sources.czechia,
    placementPlayoff: { groupIndex: 1, semiFinalLegs: 2, finalLegs: 2, seededSemiFinals: true },
    notes: ["30-round double round robin before the split", "Top six and bottom six play five additional single round-robin matches", "Places 7–10 contest two-leg semi-finals (7th v 10th and 8th v 9th) and a two-leg final"]
  },
  {
    associationId: "denmark", expectedTeams: 12, regularLegs: 2,
    splitGroupSizes: [6, 6], splitGroupNames: ["Championship group", "Relegation group"],
    splitGroupLegs: [2, 2], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "provisional", formatSource: sources.denmark,
    notes: ["22-round home-and-away regular phase", "The two six-team groups play ten more matches each", "Full points and goal difference are carried; source verification remains provisional pending full competition regulations"]
  },
  {
    associationId: "romania", expectedTeams: 16, regularLegs: 2,
    splitGroupSizes: [6, 10], splitGroupNames: ["Championship play-off", "Relegation play-out"],
    splitGroupLegs: [2, 1], splitPointsPolicy: "halve-nearest", splitGoalDifferencePolicy: "reset",
    formatVerification: "provisional", formatSource: sources.romania,
    notes: ["30-round double round robin before the split", "Top six play a further ten matches; bottom ten play nine", "Published format guidance says points are halved and rounded; goal difference resets", "Secondary format source; verify against LPF competition regulations"]
  },
  {
    associationId: "scotland", expectedTeams: 12, regularLegs: 3,
    splitGroupSizes: [6, 6], splitGroupNames: ["Championship group", "Relegation group"],
    splitGroupLegs: [1, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "verified", formatSource: "https://spfl.co.uk/admin/filemanager/images/shares/September%202025/MASTER%20-%20Rules%20and%20Regulations%20%28CLEAN%20-%2016%20September%202025%29.pdf",
    notes: ["33-match triple round robin before the split", "Top six and bottom six play each group opponent once more", "38 matches per club; full points carried", "11th enters the Premiership play-off and 12th is relegated"]
  },
  {
    associationId: "switzerland", expectedTeams: 12, regularLegs: 3,
    splitGroupSizes: [6, 6], splitGroupNames: ["Championship group", "Relegation group"],
    splitGroupLegs: [1, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "verified", formatSource: sources.switzerland,
    notes: ["33-match first phase: two full round-robin cycles plus a third meeting against every opponent", "Six-team groups play five more matches each", "38 matches per club; no point halving"]
  }
];

export function getDomesticLeagueFormat(associationId: string, teamCount: number): DomesticLeagueFormatProfile | undefined {
  return DOMESTIC_LEAGUE_FORMATS.find((profile) => profile.associationId === associationId && profile.expectedTeams === teamCount);
}
