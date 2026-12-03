import topFlightCatalog from "../../data/catalog/top-flight-rosters-2026.json";
import lowerDivisionCatalog from "../../data/catalog/lower-division-rosters-2026.json";
import liechtensteinCupCatalog from "../../data/catalog/liechtenstein-cup-2026-27.json";
import type { ClubDataEntry, CompetitionDataEntry, CupRulesDefinition, LeagueDataEntry, WorldDataPack } from "../domain/types";
import { getDomesticLeagueFormat } from "../data/domesticLeagueFormats";

type CatalogClub = { id: string; name: string };
type CatalogDivision = {
  associationId: string;
  name?: string;
  competition?: string;
  tier: number;
  season: string;
  calendarType?: "calendar-year" | "split-season";
  status: string;
  expectedTeams: number;
  actualTeams: number;
  sourceUrl: string;
  verificationSourceUrl?: string;
  clubs: CatalogClub[];
};
type CatalogSource = { title: string; url: string; accessed: string };
type CatalogFile = { generatedAt: string; sources: CatalogSource[]; entries: CatalogDivision[] };
type LiechtensteinCup = {
  associationId: string;
  season: string;
  name: string;
  entrantCount: number;
  sourceVerification: string;
  sourceUrl: string;
  winnerQualification: { competition: "uecl" | "ucl" | "uel"; stage: string; season: string; sourceUrl: string };
  stages: Array<{
    stage: string;
    dates?: string[];
    byeTeams?: string[];
    entrants?: string[];
    directEntrants?: string[];
    currentPairings?: string[][];
  }>;
  entrants: string[];
};

const top = topFlightCatalog as CatalogFile;
const lower = lowerDivisionCatalog as CatalogFile;
const liechtensteinCup = liechtensteinCupCatalog as LiechtensteinCup;
const topEntries = top.entries;
const lowerEntries = lower.entries;
const topByAssociation = new Map(topEntries.map((entry) => [entry.associationId, entry]));

export const CATALOG_ASSOCIATION_IDS = topEntries.map((entry) => entry.associationId).sort();
export const CATALOG_CUP_ONLY_ASSOCIATION_IDS = ["liechtenstein"];

export interface CatalogBuildOptions {
  associationIds: string[];
  includeLowerDivisions: boolean;
  legs: 1 | 2 | 3;
}

export interface CatalogBuildSummary {
  associationCount: number;
  topFlightCount: number;
  lowerDivisionCount: number;
  clubCount: number;
  topFlightClubCount: number;
  lowerDivisionClubCount: number;
  calendarYearLeagues: number;
  splitSeasonLeagues: number;
  provisionalLeagues: number;
  profiledLeagues: number;
  unprofiledLeagues: number;
  profiledAssociations: string[];
  cupEntrantCount: number;
  cupOnlyClubCount: number;
}

function slug(value: string): string {
  return value.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function divisionName(entry: CatalogDivision): string {
  return entry.competition ?? entry.name ?? "Unnamed division";
}

function normalizeUefaCompetition(value: string): "uecl" | "uel" | "ucl" {
  const normalized = value.toLocaleLowerCase();
  if (normalized.includes("conference") || normalized.includes("uecl")) return "uecl";
  if (normalized.includes("europa") || normalized.includes("uel")) return "uel";
  if (normalized.includes("champions") || normalized.includes("ucl")) return "ucl";
  throw new Error("Unsupported UEFA cup-winner qualification competition: " + value);
}

function datesFor(calendarType: "calendar-year" | "split-season"): { start: string; end: string } {
  return calendarType === "calendar-year"
    ? { start: "2026-03-01", end: "2026-11-30" }
    : { start: "2026-08-01", end: "2027-05-31" };
}

function seasonFor(calendarType: "calendar-year" | "split-season"): string {
  return calendarType === "calendar-year" ? "2026" : "2026/27";
}

function selectedDivisions(options: CatalogBuildOptions): Array<{ entry: CatalogDivision; isLower: boolean }> {
  const selected = new Set(options.associationIds);
  const divisions = topEntries.filter((entry) => selected.has(entry.associationId))
    .map((entry) => ({ entry, isLower: false }));
  if (options.includeLowerDivisions) {
    divisions.push(...lowerEntries.filter((entry) => selected.has(entry.associationId))
      .map((entry) => ({ entry, isLower: true })));
  }
  return divisions;
}

function calendarFor(entry: CatalogDivision, isLower: boolean): "calendar-year" | "split-season" {
  if (entry.calendarType) return entry.calendarType;
  if (isLower) return topByAssociation.get(entry.associationId)?.calendarType ?? "split-season";
  return "split-season";
}

export function summarizeCatalogSelection(options: CatalogBuildOptions): CatalogBuildSummary {
  const divisions = selectedDivisions(options);
  const topSelected = divisions.filter((division) => !division.isLower);
  const lowerSelected = divisions.filter((division) => division.isLower);
  return {
    associationCount: new Set([...divisions.map(({ entry }) => entry.associationId), ...(options.associationIds.includes("liechtenstein") ? ["liechtenstein"] : [])]).size,
    topFlightCount: topSelected.length,
    lowerDivisionCount: lowerSelected.length,
    clubCount: divisions.reduce((sum, { entry }) => sum + entry.clubs.length, 0) + (options.associationIds.includes("liechtenstein")
      ? liechtensteinCup.entrants.filter((name) => !(name === "FC Vaduz 1" && divisions.some(({ entry }) => entry.clubs.some((club) => club.id === "switzerland-fc-vaduz")))).length
      : 0),
    topFlightClubCount: topSelected.reduce((sum, { entry }) => sum + entry.clubs.length, 0),
    lowerDivisionClubCount: lowerSelected.reduce((sum, { entry }) => sum + entry.clubs.length, 0),
    calendarYearLeagues: divisions.filter(({ entry, isLower }) => calendarFor(entry, isLower) === "calendar-year").length,
    splitSeasonLeagues: divisions.filter(({ entry, isLower }) => calendarFor(entry, isLower) === "split-season").length,
    provisionalLeagues: divisions.length,
    profiledLeagues: divisions.filter(({ entry }) => Boolean(getDomesticLeagueFormat(entry.associationId, entry.clubs.length))).length,
    unprofiledLeagues: divisions.filter(({ entry }) => !getDomesticLeagueFormat(entry.associationId, entry.clubs.length)).length,
    profiledAssociations: [...new Set(divisions.filter(({ entry }) => getDomesticLeagueFormat(entry.associationId, entry.clubs.length)).map(({ entry }) => entry.associationId))],
    cupEntrantCount: options.associationIds.includes("liechtenstein") ? liechtensteinCup.entrants.length : 0,
    cupOnlyClubCount: options.associationIds.includes("liechtenstein")
      ? liechtensteinCup.entrants.filter((name) => !divisions.some(({ entry }) => entry.clubs.some((club) =>
        club.id === "switzerland-fc-vaduz" && name === "FC Vaduz 1"))).length
      : 0
  };
}

export function createCatalogDataPack(options: CatalogBuildOptions): WorldDataPack {
  if (![1, 2, 3].includes(options.legs)) throw new Error("Choose one, two or three meetings per opponent.");
  const divisions = selectedDivisions(options);
  const includeLiechtensteinCup = options.associationIds.includes("liechtenstein");
  if (!divisions.length && !includeLiechtensteinCup) throw new Error("Select at least one association with a catalogued league or cup.");
  const clubs: ClubDataEntry[] = [];
  const leagues: LeagueDataEntry[] = [];
  const domesticCompetitions: CompetitionDataEntry[] = [];
  const sourceByUrl = new Map<string, CatalogSource>();

  for (const source of [...top.sources, ...lower.sources]) sourceByUrl.set(source.url, source);
  for (const { entry } of divisions) {
    sourceByUrl.set(entry.sourceUrl, {
      title: `Roster source — ${divisionName(entry)}`,
      url: entry.sourceUrl,
      accessed: top.generatedAt
    });
    if (getDomesticLeagueFormat(entry.associationId, entry.clubs.length)) {
      const profile = getDomesticLeagueFormat(entry.associationId, entry.clubs.length)!;
      sourceByUrl.set(profile.formatSource, { title: `Competition format — ${divisionName(entry)}`, url: profile.formatSource, accessed: top.generatedAt });
    }
    if (entry.verificationSourceUrl) sourceByUrl.set(entry.verificationSourceUrl, {
      title: `Independent roster cross-check — ${divisionName(entry)}`,
      url: entry.verificationSourceUrl,
      accessed: top.generatedAt
    });
  }

  if (includeLiechtensteinCup) {
    sourceByUrl.set(liechtensteinCup.sourceUrl, {
      title: "Liechtenstein Cup 2026/27 — official entrant list and schedule",
      url: liechtensteinCup.sourceUrl,
      accessed: top.generatedAt
    });
    sourceByUrl.set(liechtensteinCup.winnerQualification.sourceUrl, {
      title: "Liechtenstein Cup winner UEFA qualification route",
      url: liechtensteinCup.winnerQualification.sourceUrl,
      accessed: top.generatedAt
    });

    const selectedVaduz = divisions.some(({ entry }) =>
      entry.clubs.some((club) => club.id === "switzerland-fc-vaduz")
    );
    const entrantIdByName = new Map<string, string>();
    for (const name of liechtensteinCup.entrants) {
      const id = name === "FC Vaduz 1" ? "switzerland-fc-vaduz" : "liechtenstein-" + slug(name);
      entrantIdByName.set(name, id);
      const existing = clubs.find((club) => club.id === id);
      if (existing) {
        if (name === "FC Vaduz 1") existing.nation = "liechtenstein";
        continue;
      }
      clubs.push({
        id,
        name: name === "FC Vaduz 1" ? "FC Vaduz" : name,
        nation: "liechtenstein",
        leagueId: "",
        cupOnly: true
      });
    }

    const firstRound = liechtensteinCup.stages[0];
    const byeTeams = new Set(firstRound.byeTeams ?? []);
    const quarterFinalDirectEntrants = new Set(
      liechtensteinCup.stages.find((stage) => stage.directEntrants)?.directEntrants ?? []
    );
    const entryRoundByClub: Record<string, number> = {};
    for (const name of liechtensteinCup.entrants) {
      const roundIndex = quarterFinalDirectEntrants.has(name) ? 2 : byeTeams.has(name) ? 1 : 0;
      entryRoundByClub[entrantIdByName.get(name)!] = roundIndex;
    }
    const cupRules: CupRulesDefinition = {
      rounds: liechtensteinCup.stages.map((stage) => ({
        name: stage.stage,
        dates: stage.dates?.length ? stage.dates : undefined,
        twoLegged: false
      })),
      entryRoundByClub,
      source: liechtensteinCup.sourceUrl,
      winnerQualification: {
        competition: normalizeUefaCompetition(liechtensteinCup.winnerQualification.competition),
        stage: liechtensteinCup.winnerQualification.stage,
        season: liechtensteinCup.winnerQualification.season,
        source: liechtensteinCup.winnerQualification.sourceUrl
      }
    };
    domesticCompetitions.push({
      id: "liechtenstein-cup-2026-27",
      name: liechtensteinCup.name,
      shortName: "LFV Cup",
      kind: "cup",
      associationId: "liechtenstein",
      season: liechtensteinCup.season,
      calendarType: "split-season",
      format: "18 entrants · single-match knockout · staggered entry rounds",
      entrantClubIds: liechtensteinCup.entrants.map((name) => entrantIdByName.get(name)!),
      source: liechtensteinCup.sourceUrl,
      verification: "verified",
      cupRules
    });
  }

  const englandTop = divisions.find(({ entry }) => entry.associationId === "england" && entry.tier === 1)?.entry;
  const englandEflDivisions = divisions.filter(({ entry }) =>
    entry.associationId === "england" && entry.tier >= 2 && entry.tier <= 4
  ).map(({ entry }) => entry);
  if (englandTop?.clubs.length === 20 && englandEflDivisions.length === 3 &&
    englandEflDivisions.every((division) => division.clubs.length === 24)) {
    const englishClubs = [...englandTop.clubs, ...englandEflDivisions.flatMap((division) => division.clubs)];
    const englishClubIdByName = new Map(englishClubs.map((club) => [club.name, club.id]));
    const preliminaryPairings: Array<[string, string]> = [
      ["Tranmere Rovers", "Rochdale"],
      ["York City", "Crawley Town"]
    ];
    const europeanPremierLeagueClubs = [
      "Arsenal", "Manchester City", "Manchester United", "Aston Villa", "Liverpool",
      "AFC Bournemouth", "Sunderland", "Crystal Palace", "Brighton & Hove Albion"
    ];
    const nonEuropeanPremierLeagueClubs = englandTop.clubs
      .map((club) => club.name)
      .filter((name) => !europeanPremierLeagueClubs.includes(name));
    const allRequiredCupClubs = [
      ...preliminaryPairings.flat(),
      ...europeanPremierLeagueClubs,
      ...nonEuropeanPremierLeagueClubs,
      ...englandEflDivisions.flatMap((division) => division.clubs.map((club) => club.name))
    ];
    const missingCupClubs = [...new Set(allRequiredCupClubs)].filter((name) => !englishClubIdByName.has(name));
    if (missingCupClubs.length) throw new Error("Carabao Cup catalogue is missing EFL entrants: " + missingCupClubs.join(", "));
    const entrantClubIds = englishClubs.map((club) => club.id);
    if (entrantClubIds.length !== 92 || new Set(entrantClubIds).size !== 92) {
      throw new Error("The 2026/27 Carabao Cup needs 92 unique Premier League and EFL club entrants.");
    }
    const entryRoundByClub: Record<string, number> = {};
    for (const club of englishClubs) {
      entryRoundByClub[club.id] = europeanPremierLeagueClubs.includes(club.name) ? 3
        : englandTop.clubs.some((item) => item.id === club.id) ? 2 : 1;
    }
    for (const [home, away] of preliminaryPairings) entryRoundByClub[englishClubIdByName.get(home)!] = 0, entryRoundByClub[englishClubIdByName.get(away)!] = 0;
    const eflSource = "https://www.efl.com/news/2026/august/06/carabao-cup-2026-27---key-information-/";
    const preliminarySource = "https://www.efl.com/news/2026/july/29/carabao-cup-preliminary-round--all-you-need-to-know/";
    const drawSource = "https://www.efl.com/news/2026/june/23/carabao-cup-round-one-draw-details-confirmed/";
    const qualificationSource = "https://www.premierleague.com/en/news/4580801";
    for (const [url, title] of [
      [eflSource, "EFL Carabao Cup 2026/27 schedule and format"],
      [preliminarySource, "EFL Carabao Cup 2026/27 official preliminary round"],
      [drawSource, "EFL Carabao Cup 2026/27 round-one draw and entry structure"],
      [qualificationSource, "Premier League confirmation of EFL Cup winner Conference League route"]
    ] as Array<[string, string]>) sourceByUrl.set(url, { title, url, accessed: top.generatedAt });

    const cupRules: CupRulesDefinition = {
      rounds: [
        { name: "Preliminary Round", dates: ["2026-08-01", "2026-08-03"] },
        { name: "Round One", dates: ["2026-08-07", "2026-08-08", "2026-08-09", "2026-08-10"] },
        { name: "Round Two", dates: ["2026-08-25", "2026-08-26", "2026-08-27"] },
        { name: "Round Three", dates: ["2026-09-08", "2026-09-09", "2026-09-15", "2026-09-16"] },
        { name: "Round Four", dates: ["2026-10-27", "2026-10-28"] },
        { name: "Round Five", dates: ["2026-12-15", "2026-12-16"] },
        { name: "Semi-Finals", dates: ["2027-01-12", "2027-01-13"], secondLegDates: ["2027-02-02", "2027-02-03"], twoLegged: true },
        { name: "Final", dates: ["2027-03-21"] }
      ],
      entryRoundByClub,
      fixedPairingsByRound: {
        0: preliminaryPairings.map(([home, away]) => [
          englishClubIdByName.get(home)!, englishClubIdByName.get(away)!
        ] as [string, string])
      },
      source: eflSource,
      winnerQualification: {
        competition: "uecl",
        stage: "Play-off round",
        season: "2027/28",
        source: qualificationSource
      }
    };
    domesticCompetitions.push({
      id: "england-carabao-cup-2026-27",
      name: "EFL Carabao Cup",
      shortName: "Carabao Cup",
      kind: "cup",
      associationId: "england",
      season: "2026/27",
      calendarType: "split-season",
      format: "92 clubs · single-match knockout · preliminary round · European entrants join in Round Three · two-leg semi-finals",
      entrantClubIds,
      source: eflSource,
      verification: "verified",
      cupRules
    });
  }

  for (const { entry, isLower } of divisions) {
    const calendarType = calendarFor(entry, isLower);
    const season = seasonFor(calendarType);
    const dates = datesFor(calendarType);
    const formatProfile = getDomesticLeagueFormat(entry.associationId, entry.clubs.length);
    const legs = formatProfile?.regularLegs ?? options.legs;
    const leagueId = `${entry.associationId}-tier-${entry.tier}-${slug(divisionName(entry))}`;
    const clubIds = entry.clubs.map((club) => club.id);

    leagues.push({
      id: leagueId,
      associationId: entry.associationId,
      name: divisionName(entry),
      tier: entry.tier,
      clubIds,
      legs,
      splitAfterRounds: formatProfile ? ((clubIds.length % 2 === 0 ? clubIds.length - 1 : clubIds.length) * legs) : undefined,
      splitGroups: formatProfile?.splitGroupSizes.length,
      splitGroupSizes: formatProfile?.splitGroupSizes,
      splitGroupNames: formatProfile?.splitGroupNames,
      splitGroupLegs: formatProfile?.splitGroupLegs,
      splitPointsPolicy: formatProfile?.splitPointsPolicy,
      splitGroupPointsPolicies: formatProfile?.splitGroupPointsPolicies,
      splitGoalDifferencePolicy: formatProfile?.splitGoalDifferencePolicy,
      splitGroupHomeTargets: formatProfile?.splitGroupHomeTargets,
      placementPlayoff: formatProfile?.placementPlayoff,
      formatVerification: formatProfile?.formatVerification,
      formatSource: formatProfile?.formatSource,
      formatNotes: formatProfile?.notes,
      pointsForWin: 3,
      promotionPlaces: 0,
      relegationPlaces: 0,
      playoffPlaces: 0,
      seasonStart: formatProfile?.seasonStart ?? dates.start,
      seasonEnd: formatProfile?.seasonEnd ?? dates.end,
      verification: "provisional",
      source: entry.sourceUrl,
      season,
      calendarType
    });

    for (const club of entry.clubs) {
      clubs.push({
        id: club.id,
        name: club.name,
        nation: entry.associationId,
        leagueId
      });
    }
  }

  const hasSplitSeason = leagues.some((league) => league.calendarType === "split-season") || domesticCompetitions.some((competition) => competition.calendarType === "split-season");
  const assumptions = [
    `${leagues.filter((league) => !league.splitGroups).length} unprofiled divisions use the selected ${options.legs}-meeting round-robin baseline; ${leagues.filter((league) => league.splitGroups).length} top flights use a researched country-specific phase profile where one is available.`,
    "Every generated league roster remains provisional. Where a country-specific format profile exists, its sourced split, per-group points policy and home allocation are applied; only profiles explicitly marked verified are presented as verified format rules. Lower-division formats and national promotion/relegation remain unverified.",
    "Calendar-year divisions use a provisional 1 March 2026 to 30 November 2026 season window; split-season divisions use 1 August 2026 to 31 May 2027.",
    "Lower divisions inherit their association's top-flight calendar and season label where the lower-division catalogue does not specify one.",
    "Promotion and relegation remain unactivated in the initial catalogue draft. The Liechtenstein Cup is included when Liechtenstein is selected, and the English Carabao Cup is included when England and its three EFL tiers are loaded. Other national domestic cups are not yet catalogued.",
    includeLiechtensteinCup ? "Liechtenstein remains cup-only. Its 18 official cup entrants, including reserve sides, are loaded as distinct tournament entrants; sides without selected Swiss league rosters remain cup-only rather than receiving invented league affiliations." : "Liechtenstein remains cup-only; its official cup is included only when the Liechtenstein association is selected.",
    domesticCompetitions.some((competition) => competition.id === "england-carabao-cup-2026-27") ? "The 2026/27 Carabao Cup uses all 20 Premier League and 72 EFL clubs. The two published preliminary pairings are fixed; later draws are seeded generated draws. Regionalisation is approximated by the current general knockout draw and is not yet modelled in geographic North/South sections." : "The 2026/27 Carabao Cup is added only when England's Premier League, Championship, League One and League Two rosters are all selected."
  ];
  const missingDivisions = [
    "Verified country-specific league calendars and formats are still required for every generated division.",
    "Domestic cups outside the researched Liechtenstein Cup and 2026/27 English Carabao Cup, plus national promotion/relegation routes, are not yet included in this generated pack.",
    "Lower-division coverage is limited to the selected 30 catalogued divisions and is not a complete European pyramid.",
    includeLiechtensteinCup ? "The Liechtenstein Cup is playable through its published preliminary rounds; the final remains unscheduled because the federation has not published its date." : "The Liechtenstein Cup can be included by selecting Liechtenstein.",
    "National cup catalogues other than Liechtenstein and England's 2026/27 Carabao Cup are still missing; in particular, the FA Cup is not yet imported."
  ];

  return {
    kind: "footy-universe-data-pack",
    schemaVersion: 1,
    season: hasSplitSeason ? "2026/27" : "2026",
    seed: 20261202,
    sourceManifest: [...sourceByUrl.values()].sort((a, b) => a.title.localeCompare(b.title)),
    clubs,
    leagues,
    domesticCompetitions,
    coverage: { complete: false, missingDivisions },
    assumptions
  };
}
