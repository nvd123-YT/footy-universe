import topFlightCatalog from "../../data/catalog/top-flight-rosters-2026.json";
import lowerDivisionCatalog from "../../data/catalog/lower-division-rosters-2026.json";
import type { ClubDataEntry, LeagueDataEntry, WorldDataPack } from "../domain/types";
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

const top = topFlightCatalog as CatalogFile;
const lower = lowerDivisionCatalog as CatalogFile;
const topEntries = top.entries;
const lowerEntries = lower.entries;
const topByAssociation = new Map(topEntries.map((entry) => [entry.associationId, entry]));

export const CATALOG_ASSOCIATION_IDS = topEntries.map((entry) => entry.associationId).sort();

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
}

function slug(value: string): string {
  return value.toLocaleLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function divisionName(entry: CatalogDivision): string {
  return entry.competition ?? entry.name ?? "Unnamed division";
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
    associationCount: new Set(divisions.map(({ entry }) => entry.associationId)).size,
    topFlightCount: topSelected.length,
    lowerDivisionCount: lowerSelected.length,
    clubCount: divisions.reduce((sum, { entry }) => sum + entry.clubs.length, 0),
    topFlightClubCount: topSelected.reduce((sum, { entry }) => sum + entry.clubs.length, 0),
    lowerDivisionClubCount: lowerSelected.reduce((sum, { entry }) => sum + entry.clubs.length, 0),
    calendarYearLeagues: divisions.filter(({ entry, isLower }) => calendarFor(entry, isLower) === "calendar-year").length,
    splitSeasonLeagues: divisions.filter(({ entry, isLower }) => calendarFor(entry, isLower) === "split-season").length,
    provisionalLeagues: divisions.length,
    profiledLeagues: divisions.filter(({ entry }) => Boolean(getDomesticLeagueFormat(entry.associationId, entry.clubs.length))).length,
    unprofiledLeagues: divisions.filter(({ entry }) => !getDomesticLeagueFormat(entry.associationId, entry.clubs.length)).length,
    profiledAssociations: [...new Set(divisions.filter(({ entry }) => getDomesticLeagueFormat(entry.associationId, entry.clubs.length)).map(({ entry }) => entry.associationId))]
  };
}

export function createCatalogDataPack(options: CatalogBuildOptions): WorldDataPack {
  if (![1, 2, 3].includes(options.legs)) throw new Error("Choose one, two or three meetings per opponent.");
  const divisions = selectedDivisions(options);
  if (!divisions.length) throw new Error("Select at least one association with a catalogued league.");
  const clubs: ClubDataEntry[] = [];
  const leagues: LeagueDataEntry[] = [];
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
      seasonStart: dates.start,
      seasonEnd: dates.end,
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

  const hasSplitSeason = leagues.some((league) => league.calendarType === "split-season");
  const assumptions = [
    `${leagues.filter((league) => !league.splitGroups).length} unprofiled divisions use the selected ${options.legs}-meeting round-robin baseline; ${leagues.filter((league) => league.splitGroups).length} top flights use a researched country-specific phase profile where one is available.`,
    "Every generated league roster remains provisional. Where a country-specific format profile exists, its sourced split and points policy is applied, but lower-division formats and national promotion/relegation remain unverified.",
    "Calendar-year divisions use a provisional 1 March 2026 to 30 November 2026 season window; split-season divisions use 1 August 2026 to 31 May 2027.",
    "Lower divisions inherit their association's top-flight calendar and season label where the lower-division catalogue does not specify one.",
    "Promotion, relegation, domestic cups, mid-season splits and country-specific play-offs are not activated by this first-pass builder.",
    "Liechtenstein remains cup-only. Its 18-entry cup is retained in the Club database catalogue but is not imported as a playable cup until reserve-team entrants can be mapped without inventing league affiliations."
  ];
  const missingDivisions = [
    "Verified country-specific league calendars and formats are still required for every generated division.",
    "Domestic cups and promotion/relegation routes are not yet included in this generated pack.",
    "Lower-division coverage is limited to the selected 30 catalogued divisions and is not a complete European pyramid.",
    "Liechtenstein Cup is catalogued separately and is not yet part of the playable world."
  ];

  return {
    kind: "footy-universe-data-pack",
    schemaVersion: 1,
    season: hasSplitSeason ? "2026/27" : "2026",
    seed: 20261202,
    sourceManifest: [...sourceByUrl.values()].sort((a, b) => a.title.localeCompare(b.title)),
    clubs,
    leagues,
    coverage: { complete: false, missingDivisions },
    assumptions
  };
}
