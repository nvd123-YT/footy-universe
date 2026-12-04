import topFlightCatalog from "../../data/catalog/top-flight-rosters-2026.json";
import lowerDivisionCatalog from "../../data/catalog/lower-division-rosters-2026.json";
import liechtensteinCupCatalog from "../../data/catalog/liechtenstein-cup-2026-27.json";
import type { ClubDataEntry, CompetitionDataEntry, CupRulesDefinition, LeagueDataEntry, WorldDataPack } from "../domain/types";
import { getDomesticLeagueFormat } from "../data/domesticLeagueFormats";
import { ASSOCIATIONS } from "../data/associations";
import { NATIONAL_CUP_BY_ASSOCIATION, nationalCupDataGaps, assertEveryAssociationHasACup } from "../data/nationalCupResearch";
import { getUefaAssociationRoutes, UEFA_REGULATION_SOURCES } from "../data/uefaAccessList2027_28";
import { clubRatingFromElo, getClubEloRecord } from "../data/clubEloRatings";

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
type CatalogFile = {
  generatedAt: string;
  sources: CatalogSource[];
  entries: CatalogDivision[];
  coverage?: {
    leagueSystemAssociations?: number;
    singleTierAssociations?: string[];
    cupOnlyAssociations?: string[];
    associationsWithAtLeastOneLowerDivisionRoster?: number;
    associationsWithLowerTierStructuresNotYetCatalogued?: number;
    lowerDivisionRosters?: number;
    lowerDivisionClubIdentities?: number;
  };
};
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
  legs: 1 | 2 | 3 | 4;
}

export interface CatalogBuildSummary {
  associationCount: number;
  multiTierAssociationCount: number;
  singleTierAssociationCount: number;
  cupOnlyAssociationCount: number;
  associationsWithLowerRosters: number;
  lowerAssociationsNotYetCatalogued: number;
  topFlightCount: number;
  lowerDivisionCount: number;
  clubCount: number;
  topFlightClubCount: number;
  lowerDivisionClubCount: number;
  calendarYearLeagues: number;
  splitSeasonLeagues: number;
  verifiedLeagues: number;
  provisionalLeagues: number;
  profiledLeagues: number;
  unprofiledLeagues: number;
  verifiedFormatDivisions: number;
  provisionalFormatDivisions: number;
  unprofiledFormatDivisions: number;
  formatAuditRows: Array<{ associationId: string; associationName: string; divisionName: string; tier: number; clubCount: number; status: "verified" | "provisional" | "unprofiled"; sourceUrl?: string; notes: string[] }>;
  profiledAssociations: string[];
  cupEntrantCount: number;
  cupOnlyClubCount: number;
  nationalCupCount: number;
  researchedCupCount: number;
  drawAndDatesCupCount: number;
  partialFormatCupCount: number;
  confirmedCompetitionCupCount: number;
  nameOnlyCupCount: number;
  incompleteCupCount: number;
  provisionalCupCount: number;
  provisionalCupAssociationIds: string[];
  cupResearchRows: Array<{ associationId: string; name: string; level: string; sourceUrl: string; sourceType: string; evidence: string; knownEntrants?: number; missingData: string[] }>;
}

function slug(value: string): string {
  return value.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function divisionName(entry: CatalogDivision): string {
  return entry.competition ?? entry.name ?? "Unnamed division";
}

const OFFICIALLY_VERIFIED_ROSTER_STATUSES = new Set([
  "official-federation-entrants",
  "official-league-table",
  "official-federation-list",
  "official-club-directory",
  "official-federation-cross-checked",
  "official-federation"
]);

function rosterIsVerified(entry: CatalogDivision): boolean {
  return OFFICIALLY_VERIFIED_ROSTER_STATUSES.has(entry.status);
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
  if (isLower) {
    const topEntry = topByAssociation.get(entry.associationId);
    return topEntry?.calendarType ??
      getDomesticLeagueFormat(entry.associationId, topEntry?.clubs.length ?? -1, topEntry?.tier)?.calendarType ??
      "split-season";
  }
  return getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier)?.calendarType ?? "split-season";
}

export function summarizeCatalogSelection(options: CatalogBuildOptions): CatalogBuildSummary {
  const divisions = selectedDivisions(options);
  const topSelected = divisions.filter((division) => !division.isLower);
  const lowerSelected = divisions.filter((division) => division.isLower);
  return {
    associationCount: new Set([...divisions.map(({ entry }) => entry.associationId), ...(options.associationIds.includes("liechtenstein") ? ["liechtenstein"] : [])]).size,
    multiTierAssociationCount: Math.max(0, (lower.coverage?.leagueSystemAssociations ?? 54) - (lower.coverage?.singleTierAssociations?.length ?? 2)),
    singleTierAssociationCount: lower.coverage?.singleTierAssociations?.length ?? 2,
    cupOnlyAssociationCount: lower.coverage?.cupOnlyAssociations?.length ?? 1,
    associationsWithLowerRosters: lower.coverage?.associationsWithAtLeastOneLowerDivisionRoster ??
      new Set(lowerEntries.map((entry) => entry.associationId)).size,
    lowerAssociationsNotYetCatalogued: lower.coverage?.associationsWithLowerTierStructuresNotYetCatalogued ?? 36,
    topFlightCount: topSelected.length,
    lowerDivisionCount: lowerSelected.length,
    clubCount: divisions.reduce((sum, { entry }) => sum + entry.clubs.length, 0) + (options.associationIds.includes("liechtenstein")
      ? liechtensteinCup.entrants.filter((name) => !(name === "FC Vaduz 1" && divisions.some(({ entry }) => entry.clubs.some((club) => club.id === "switzerland-fc-vaduz")))).length
      : 0),
    topFlightClubCount: topSelected.reduce((sum, { entry }) => sum + entry.clubs.length, 0),
    lowerDivisionClubCount: lowerSelected.reduce((sum, { entry }) => sum + entry.clubs.length, 0),
    calendarYearLeagues: divisions.filter(({ entry, isLower }) => calendarFor(entry, isLower) === "calendar-year").length,
    splitSeasonLeagues: divisions.filter(({ entry, isLower }) => calendarFor(entry, isLower) === "split-season").length,
    verifiedLeagues: divisions.filter(({ entry }) => rosterIsVerified(entry)).length,
    provisionalLeagues: divisions.filter(({ entry }) => !rosterIsVerified(entry)).length,
    profiledLeagues: divisions.filter(({ entry }) => Boolean(getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier))).length,
    unprofiledLeagues: divisions.filter(({ entry }) => !getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier)).length,
    verifiedFormatDivisions: divisions.filter(({ entry }) => getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier)?.formatVerification === "verified").length,
    provisionalFormatDivisions: divisions.filter(({ entry }) => getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier)?.formatVerification === "provisional").length,
    unprofiledFormatDivisions: divisions.filter(({ entry }) => !getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier)).length,
    formatAuditRows: divisions.map(({ entry }) => {
      const profile = getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier);
      return {
        associationId: entry.associationId,
        associationName: ASSOCIATIONS.find((association) => association.id === entry.associationId)?.name ?? entry.associationId,
        divisionName: divisionName(entry),
        tier: entry.tier,
        clubCount: entry.clubs.length,
        status: profile?.formatVerification ?? "unprofiled",
        sourceUrl: profile?.formatSource,
        notes: profile?.notes ?? ["No matching sourced format profile; this division currently uses the generic selected round-robin assumption."]
      };
    }),
    profiledAssociations: [...new Set(divisions.filter(({ entry }) => getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier)).map(({ entry }) => entry.associationId))],
    cupEntrantCount: options.associationIds.includes("liechtenstein") ? liechtensteinCup.entrants.length : 0,
    cupOnlyClubCount: options.associationIds.includes("liechtenstein")
      ? liechtensteinCup.entrants.filter((name) => !divisions.some(({ entry }) => entry.clubs.some((club) =>
        club.id === "switzerland-fc-vaduz" && name === "FC Vaduz 1"))).length
      : 0,
    nationalCupCount: options.associationIds.length,
    researchedCupCount: options.associationIds.filter((id) => NATIONAL_CUP_BY_ASSOCIATION[id]?.level === "complete-format").length,
    drawAndDatesCupCount: options.associationIds.filter((id) => NATIONAL_CUP_BY_ASSOCIATION[id]?.level === "draw-and-dates").length,
    partialFormatCupCount: options.associationIds.filter((id) => NATIONAL_CUP_BY_ASSOCIATION[id]?.level === "format-partial").length,
    confirmedCompetitionCupCount: options.associationIds.filter((id) => NATIONAL_CUP_BY_ASSOCIATION[id]?.level === "competition-confirmed").length,
    nameOnlyCupCount: options.associationIds.filter((id) => NATIONAL_CUP_BY_ASSOCIATION[id]?.level === "name-only").length,
    incompleteCupCount: options.associationIds.filter((id) => (NATIONAL_CUP_BY_ASSOCIATION[id]?.missingData.length ?? 1) > 0).length,
    provisionalCupCount: options.associationIds.filter((id) => NATIONAL_CUP_BY_ASSOCIATION[id]?.level !== "complete-format").length,
    provisionalCupAssociationIds: options.associationIds.filter((id) => NATIONAL_CUP_BY_ASSOCIATION[id]?.level !== "complete-format"),
    cupResearchRows: options.associationIds.map((associationId) => {
      const cup = NATIONAL_CUP_BY_ASSOCIATION[associationId];
      return cup ? { associationId, name: cup.name, level: cup.level, sourceUrl: cup.sourceUrl, sourceType: cup.sourceType,
        evidence: cup.evidence, knownEntrants: cup.knownEntrants, missingData: nationalCupDataGaps(cup) } : {
        associationId, name: "UNREGISTERED", level: "missing", sourceUrl: "", sourceType: "missing",
        evidence: "No cup record is registered.", missingData: ["No national cup research record is registered."]
      };
    })
  };
}

export function createCatalogDataPack(options: CatalogBuildOptions): WorldDataPack {
  if (![1, 2, 3, 4].includes(options.legs)) throw new Error("Choose one, two, three or four meetings per opponent.");
  const divisions = selectedDivisions(options);
  const includeLiechtensteinCup = options.associationIds.includes("liechtenstein");
  if (!divisions.length && !includeLiechtensteinCup) throw new Error("Select at least one association with a catalogued league or cup.");
  const clubs: ClubDataEntry[] = [];
  const leagues: LeagueDataEntry[] = [];
  const domesticCompetitions: CompetitionDataEntry[] = [];
  const sourceByUrl = new Map<string, CatalogSource>();
  const clubRatingFields = (associationId: string, clubName: string) => {
    const record = getClubEloRecord(associationId, clubName);
    return record ? {
      baseRating: clubRatingFromElo(record.elo),
      eloRating: record.elo,
      eloAsOf: record.asOf,
      eloSource: record.source
    } : {};
  };

  for (const source of [...top.sources, ...lower.sources]) sourceByUrl.set(source.url, source);
  for (const asOf of ["2026-12-04", "2026-12-03"]) {
    const url = `https://clubelo.com/${asOf}`;
    sourceByUrl.set(url, {
      title: `ClubElo club strength snapshot — ${asOf}`,
      url,
      accessed: top.generatedAt
    });
  }

  const selectedClubsByName = new Map<string, CatalogClub>();
  const allClubsByName = new Map<string, CatalogClub>();
  for (const division of divisions) {
    for (const club of division.entry.clubs) selectedClubsByName.set(division.entry.associationId + ":" + club.name.toLocaleLowerCase(), club);
  }
  for (const entry of [...topEntries, ...lowerEntries]) {
    for (const club of entry.clubs) allClubsByName.set(entry.associationId + ":" + club.name.toLocaleLowerCase(), club);
  }
  const cupAliases: Record<string, string> = {
    "MK Dons": "Milton Keynes Dons",
    "Altincham": "Altrincham",
    "Salisbury": "Salisbury City",
    "Union Berlin": "FC Union Berlin",
    "1. FC Union Berlin": "FC Union Berlin",
    "FC Energie Cottbus": "Energie Cottbus",
    "Bayern Munich": "Bayern Munich",
    "FC Bayern München": "Bayern Munich",
    "Bayer 04 Leverkusen": "Bayer Leverkusen",
    "Bayer Leverkusen": "Bayer Leverkusen",
    "Arminia Bielefeld": "DSC Arminia Bielefeld",
    "DSC Arminia Bielefeld": "DSC Arminia Bielefeld",
    "FC Heidenheim": "FC Heidenheim",
    "1. FC Heidenheim": "FC Heidenheim",
    "1. FC Nürnberg": "1. FC Nürnberg",
    "FC Viktoria Köln": "Viktoria Köln",
    "Viktoria Köln": "Viktoria Köln",
    "FC Erzgebirge Aue": "Erzgebirge Aue",
    "SV Eintracht Trier": "Eintracht Trier",
    "1. FC Saarbrücken": "FC Saarbrücken",
    "Rot-Weiss Essen": "Rot-Weiß Essen",
    "SC Preußen Münster": "SC Preußen Münster",
    "Preußen Münster": "SC Preußen Münster",
    "1. FSV Mainz 05": "Mainz 05",
    "FC Carl Zeiss Jena": "Carl Zeiss Jena",
    "TSV 1860 München": "1860 München",
    "FC St. Tönis 1910": "SC St. Tönis 1910",
    "SV Wehen Wiesbaden": "SV Wehen Wiesbaden",
    "FC Hansa Rostock": "FC Hansa Rostock",
    "TSV Schott Mainz": "TSV Schott Mainz",
    "SV Waldhof Mannheim": "SV Waldhof Mannheim",
    "SV Westfalia Rhynern": "SV Westfalia Rhynern",
    "Inter": "Internazionale",
    "Napoli": "SSC Napoli",
    "Roma": "AS Roma",
    "Milan": "AC Milan",
    "Torino": "Torino FC",
    "Cremonese": "US Cremonese",
    "Südtirol": "Südtirol-Alto Adige",
    "Potenza": "Potenza SC",
    "LR Vicenza": "Vicenza",
    "Union Brescia": "Union Brescia",
    "Arezzo": "Arezzo",
    "Benevento": "Benevento",
    "Ascoli": "Ascoli",
    "Sampdoria": "Sampdoria",
    "Empoli": "Empoli",
    "Avellino": "Avellino",
    "Monza": "Monza",
    "Pisa": "Pisa",
    "Como": "Como",
    "Palermo": "Palermo",
    "Modena": "Modena",
    "Juve Stabia": "Juve Stabia",
    "Virtus Entella": "Virtus Entella",
    "Catania": "Catania",
    "RCD Espanyol de Barcelona": "RCD Espanyol",
    "Cultural y Deportiva Leonesa": "Cultural y Deportiva Leonesa",
    "Cultural Leonesa": "Cultural y Deportiva Leonesa",
    "CD Extremadura": "CD Extremadura",
    "Extremadura": "CD Extremadura",
    "Rayo Vallecano de Madrid": "Rayo Vallecano",
    "Real Sporting de Gijón": "Sporting Gijón",
    "Antequera CF": "Antequera CCF",
    "Getafe CF": "Getafe",
    "RC Celta": "Celta de Vigo",
    "Athletic Club": "Athletic Bilbao",
    "Real Betis Balompié": "Real Betis",
    "Valencia CF": "Valencia",
    "R. Racing Club de Santander": "Racing Santander",
    "Unionistas de Salamanca": "Unionistas de Salamanca CF",
    "CD Numancia de Soria": "CD Numancia",
    "CD Atlético Baleares": "Atlético Baleares",
    "CD Atlético Paso": "Atlético Paso",
    "RC Deportivo": "Deportivo de la Coruña",
    "CyD Leonesa": "Cultural y Deportiva Leonesa",
    "RCD Mallorca": "RCD Mallorca",
    "FK CSKA 1948": "FC CSKA 1948 Sofia",
    "Lokomotiv 1926": "Lokomotiv Plovdiv",
    "Lokomotiv Sofia 1929": "Lokomotiv Sofia",
    "Septemvri (Sofia)": "PFC Septemvri Sofia",
    "Slavia 1913": "PFC Slavia Sofia",
    "Dunav ot Ruse": "Dunav Rousse",
    "Cherno more (Varna)": "PFC Cherno More Varna",
    "Lokomotiv (Gorna Oryahovitsa)": "Lokomotiv G. Oryahovitsa",
    "Marek 1915": "Marek",
    "Ludogorets 1945": "PFC Ludogorets Razgrad",
    "Chernomorets 1919": "Chernomorets 1919 Burgas",
    "Botev (Plovdiv)": "Botev Plovdiv",
    "Arda 1924": "FC Arda Kardzhali",
    "Botev (Vratsa)": "Botev Vratsa",
    "CSKA (Sofia)": "CSKA Sofia",
    "Levski (Sofia)": "PFC Levski Sofia",
    "Spartak 1918 (Varna)": "PFC Spartak Varna",
    "Spartak (Pleven)": "Spartak Pleven",
    "Dobrudzha 1919": "Dobrudzha",
    "Montana 1921": "Montana",
    "Etar VT": "Etar Veliko Tarnovo",
    "Sportist 2009 (Svoge)": "Sportist Svoge",
    "FK BORAC Banja Luka": "FK Borac Banja Luka",
    "FK RADNIK Bijeljina": "FK Radnik Bijeljina",
    "FK SLOGA DOBOJ Doboj": "FK Sloga Doboj",
    "FK SARAJEVO Sarajevo": "FK Sarajevo",
    "FK VELEŽ Mostar": "FK Velež Mostar",
    "NK ČELIK Zenica": "NK Čelik Zenica",
    "NK ŠIROKI BRIJEG": "NK Široki Brijeg",
    "HŠK ZRINJSKI Mostar": "HŠK Zrinjski Mostar",
    "FK ŽELJEZNIČAR Sarajevo": "NK Željezničar",
    "FK FAMOS": "FK FAMOS Istočna Ilidža",
    "HŠK POSUŠJE Posušje": "HŠK Posušje",
    "NK ZVIJEZDA Gradačac": "NK Zvijezda Gradačac",
    "HNK ČAPLJINA Čapljina": "HNK Čapljina",
    "HNK TOMISLAV Tomislavgrad": "HNK Tomislav Tomislavgrad",
    "NK TRAVNIK Travnik": "NK Travnik",
    "Crvena Zvezda": "Red Star Belgrade",
    "Vojvodina": "FK Vojvodina",
    "Partizan": "FK Partizan",
    "Železničar (Pančevo)": "FK Železničar Pančevo",
    "Novi Pazar": "FK Novi Pazar",
    "Radnik (Surdulica)": "Radnik Surdulica",
    "Čukarički": "FK Čukarički Stankom",
    "IMT": "FK IMT",
    "Radnički (Niš)": "FK Radnički Niš",
    "Mladost (Lučani)": "FK Mladost Lučani",
    "Radnički 1923 (Kragujevac)": "FK Radnički 1923",
    "TSC": "FK TSC",
    "Spartak ŽK": "Spartak ŽK Subotica",
    "Napredak": "FK Napredak Kruševac",
    "Mačva": "FK Mačva Šabac",
    "Voždovac": "FK Voždovac",
    "Dubočica": "GFK Dubočica 1923",
    "Loznica": "FK Loznica",
    "Vršac": "OFK Vršac",
    "Jedinstvo (Ub)": "FK Jedinstvo Ub",
    "Smederevo 1924": "FK Smederevo 1924",
    "Borac 1926": "FK Borac 1926",
    "Grafičar": "RFK Grafičar",
    "Tekstilac": "FK Tekstilac Odžaci",
    "Teleoptik": "FK Teleoptik Zemun",
    "Sloven (Ruma)": "GFK Sloven Ruma",
    "Jedinstvo 1936": "FK Jedinstvo 1936 Kruševac",
    "Budućnost Krušik": "FK Budućnost Krušik 2014",
    "FAP": "FK FAP Priboj",
    "Kabel": "FK Kabel Novi Sad",
    "Trajal": "FK Trajal Kruševac",
    "Ušće": "FK Ušće Novi Beograd",
    "Mokra Gora": "FK Mokra Gora Zubin Potok",
    "Sloven": "GFK Sloven Ruma",
    "Radnik": "Radnik Surdulica",
    "Radnički Niš": "FK Radnički Niš",
    "FAP Priboj": "FK FAP Priboj",
    "TSC Bačka Topola": "FK TSC",
    "Crvena zvezda": "Red Star Belgrade",
    "Javor": "FK Javor Matis",
    "Javor Matis": "FK Javor Matis",
    "Silex": "FC Sileks",
    "Vardar": "FC Vardar",
    "Struga Trim Lum": "FC Struga-Trim-Lum",
    "Struga TL": "FC Struga-Trim-Lum",
    "Tikvesh 1930": "GFC Tikvesh 1930 Kavadarci",
    "Tikvesh": "GFC Tikvesh 1930 Kavadarci",
    "Aresimi 1973": "FC Aresimi 1973",
    "Arsimi": "FC Aresimi 1973",
    "Bashkimi 1947": "FK Bashkimi 1947 Kumanovo",
    "Bashkimi": "FK Bashkimi 1947 Kumanovo",
    "Bregalnitsa 2008": "FC Bregalnica 2008",
    "Bregalnica": "FC Bregalnica 2008",
    "Skopje": "FC Skopje",
    "Shkendija 77 Arachinovo": "FC Shkendija Arachinovo 77",
    "Shkëndija Aračinovo": "FC Shkendija Arachinovo 77"
  };

  function addCupEntrant(associationId: string, requestedName: string): string {
    const canonicalName = cupAliases[requestedName] ?? requestedName;
    const key = associationId + ":" + canonicalName.toLocaleLowerCase();
    const selected = selectedClubsByName.get(key);
    if (selected) return selected.id;
    const existing = clubs.find((club) => club.nation === associationId &&
      (club.name.toLocaleLowerCase() === canonicalName.toLocaleLowerCase() ||
        club.id === associationId + "-" + slug(canonicalName)));
    if (existing) return existing.id;
    const catalogueClub = allClubsByName.get(key);
    const id = catalogueClub?.id ?? associationId + "-" + slug(canonicalName);
    const existingById = clubs.find((club) => club.id === id);
    if (existingById) return existingById.id;
    const displayName = catalogueClub?.name ?? canonicalName;
    clubs.push({
      id, name: displayName, nation: associationId,
      leagueId: "", cupOnly: true,
      ...clubRatingFields(associationId, displayName)
    });
    return id;
  }

  for (const { entry } of divisions) {
    sourceByUrl.set(entry.sourceUrl, {
      title: `Roster source — ${divisionName(entry)}`,
      url: entry.sourceUrl,
      accessed: top.generatedAt
    });
    if (getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier)) {
      const profile = getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier)!;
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


  // The FA Cup data pack intentionally starts at First Round Proper. It includes
  // the 80 clubs in the published draw and the 44 Premier League/Championship clubs
  // entering in the Third Round; the six qualifying rounds are not fabricated.
  const englandTopForFa = divisions.find(({ entry }) => entry.associationId === "england" && entry.tier === 1)?.entry;
  if (englandTopForFa) {
    const faFirstRoundPairs: Array<[string, string]> = [
      ["Dover Athletic", "Wealdstone"], ["Mansfield Town", "Macclesfield"],
      ["Huddersfield Town", "Exeter City"], ["Luton Town", "Forest Green Rovers"],
      ["Bristol Rovers", "Cambridge United"], ["Oldham Athletic", "Sheffield Wednesday"],
      ["Kidderminster Harriers", "Doncaster Rovers"], ["Leyton Orient", "Harborough Town"],
      ["Accrington Stanley", "Wycombe Wanderers"], ["MK Dons", "Swindon Town"],
      ["Newport County", "Walsall"], ["Bromley", "Rotherham United"],
      ["Barnet", "Tranmere Rovers"], ["Fleetwood Town", "Rochdale"],
      ["Barnsley", "Aldershot Town"], ["Plymouth Parkway", "Berkhamsted"],
      ["Chesterfield", "Yeovil Town"], ["Gillingham", "Barrow"],
      ["Harrogate Town", "AFC Fylde"], ["Crewe Alexandra", "AFC Wimbledon"],
      ["Oxford United", "Stevenage"], ["Burton Albion", "AFC Rushden & Diamonds"],
      ["Cray Wanderers", "Stockport County"], ["Port Vale", "Scunthorpe United"],
      ["Cheltenham Town", "FC Halifax Town"], ["Colchester United", "Worcester City"],
      ["Eastleigh", "Shrewsbury Town"], ["Peterborough United", "Reading"],
      ["Wimborne Town", "Crawley Town"], ["Plymouth Argyle", "Alvechurch"],
      ["Hornchurch", "Blackpool"], ["Guiseley", "Sutton United"],
      ["Stafford Rangers", "Grimsby Town"], ["Oxford City", "Leicester City"],
      ["Bradford City", "Marine"], ["York City", "Northampton Town"],
      ["Altrincham", "Notts County"], ["Boreham Wood", "Wigan Athletic"],
      ["Carlisle United", "Salford City"], ["Salisbury City", "Sholing"]
    ];
    const championship = lowerEntries.find((entry) => entry.associationId === "england" && entry.tier === 2);
    const faCupEntrants = [
      ...new Set([
        ...faFirstRoundPairs.flat(),
        ...englandTopForFa.clubs.map((club) => club.name),
        ...(championship?.clubs.map((club) => club.name) ?? [])
      ])
    ];
    const faClubId = new Map(faCupEntrants.map((name) => [name, addCupEntrant("england", name)]));
    const faEntryRoundByClub: Record<string, number> = {};
    for (const name of faFirstRoundPairs.flat()) faEntryRoundByClub[faClubId.get(name)!] = 0;
    for (const name of [...englandTopForFa.clubs.map((club) => club.name), ...(championship?.clubs.map((club) => club.name) ?? [])]) {
      faEntryRoundByClub[faClubId.get(name)!] = 2;
    }
    const faSource = "https://www.thefa.com/news/2026/oct/19/emirates-fa-cup-first-round-proper-draw-made-20261910";
    const faDatesSource = "https://www.thefa.com/TheFACup/News/2012/Jun/~/link.aspx?_id=AEE9B17D3D764EA2B9F96C5EDFDB19A9&_z=z";
    sourceByUrl.set(faSource, { title: "The FA — 2026/27 FA Cup First Round Proper draw", url: faSource, accessed: top.generatedAt });
    sourceByUrl.set(faDatesSource, { title: "The FA — 2026/27 FA Cup round dates", url: faDatesSource, accessed: top.generatedAt });
    const faQualificationSource = "https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27/Article-3-Entries-for-the-competition-Online";
    domesticCompetitions.push({
      id: "england-fa-cup-2026-27", name: "Emirates FA Cup", shortName: "FA Cup",
      kind: "cup", associationId: "england", season: "2026/27", calendarType: "split-season",
      format: "124 selected entrants · starts at First Round Proper · single-match knockout · PL and Championship enter in Third Round",
      entrantClubIds: faCupEntrants.map((name) => faClubId.get(name)!),
      source: faSource, verification: "verified",
      cupRules: {
        rounds: [
          { name: "First Round Proper", dates: ["2026-11-07"] },
          { name: "Second Round Proper", dates: ["2026-12-05"] },
          { name: "Third Round Proper", dates: ["2027-01-09"] },
          { name: "Fourth Round Proper", dates: ["2027-02-13"] },
          { name: "Fifth Round Proper", dates: ["2027-03-06"] },
          { name: "Quarter-finals", dates: ["2027-04-03"] },
          { name: "Semi-finals", dates: ["2027-04-24"] },
          { name: "Final", dates: ["2027-05-22"] }
        ],
        entryRoundByClub: faEntryRoundByClub,
        fixedPairingsByRound: {
          0: faFirstRoundPairs.map(([home, away]) => [faClubId.get(home)!, faClubId.get(away)!] as [string, string])
        },
        source: faSource,
        winnerQualification: { competition: "uel", stage: "League phase", season: "2027/28", source: faQualificationSource }
      }
    });
  }

  // DFB-Pokal: the published 64-club field is represented by the 32 official
  // first-round ties. Missing state-cup entrants are added as cup-only clubs.
  const germanyTop = divisions.find(({ entry }) => entry.associationId === "germany" && entry.tier === 1)?.entry;
  if (germanyTop) {
    const dfbPairs: Array<[string, string]> = [
      ["Eintracht Braunschweig", "1. FC Union Berlin"],
      ["Energie Cottbus", "FC Augsburg"],
      ["VfL Osnabrück", "FC Bayern München"],
      ["SpVgg Greuther Fürth", "VfL Bochum"],
      ["Fortuna Düsseldorf", "SC Freiburg"],
      ["SV Wehen Wiesbaden", "Bayer 04 Leverkusen"],
      ["MSV Duisburg", "SV Elversberg"],
      ["SC Verl", "Hamburger SV"],
      ["FC Hansa Rostock", "VfB Stuttgart"],
      ["Würzburger Kickers", "1. FC Köln"],
      ["Rot-Weiss Essen", "FC St. Pauli"],
      ["SG Sonnenhof Großaspach", "Arminia Bielefeld"],
      ["SC Preußen Münster", "Karlsruher SC"],
      ["FC Saarbrücken", "Hertha BSC"],
      ["Viktoria Köln", "1. FC Nürnberg"],
      ["SV Waldhof Mannheim", "1. FC Kaiserslautern"],
      ["Erzgebirge Aue", "TSG Hoffenheim"],
      ["Eintracht Trier", "RB Leipzig"],
      ["Hallescher FC", "FC Schalke 04"],
      ["1. FC Phönix Lübeck", "SC Paderborn 07"],
      ["SSV Jeddeloh II", "FC Heidenheim"],
      ["Carl Zeiss Jena", "SV Darmstadt 98"],
      ["1860 München", "Holstein Kiel"],
      ["SV Westfalia Rhynern", "Dynamo Dresden"],
      ["VSG Altglienicke", "VfL Wolfsburg"],
      ["SC St. Tönis 1910", "Eintracht Frankfurt"],
      ["HEBC Hamburg", "Borussia Dortmund"],
      ["TSV Schott Mainz", "Borussia Mönchengladbach"],
      ["VfB Krieschow", "Mainz 05"],
      ["Lüneburger SK Hansa", "Werder Bremen"],
      ["SV Hemelingen", "Hannover 96"],
      ["Bahlinger SC", "1. FC Magdeburg"]
    ];
    const dfbClubIds = new Map(dfbPairs.flat().map((name) => [name, addCupEntrant("germany", name)]));
    const firstRoundDates = [
      "2026-08-23","2026-08-22","2026-09-02","2026-08-23",
      "2026-08-23","2026-08-22","2026-08-22","2026-08-24",
      "2026-08-21","2026-08-24","2026-08-23","2026-08-23",
      "2026-08-21","2026-08-22","2026-08-22","2026-08-21",
      "2026-08-22","2026-08-23","2026-08-24","2026-08-24",
      "2026-08-23","2026-08-23","2026-08-22","2026-08-23",
      "2026-08-24","2026-08-21","2026-09-01","2026-08-23",
      "2026-08-23","2026-08-22","2026-08-22","2026-08-23"
    ];
    const dfbSource = "https://www.dfb.de/news/dfb-pokal-first-round-ties-drawn/";
    const dfbDatesSource = "https://www.dfb.de/news/dates-and-kick-off-times-confirmed-for-dfb-pokal-first-round/";
    sourceByUrl.set(dfbSource, { title: "DFB — 2026/27 DFB-Pokal first-round draw", url: dfbSource, accessed: top.generatedAt });
    sourceByUrl.set(dfbDatesSource, { title: "DFB — 2026/27 DFB-Pokal first-round dates", url: dfbDatesSource, accessed: top.generatedAt });
    const dfbQualificationSource = "https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27/Article-3-Entries-for-the-competition-Online";
    domesticCompetitions.push({
      id: "germany-dfb-pokal-2026-27", name: "DFB-Pokal", shortName: "DFB-Pokal",
      kind: "cup", associationId: "germany", season: "2026/27", calendarType: "split-season",
      format: "64 clubs · first-round pairing field drawn by DFB · single-match knockout",
      entrantClubIds: [...dfbClubIds.values()],
      source: dfbSource, verification: "verified",
      cupRules: {
        rounds: [
          { name: "First Round", dates: firstRoundDates },
          { name: "Second Round", dates: ["2026-10-27", "2026-10-28"] },
          { name: "Round of 16", dates: ["2026-12-01", "2026-12-02"] },
          { name: "Quarter-finals", dates: ["2027-02-02", "2027-02-03", "2027-02-09", "2027-02-10"] },
          { name: "Semi-finals", dates: ["2027-04-20", "2027-04-21"] },
          { name: "Final", dates: ["2027-05-29"] }
        ],
        entryRoundByClub: Object.fromEntries([...dfbClubIds.values()].map((id) => [id, 0])),
        fixedPairingsByRound: {
          0: dfbPairs.map(([home, away]) => [dfbClubIds.get(home)!, dfbClubIds.get(away)!] as [string, string])
        },
        source: dfbSource,
        winnerQualification: { competition: "uel", stage: "League phase", season: "2027/28", source: dfbQualificationSource }
      }
    });
  }

  // Coppa Italia uses the official 44-club ranking and staged entry:
  // 8 clubs in the preliminary round, 28 join in the Trentaduesimi,
  // and the top 8 seeds join in the Ottavi.
  const italyTop = divisions.find(({ entry }) => entry.associationId === "italy" && entry.tier === 1)?.entry;
  if (italyTop) {
    const coppaRanking = [
      "Inter", "Napoli", "Roma", "Como", "Milan", "Juventus", "Atalanta", "Bologna",
      "Lazio", "Udinese", "Sassuolo", "Torino", "Parma", "Cagliari", "Fiorentina", "Genoa",
      "Lecce", "Venezia", "Frosinone", "Monza", "Cremonese", "Hellas Verona", "Pisa", "Catanzaro",
      "Palermo", "Modena", "Juve Stabia", "Avellino", "Mantova", "Padova", "Cesena", "Carrarese",
      "Sampdoria", "Virtus Entella", "Empoli", "Südtirol", "Vicenza", "Arezzo", "Benevento", "Ascoli",
      "Catania", "Union Brescia", "Ravenna", "Potenza"
    ];
    const coppaClubIds = coppaRanking.map((name) => addCupEntrant("italy", name));
    const coppaEntryRoundByClub: Record<string, number> = {};
    coppaClubIds.forEach((id, index) => {
      coppaEntryRoundByClub[id] = index < 8 ? 3 : index < 36 ? 1 : 0;
    });
    const coppaSource = "https://images.legaseriea.it/image/private/fl_attachment/prd/aegoankwttfmjaamki5o.pdf";
    const coppaDatesSource = "https://www.legaseriea.it/serie-a/news/le-date-della-stagione-2026-2027";
    const coppaRankingSource = "https://sport.sky.it/calcio/coppa-italia/2026/06/24/tabellone-coppa-italia-2026-2027";
    sourceByUrl.set(coppaSource, { title: "Lega Serie A — Coppa Italia 2026/27 competition regulations", url: coppaSource, accessed: top.generatedAt });
    sourceByUrl.set(coppaDatesSource, { title: "Lega Serie A — 2026/27 Coppa Italia dates", url: coppaDatesSource, accessed: top.generatedAt });
    sourceByUrl.set(coppaRankingSource, { title: "Sport Sky — 2026/27 Coppa Italia official sports ranking", url: coppaRankingSource, accessed: top.generatedAt });
    const coppaQualificationSource = "https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27/Article-3-Entries-for-the-competition-Online";
    const prelimPairs: Array<[string, string]> = [
      ["Vicenza", "Catania"], ["Ascoli", "Potenza"], ["Arezzo", "Union Brescia"], ["Benevento", "Ravenna"]
    ];
    domesticCompetitions.push({
      id: "italy-coppa-italia-2026-27", name: "Coppa Italia Frecciarossa", shortName: "Coppa Italia",
      kind: "cup", associationId: "italy", season: "2026/27", calendarType: "split-season",
      format: "44 clubs · official ranking-based entry · top 8 enter in the Ottavi · two-leg semi-finals",
      entrantClubIds: coppaClubIds, source: coppaSource, verification: "verified",
      cupRules: {
        rounds: [
          { name: "Turno preliminare", dates: ["2026-08-09"] },
          { name: "Trentaduesimi", dates: ["2026-08-16"] },
          { name: "Sedicesimi", dates: ["2026-09-02", "2026-09-15"] },
          { name: "Ottavi di finale", dates: ["2026-12-02", "2026-12-16", "2027-01-13"] },
          { name: "Quarti di finale", dates: ["2027-02-03", "2027-02-10"] },
          { name: "Semifinali", dates: ["2027-03-03"], secondLegDates: ["2027-04-21"], twoLegged: true },
          { name: "Finale", dates: ["2027-05-19"] }
        ],
        entryRoundByClub: coppaEntryRoundByClub,
        fixedPairingsByRound: {
          0: prelimPairs.map(([home, away]) => [coppaClubIds[coppaRanking.indexOf(home)]!, coppaClubIds[coppaRanking.indexOf(away)]!] as [string, string])
        },
        source: coppaSource,
        winnerQualification: { competition: "uel", stage: "League phase", season: "2027/28", source: coppaQualificationSource }
      }
    });
  }


  // Bulgarian Cup 2026/27: first-round draw, round-of-16 draw and published quarter-final path.
  // The qualifying/preliminary phase (18 winners from 36 participants) is intentionally omitted.
  const bulgariaTop = divisions.find(({ entry }) => entry.associationId === "bulgaria" && entry.tier === 1)?.entry;
  if (bulgariaTop) {
    const bulgarianRound32Pairs: Array<[string, string]> = [
      ["Neftohimik 1962", "FK CSKA 1948"],
      ["Yantra 2019", "Lokomotiv 1926"],
      ["Vihren", "Lokomotiv Sofia 1929"],
      ["Lokomotiv (Gorna Oryahovitsa)", "Septemvri (Sofia)"],
      ["Akademik (Svishtov)", "Slavia 1913"],
      ["Rilski sportist 2011", "Dunav ot Ruse"],
      ["Marek 1915", "Cherno more (Varna)"],
      ["Pirin 22", "Hebar 1918"],
      ["Beroe", "Ludogorets 1945"],
      ["Chernomorets 1919", "Botev (Plovdiv)"],
      ["Spartak 1947", "Arda 1924"],
      ["Fratria", "Botev (Vratsa)"],
      ["Nesebar", "CSKA (Sofia)"],
      ["Spartak (Pleven)", "Levski (Sofia)"],
      ["Dobrudzha 1919", "Montana 1921"],
      ["Etar VT", "Spartak 1918 (Varna)"]
    ];
    const bulgarianRound16Pairs: Array<[string, string]> = [
      ["Arda 1924", "Hebar 1918"],
      ["Dunav ot Ruse", "Lokomotiv Sofia 1929"],
      ["Cherno more (Varna)", "Lokomotiv 1926"],
      ["Spartak 1918 (Varna)", "Dobrudzha 1919"],
      ["FK CSKA 1948", "Botev (Vratsa)"],
      ["Lokomotiv (Gorna Oryahovitsa)", "Botev (Plovdiv)"],
      ["Slavia 1913", "CSKA (Sofia)"],
      ["Levski (Sofia)", "Ludogorets 1945"]
    ];
    const bulgarianPreliminaryPairs: Array<[string, string]> = [
      ["Chernomorets (Balchik)", "Etar VT"],
      ["Botev (Novi Pazar)", "Vihren"],
      ["Krumovgrad", "Spartak (Pleven)"],
      ["Balkan 1929", "Fratria"],
      ["Belasitsa", "Dobrudzha 1919"],
      ["Minyor (Pernik)", "Beroe"],
      ["Oborishte", "Yantra 2019"],
      ["Volov Shumen 2007", "Chernomorets 1919"],
      ["OFK Lokomotiv (Mezdra)", "Pirin 22"],
      ["Bdin 1923", "Montana 1921"],
      ["Natsional (Sofia)", "Lokomotiv (Gorna Oryahovitsa)"],
      ["Rodopa Smolyan", "Nesebar"],
      ["Zagorets", "Rilski sportist 2011"],
      ["Neftohimik 1962", "Sportist 2009 (Svoge)"],
      ["FK Yambol 1915", "Hebar 1918"],
      ["Chavdar (Troyan)", "Marek 1915"],
      ["Spartak 1947", "Botev 1937 (Ihtiman)"],
      ["Benkovski (Isperih)", "Akademik (Svishtov)"]
    ];
    const bulgarianPreliminaryEntrants = bulgarianPreliminaryPairs.flat();
    const bulgarianRound32Entrants = bulgarianRound32Pairs.flat();
    const bulgarianTopFlightEntrants = bulgarianRound32Entrants.filter((club) =>
      !bulgarianPreliminaryEntrants.includes(club)
    );
    const bulgarianEntrants = [...new Set([
      ...bulgarianPreliminaryEntrants,
      ...bulgarianTopFlightEntrants
    ])];
    if (bulgarianEntrants.length !== 50 || bulgarianPreliminaryPairs.length !== 18 ||
      bulgarianRound32Pairs.length !== 16 || bulgarianRound16Pairs.length !== 8 ||
      bulgarianTopFlightEntrants.length !== 14 ||
      bulgarianPreliminaryPairs.some((pair) =>
        pair.filter((club) => bulgarianRound32Entrants.includes(club)).length !== 1
      ) ||
      bulgarianRound32Entrants.filter((club) => bulgarianPreliminaryEntrants.includes(club)).length !== 18 ||
      bulgarianRound32Pairs.some((pair) =>
        pair.filter((club) => bulgarianRound16Pairs.flat().includes(club)).length !== 1
      )) {
      throw new Error("The Bulgarian Cup data must contain 36 preliminary entrants, one qualifier from each preliminary tie, 14 first-round byes, 32 first-round clubs and the exact published downstream bracket.");
    }
    const bulgarianClubIds = new Map(bulgarianEntrants.map((name) =>
      [name, addCupEntrant("bulgaria", name)]
    ));
    const bulgarianFirstRoundDates = [
      "2026-10-16", "2026-10-16",
      "2026-10-17", "2026-10-17", "2026-10-17", "2026-10-17",
      "2026-10-17", "2026-10-17", "2026-10-17",
      "2026-10-18", "2026-10-18", "2026-10-18", "2026-10-18", "2026-10-18",
      "2026-10-19", "2026-10-19"
    ];
    const bulgarianPreliminaryDates = [
      "2026-10-03", "2026-10-03", "2026-10-03", "2026-10-03",
      "2026-10-04", "2026-10-04", "2026-10-04", "2026-10-04",
      "2026-10-04", "2026-10-04", "2026-10-04", "2026-10-04",
      "2026-10-04", "2026-10-04", "2026-10-04", "2026-10-04",
      "2026-10-04", "2026-10-04"
    ];
    const bulgarianRound16Dates = [
      "2026-12-11", "2026-12-12", "2026-12-12", "2026-12-13",
      "2026-12-13", "2026-12-13", "2026-12-14", "2026-12-15"
    ];
    const bulgarianCupSource = "https://en.bulgarian-football.com/season-2026-2027/kupa-na-bulgaria.html";
    const bulgarianCupDrawSource = "https://bntnews.bg/news/zhrebiyat-za-sledvashtite-dve-fazi-ot-turnira-za-kupata-na-balgariya-v-kraya-na-oktomvri-1417742news.html";
    sourceByUrl.set(bulgarianCupSource, {
      title: "Bulgarian Cup 2026/27 — first-round draw, round-of-16 draw and bracket dates",
      url: bulgarianCupSource,
      accessed: top.generatedAt
    });
    sourceByUrl.set(bulgarianCupDrawSource, {
      title: "Bulgarian National Television — Bulgarian Cup round-of-16 draw and quarter-final bracket notice",
      url: bulgarianCupDrawSource,
      accessed: top.generatedAt
    });
    domesticCompetitions.push({
      id: "bulgaria-cup-2026-27",
      name: "Купа на България",
      shortName: "Bulgarian Cup",
      kind: "cup",
      associationId: "bulgaria",
      season: "2026/27",
      calendarType: "split-season",
      format: "50 known entrants · 36-club preliminary round, 32-club First Round, then knockout rounds; the earlier regional qualifying phase is omitted",
      entrantClubIds: bulgarianEntrants.map((name) => bulgarianClubIds.get(name)!),
      source: bulgarianCupSource,
      verification: "provisional",
      researchLevel: "draw-and-dates",
      knownEntrantCount: 50,
      missingData: [
        "The preceding regional qualifying phase that supplies 20 clubs to the 36-team preliminary round is not imported; the data pack starts with the named 36-team preliminary field.",
        "The 3–4 October preliminary-round and 16–19 October 2026 First Round scores are not loaded as historical results; simulated results may differ, so published later pairings are reused only when the simulated winners recreate the published bracket path.",
        "The Bulgarian Cup winner is assigned to the UEFA Europa League Q1 base route for 2027/28 under the current rank-30 access list; final titleholder and European Performance Spot rebalancing can still alter the allocation."
      ],
      cupRules: {
        rounds: [
          { name: "Preliminary Round (36 clubs)", dates: bulgarianPreliminaryDates },
          { name: "First Round (Round of 32)", dates: bulgarianFirstRoundDates },
          { name: "Second Round (Round of 16)", dates: bulgarianRound16Dates },
          { name: "Third Round (Quarter-finals)", dates: ["2027-03-03"] },
          { name: "Fourth Round (Semi-finals)", dates: ["2027-04-13", "2027-04-14"], secondLegDates: ["2027-04-21", "2027-04-22"], twoLegged: true },
          { name: "Fifth Round (Final)", dates: ["2027-05-19"] }
        ],
        entryRoundByClub: Object.fromEntries(bulgarianEntrants.map((name) => [
          bulgarianClubIds.get(name)!, bulgarianPreliminaryEntrants.includes(name) ? 0 : 1
        ])),
        fixedPairingsByRound: {
          0: bulgarianPreliminaryPairs.map(([home, away]) =>
            [bulgarianClubIds.get(home)!, bulgarianClubIds.get(away)!] as [string, string]
          ),
          1: bulgarianRound32Pairs.map(([home, away]) =>
            [bulgarianClubIds.get(home)!, bulgarianClubIds.get(away)!] as [string, string]
          ),
          2: bulgarianRound16Pairs.map(([home, away]) =>
            [bulgarianClubIds.get(home)!, bulgarianClubIds.get(away)!] as [string, string]
          )
        },
        fixedWinnerPairingsByRound: {
          3: [[2, 6], [5, 7], [4, 0], [3, 1]]
        },
        winnerQualification: {
          competition: "uel", stage: "Q1", season: "2027/28",
          source: "https://fortheleague.com/rankings/places"
        },
        source: bulgarianCupSource
      }
    });
  }

  // Bosnia and Herzegovina Cup 2026/27: the official 32-club national final phase.
  // District, cantonal and entity federation qualifying stages remain outside this data pack.
  const bosniaTop = divisions.find(({ entry }) => entry.associationId === "bosnia-herzegovina" && entry.tier === 1)?.entry;
  if (bosniaTop) {
    const bosniaRound32Pairs: Array<[string, string]> = [
      ["FK ROMANIJA Pale", "FK SLOGA DOBOJ Doboj"],
      ["FK ZVIJEZDA 09 Bijeljina", "FK RADNIK Bijeljina"],
      ["FK IGMAN Konjic", "BSK Banja Luka"],
      ["HNK TOMISLAV Tomislavgrad", "FK SARAJEVO Sarajevo"],
      ["FK PROLETER Dvorovi", "NK ČELIK Zenica"],
      ["NK ZVIJEZDA Gradačac", "FK VELEŽ Mostar"],
      ["NK GOŠK Gabela", "NK ŠIROKI BRIJEG"],
      ["FK LAKTAŠI Laktaši", "HŠK ZRINJSKI Mostar"],
      ["FK KRAJINA Cazin", "FK BORAC Banja Luka"],
      ["FK SLOBODA Tuzla", "FK ŽELJEZNIČAR Sarajevo"],
      ["HŠK POSUŠJE Posušje", "NK VITEZ Vitez"],
      ["FK FAMOS Istočna Ilidža", "FK LEOTAR Trebinje"],
      ["FK SLAVIJA Istočno Sarajevo", "HNK ČAPLJINA Čapljina"],
      ["NK BOSNA Visoko", "FK MAJEVICA Lopare"],
      ["NK TOŠK Tešanj", "FK RUDAR-PRIJEDOR Prijedor"],
      ["HNK BROTNJO Čitluk", "NK TRAVNIK Travnik"]
    ];
    const bosniaRound16Pairs: Array<[string, string]> = [
      ["FK FAMOS Istočna Ilidža", "HŠK POSUŠJE Posušje"],
      ["NK ZVIJEZDA Gradačac", "NK ČELIK Zenica"],
      ["FK SLOGA DOBOJ Doboj", "BSK Banja Luka"],
      ["FK RADNIK Bijeljina", "NK TOŠK Tešanj"],
      ["HŠK ZRINJSKI Mostar", "FK ŽELJEZNIČAR Sarajevo"],
      ["HNK ČAPLJINA Čapljina", "NK BOSNA Visoko"],
      ["HNK TOMISLAV Tomislavgrad", "NK TRAVNIK Travnik"],
      ["NK GOŠK Gabela", "FK BORAC Banja Luka"]
    ];
    const bosniaEntrants = [...new Set([...bosniaRound32Pairs.flat()])];
    const bosniaRound16Entrants = new Set(bosniaRound16Pairs.flat());
    if (bosniaEntrants.length !== 32 || bosniaRound32Pairs.length !== 16 ||
      bosniaRound16Pairs.length !== 8 ||
      bosniaRound32Pairs.some((pair) => pair.filter((club) => bosniaRound16Entrants.has(club)).length !== 1) ||
      bosniaRound16Pairs.some((pair) => pair.some((club) => !bosniaEntrants.includes(club)))) {
      throw new Error("The published BiH Cup draw must contain 32 unique clubs, one Round-of-16 qualifier in each first-round tie and eight valid Round-of-16 pairings.");
    }
    const bosniaClubIds = new Map(bosniaEntrants.map((name) =>
      [name, addCupEntrant("bosnia-herzegovina", name)]
    ));
    const bosniaRound32Dates = [
      "2026-10-28", "2026-10-27", "2026-10-27", "2026-10-27",
      "2026-10-28", "2026-10-28", "2026-10-28", "2026-10-27",
      "2026-10-28", "2026-10-27", "2026-10-28", "2026-10-28",
      "2026-10-28", "2026-10-28", "2026-10-28", "2026-10-28"
    ];
    // The federation publishes 30–31 January for the round, but not a date for every tie.
    // Alternate those published match days for fixture scheduling; the ordering is provisional.
    const bosniaRound16Dates = [
      "2027-01-30", "2027-01-31", "2027-01-30", "2027-01-31",
      "2027-01-30", "2027-01-31", "2027-01-30", "2027-01-31"
    ];
    const bosniaCupSource = "https://www.nfsbih.ba/en/news/football-m/cup-bih-m/bih-cup-round-of-32-pairings/";
    const bosniaRound16Source = "https://www.nfsbih.ba/en/news/football-m/cup-bih-m/bih-cup-round-of-16-and-quarterfinal-pairings-confirmed/";
    const bosniaScheduleSource = "https://onlinekladionice.ba/gdje-gledati-kup-bih/";
    for (const [url, title] of [
      [bosniaCupSource, "NFSBiH — 2026/27 Bosnia and Herzegovina Cup Round of 32 draw"],
      [bosniaRound16Source, "NFSBiH — 2026/27 Bosnia and Herzegovina Cup Round of 16 and quarter-final draws"],
      [bosniaScheduleSource, "Bosnia and Herzegovina Cup 2026/27 dates and final-round regulations (secondary calendar summary)"]
    ]) {
      sourceByUrl.set(url, { title, url, accessed: top.generatedAt });
    }
    domesticCompetitions.push({
      id: "bosnia-herzegovina-cup-2026-27",
      name: "Kup Bosne i Hercegovine",
      shortName: "BiH Cup",
      kind: "cup",
      associationId: "bosnia-herzegovina",
      season: "2026/27",
      calendarType: "split-season",
      format: "32-club national final phase · single-match Round of 32 and Round of 16 · two-leg quarter-finals, semi-finals and final",
      entrantClubIds: bosniaEntrants.map((name) => bosniaClubIds.get(name)!),
      source: bosniaCupSource,
      verification: "provisional",
      researchLevel: "draw-and-dates",
      knownEntrantCount: 32,
      missingData: [
        "The preceding municipal, cantonal and entity federation qualifying competitions that select the 32 national-stage clubs are not imported; the final-stage field is 10 WWin League clubs, 13 Federation of BiH clubs and 9 Republika Srpska clubs.",
        "Historical scores are not preloaded for the Round of 32; the official Igman–BSK 0–3 awarded result is not reproduced as a historical score, so the simulator plays the tie.",
        "The Round-of-16 match day assignments alternate 30 and 31 January because the federation publishes the two-day round window but not a tie-by-tie date in the draw notice.",
        "The semi-final draw and final pairings are generated from simulated winners; no historical match results are loaded. The official calendar date windows are imported.",
        "The two-leg quarter-finals, semi-finals and final use the published points-per-match (3/1/0), then goal-difference, then penalties decision rule rather than an ordinary single aggregate-goals rule."
      ],
      cupRules: {
        rounds: [
          { name: "Round of 32", dates: bosniaRound32Dates },
          { name: "Round of 16", dates: bosniaRound16Dates },
          { name: "Quarter-finals", dates: ["2027-02-24"], secondLegDates: ["2027-03-17"], twoLegged: true },
          { name: "Semi-finals", dates: ["2027-04-07"], secondLegDates: ["2027-04-21"], twoLegged: true },
          { name: "Final", dates: ["2027-05-05"], secondLegDates: ["2027-05-12"], twoLegged: true }
        ],
        entryRoundByClub: Object.fromEntries(bosniaEntrants.map((name) => [bosniaClubIds.get(name)!, 0])),
        fixedPairingsByRound: {
          0: bosniaRound32Pairs.map(([home, away]) =>
            [bosniaClubIds.get(home)!, bosniaClubIds.get(away)!] as [string, string]
          ),
          1: bosniaRound16Pairs.map(([home, away]) =>
            [bosniaClubIds.get(home)!, bosniaClubIds.get(away)!] as [string, string]
          )
        },
        fixedWinnerPairingsByRound: {
          2: [[2, 7], [4, 1], [5, 3], [0, 6]]
        },
        twoLeggedDecision: "match-points-then-goal-difference",
        winnerQualification: {
          competition: "uecl", stage: "Q2", season: "2027/28",
          source: "https://fortheleague.com/rankings/places"
        },
        source: bosniaRound16Source
      }
    });
  }

  // Serbia 2026/27 Mozzart Bet Cup: four preliminaries feed the 32-team 1/16-final bracket.
  const serbiaTop = divisions.find(({ entry }) => entry.associationId === "serbia" && entry.tier === 1)?.entry;
  if (serbiaTop) {
    const serbiaPreliminaryPairs: Array<[string, string]> = [
      ["Sloven (Ruma)", "FK Kabel Novi Sad"],
      ["Jedinstvo 1936", "FK Trajal Kruševac"],
      ["Budućnost Krušik", "FK Ušće Novi Beograd"],
      ["FK Mokra Gora Zubin Potok", "FAP"]
    ];
    const serbiaRound32Pairs: Array<[string, string]> = [
      ["Jedinstvo 1936", "Javor Matis"],
      ["Dubočica", "Radnički (Niš)"],
      ["Teleoptik", "Mladost (Lučani)"],
      ["Voždovac", "Novi Pazar"],
      ["FAP", "Spartak ŽK"],
      ["Zemun", "Radnički 1923 (Kragujevac)"],
      ["Vršac", "OFK Beograd"],
      ["Tekstilac", "Železničar (Pančevo)"],
      ["Jedinstvo (Ub)", "Crvena Zvezda"],
      ["Mačva", "Napredak"],
      ["Grafičar", "IMT"],
      ["Sloven (Ruma)", "Vojvodina"],
      ["Borac 1926", "Radnik (Surdulica)"],
      ["Budućnost Krušik", "Partizan"],
      ["Smederevo 1924", "TSC"],
      ["Loznica", "Čukarički"]
    ];
    const serbiaRound16Pairs: Array<[string, string]> = [
      ["Mačva", "Novi Pazar"],
      ["OFK Beograd", "Tekstilac"],
      ["Zemun", "Radnički (Niš)"],
      ["FAP", "TSC"],
      ["Radnik (Surdulica)", "Grafičar"],
      ["Sloven (Ruma)", "Crvena Zvezda"],
      ["Teleoptik", "Partizan"],
      ["Čukarički", "Javor Matis"]
    ];
    const serbiaPreliminaryEntrants = serbiaPreliminaryPairs.flat();
    const serbiaRound32Entrants = serbiaRound32Pairs.flat();
    const serbiaRound16Entrants = serbiaRound16Pairs.flat();
    const serbiaEntrants = [...new Set([...serbiaPreliminaryEntrants, ...serbiaRound32Entrants])];
    if (serbiaEntrants.length !== 36 || serbiaPreliminaryPairs.length !== 4 ||
      serbiaRound32Pairs.length !== 16 || serbiaRound16Pairs.length !== 8 ||
      new Set(serbiaEntrants).size !== 36 ||
      serbiaPreliminaryPairs.some((pair) => pair.filter((club) => serbiaRound32Entrants.includes(club)).length !== 1) ||
      serbiaRound32Entrants.filter((club) => serbiaPreliminaryEntrants.includes(club)).length !== 4 ||
      serbiaRound32Pairs.some((pair) => pair.filter((club) => serbiaRound16Entrants.includes(club)).length !== 1) ||
      new Set(serbiaRound16Entrants).size !== 16) {
      throw new Error("Serbian Cup requires 36 named entrants, four preliminary ties, 16 fixed round-of-32 ties and eight valid round-of-16 ties.");
    }
    const serbiaClubIds = new Map(serbiaEntrants.map((name) =>
      [name, addCupEntrant("serbia", name)]
    ));
    const serbiaRound32Dates = [
      "2026-10-28", "2026-11-18", "2026-10-28", "2026-10-28",
      "2026-10-28", "2026-11-18", "2026-10-28", "2026-11-18",
      "2026-10-28", "2026-10-27", "2026-10-28", "2026-10-28",
      "2026-10-28", "2026-11-04", "2026-10-28", "2026-10-28"
    ];
    const serbiaPreliminarySource = "https://fss.rs/parovi-pretkola-kupa-srbije/?script=lat";
    const serbiaRound32Source = "https://fss.rs/poznatri-parovi-1-16-finala-kupa-srbije/?script=cir";
    const serbiaRound32DatesSource = "https://fss.rs/poznati-termini-meceva-1-16-finala-kupa-srbije/?script=cir";
    const serbiaRound16Source = "https://fss.rs/mozzart-bet-kup-srbije-izvuceni-parovi-osmine-finala/?script=cir";
    for (const [url, title] of [
      [serbiaPreliminarySource, "FSS — 2026/27 Serbian Cup preliminary round draw"],
      [serbiaRound32Source, "FSS — 2026/27 Serbian Cup 1/16-final draw"],
      [serbiaRound32DatesSource, "FSS — 2026/27 Serbian Cup 1/16-final match dates"],
      [serbiaRound16Source, "FSS — 2026/27 Serbian Cup Round-of-16 draw and dates"]
    ]) {
      sourceByUrl.set(url, { title, url, accessed: top.generatedAt });
    }
    domesticCompetitions.push({
      id: "serbia-cup-2026-27",
      name: "Mozzart Bet Kup Srbije",
      shortName: "Serbian Cup",
      kind: "cup",
      associationId: "serbia",
      season: "2026/27",
      calendarType: "split-season",
      format: "36 named entrants · four preliminary ties plus Teleoptik bye · single-match 32-team national bracket",
      entrantClubIds: serbiaEntrants.map((name) => serbiaClubIds.get(name)!),
      source: serbiaRound32Source,
      verification: "provisional",
      researchLevel: "complete-format",
      knownEntrantCount: 36,
      missingData: [
        "The earlier district/regional cup qualification stages that feed the four national preliminaries and the First League entrants are not represented.",
        "Historical scores are not preloaded for the 2 September preliminary round, 1/16-final or 1/8-final; the simulation replays those matches.",
        "The four preliminary ties and the round-of-32 draw are loaded; the published round-of-16 draw is loaded, while quarter-final, semi-final and final pairings are generated from simulated winners.",
        "The current 2027/28 base access list assigns the Serbian Cup winner to UEFA Europa League Q2 (Serbia rank 24); final titleholder and European Performance Spot rebalancing remains provisional."
      ],
      cupRules: {
        rounds: [
          { name: "Preliminary round", dates: ["2026-09-02"] },
          { name: "Round of 32 (1/16 final)", dates: serbiaRound32Dates },
          { name: "Round of 16 (1/8 final)", dates: Array(8).fill("2026-12-02") },
          { name: "Quarter-finals", dates: ["2027-03-03"] },
          { name: "Semi-finals", dates: ["2027-04-02"] },
          { name: "Final", dates: ["2027-05-12"] }
        ],
        entryRoundByClub: Object.fromEntries(serbiaEntrants.map((name) => [
          serbiaClubIds.get(name)!, serbiaPreliminaryEntrants.includes(name) ? 0 : 1
        ])),
        fixedPairingsByRound: {
          0: serbiaPreliminaryPairs.map(([home, away]) =>
            [serbiaClubIds.get(home)!, serbiaClubIds.get(away)!] as [string, string]
          ),
          1: serbiaRound32Pairs.map(([home, away]) =>
            [serbiaClubIds.get(home)!, serbiaClubIds.get(away)!] as [string, string]
          ),
          2: serbiaRound16Pairs.map(([home, away]) =>
            [serbiaClubIds.get(home)!, serbiaClubIds.get(away)!] as [string, string]
          )
        },
        winnerQualification: {
          competition: "uel", stage: "Q2", season: "2027/28",
          source: "https://fortheleague.com/rankings/places"
        },
        source: serbiaRound32Source
      }
    });
  }

  // Macedonia Cup 2026/27: 15 Round-of-32 ties plus defending holders Sileks
  // advancing directly to the Round of 16. FFM later confirmed the precise
  // dates/results through the Round of 16; future quarter-final details remain open.
  if (options.associationIds.includes("north-macedonia")) {
  const macedoniaCupRound32Pairs: Array<[string, string]> = [
    ["Ovche Pole Sveti Nikole", "Vardar"],
    ["Pobeda Valandovo", "Struga Trim Lum"],
    ["Kroshu Sport Bitola", "Tikvesh 1930"],
    ["Mogila 2023", "Aresimi 1973"],
    ["BVK Konjari", "Bashkimi 1947"],
    ["Studenichani", "Pelister"],
    ["Venets Negotino", "AP Brera Strumica"],
    ["Vllaznimi Junior", "Makedonija GP 1932"],
    ["Vardar Negotino", "Rabotnicki"],
    ["Kamenica Sasa", "Shkupi 1927"],
    ["Teteks 1953", "Bregalnitsa 2008"],
    ["Kozhuf Gevgelija", "Skopje"],
    ["Detonit Plachkovica", "Shkendija 77 Arachinovo"],
    ["Novaci 2005", "Ohrid Lychnidos"],
    ["Osogovo", "Belasica"]
  ];
  const macedoniaCupRound16Pairs: Array<[string, string]> = [
    ["Skopje", "Novaci 2005"],
    ["Struga Trim Lum", "Belasica"],
    ["AP Brera Strumica", "Aresimi 1973"],
    ["Vardar", "Tikvesh 1930"],
    ["Pelister", "Silex"],
    ["Rabotnicki", "Kamenica Sasa"],
    ["Makedonija GP 1932", "Bregalnitsa 2008"],
    ["Bashkimi 1947", "Shkendija 77 Arachinovo"]
  ];
  const macedoniaCupEntrants = [...new Set([
    ...macedoniaCupRound32Pairs.flat(),
    "Silex"
  ])];
  if (macedoniaCupEntrants.length !== 31 ||
    macedoniaCupRound32Pairs.length !== 15 ||
    macedoniaCupRound16Pairs.length !== 8) {
    throw new Error("The 2026/27 Macedonia Cup must have 15 Round-of-32 ties and the 2025/26 cup holder entering the Round of 16.");
  }
  const macedoniaCupClubIds = new Map(macedoniaCupEntrants.map((name) =>
    [name, addCupEntrant("north-macedonia", name)]
  ));
  const macedoniaRound32Dates = [
    "2026-09-03", "2026-09-02", "2026-10-06", "2026-09-24",
    "2026-09-09", "2026-09-02", "2026-09-02", "2026-09-02",
    "2026-10-14", "2026-09-09", "2026-09-09", "2026-09-09",
    "2026-09-09", "2026-09-09", "2026-09-09"
  ];
  const macedoniaRound16Dates = [
    "2026-10-28", "2026-10-28", "2026-11-25", "2026-10-28",
    "2026-10-28", "2026-10-28", "2026-10-28", "2026-10-28"
  ];
  const macedoniaRound32Source = "https://www.ffm.mk/en/utvrden-rasporedot-i-parovite-za-1-16-finaleto-vo-kupot-na-makedonija/";
  const macedoniaRound16Source = "https://www.ffm.mk/en/izvleceni-osminafinalnite-dvojki-vo-kupot-na-makedonija/";
  const macedoniaMatchCentreSource = "https://www.ffm.mk/en/natprevaruvanje/kup-na-rm-26-27/";
  for (const [url, title] of [
    [macedoniaRound32Source, "FFM — 2026/27 Macedonia Cup Round-of-32 draw, dates and one-match rules"],
    [macedoniaRound16Source, "FFM — 2026/27 Macedonia Cup Round-of-16 draw and dates"],
    [macedoniaMatchCentreSource, "FFM — official 2026/27 Macedonia Cup match centre and match dates"]
  ]) {
    sourceByUrl.set(url, { title, url, accessed: top.generatedAt });
  }
  domesticCompetitions.push({
    id: "north-macedonia-cup-2026-27",
    name: "Macedonia Cup",
    shortName: "Macedonia Cup",
    kind: "cup",
    associationId: "north-macedonia",
    season: "2026/27",
    calendarType: "split-season",
    format: "31 entrants · 15 single-match Round-of-32 ties · holders Sileks enter directly in the Round of 16 · all ties decided by penalties if level after 90 minutes",
    entrantClubIds: macedoniaCupEntrants.map((name) => macedoniaCupClubIds.get(name)!),
    source: macedoniaRound32Source,
    verification: "verified",
    researchLevel: "complete-format",
    knownEntrantCount: 31,
    missingData: [
      "The federation's published 31-club national field, all 15 Round-of-32 ties and all eight Round-of-16 pairings/date assignments are loaded. Quarter-final draw, later round dates and pairings had not been published in the 3 December 2026 source snapshot.",
      "Historical 2026/27 scores, including the Round-of-32 and Round-of-16 results and the 5–4 penalties outcome in Makedonija GP–Bregalnica, are visible in the FFM match centre but are not preloaded into a new save; matches are replayed by the simulator.",
      "The cup-winner UEFA route is not hard-coded because the available access-list row gives the association's aggregate 2027/28 qualifying allocation but does not independently identify which qualifying slot is allocated specifically to the cup winner."
    ],
    cupRules: {
      rounds: [
        {
          name: "Round of 32",
          dates: macedoniaRound32Dates
        },
        {
          name: "Round of 16",
          dates: macedoniaRound16Dates
        }
      ],
      entryRoundByClub: Object.fromEntries(macedoniaCupEntrants.map((name) => [
        macedoniaCupClubIds.get(name)!, name === "Silex" ? 1 : 0
      ])),
      fixedPairingsByRound: {
        0: macedoniaCupRound32Pairs.map(([home, away]) =>
          [macedoniaCupClubIds.get(home)!, macedoniaCupClubIds.get(away)!] as [string, string]
        ),
        1: macedoniaCupRound16Pairs.map(([home, away]) =>
          [macedoniaCupClubIds.get(home)!, macedoniaCupClubIds.get(away)!] as [string, string]
        )
      },
      source: macedoniaRound32Source
    }
  });
  }

  if (options.associationIds.includes("san-marino")) {
    // Coppa Titano 2026/27: 14 clubs play a two-legged Round of 16;
  // holders La Fiorita enter directly in the two-legged quarter-finals.
  const sanMarinoR16Pairs: Array<[string, string]> = [
    ["SS San Giovanni", "SS Cosmos"],
    ["FC Domagnano", "SC Faetano"],
    ["FC Fiorentino", "SP Tre Fiori"],
    ["SP Tre Penne", "AC Juvenes/Dogana"],
    ["SS Pennarossa", "SP Cailungo"],
    ["AC Libertas", "SS Folgore"],
    ["SS Murata", "SS Virtus"]
  ];
  const sanMarinoQuarterFinalPairs: Array<[string, string]> = [
    ["FC Domagnano", "SP Tre Fiori"],
    ["SP La Fiorita", "SS Cosmos"],
    ["SP Tre Penne", "SS Pennarossa"],
    ["SS Folgore", "SS Virtus"]
  ];
  const sanMarinoEntrants = [...new Set([
    ...sanMarinoR16Pairs.flat(),
    "SP La Fiorita"
  ])];
  if (sanMarinoEntrants.length !== 15 || sanMarinoR16Pairs.length !== 7 ||
    sanMarinoQuarterFinalPairs.length !== 4) {
    throw new Error("The 2026/27 Coppa Titano must contain 14 Round-of-16 entrants, a holder bye and four quarter-final ties.");
  }
  const sanMarinoClubIds = new Map(sanMarinoEntrants.map((name) =>
    [name, addCupEntrant("san-marino", name)]
  ));
  const sanMarinoRound16FirstLegDates = [
    "2026-09-08", "2026-09-08", "2026-09-08", "2026-09-08",
    "2026-09-09", "2026-09-09", "2026-09-09"
  ];
  const sanMarinoRound16SecondLegDates = [
    "2026-10-27", "2026-10-28", "2026-10-28", "2026-10-27",
    "2026-10-27", "2026-10-28", "2026-10-28"
  ];
  const sanMarinoQuarterFinalDates = Array(4).fill("2026-11-25");
  const sanMarinoQuarterFinalReturnDates = Array(4).fill("2026-12-09");
  const sanMarinoRound16Source = "https://www.fsgc.sm/en/single-news/coppa-titano-2026-2027-ci-siamo-/2318";
  const sanMarinoRound16ReturnSource = "https://www.fsgc.sm/en/single-news/coppa-titano-no-surprises-domagnano-tre-fiori-and-folgore-into-quarters/2440";
  const sanMarinoQuarterFinalSource = "https://www.fsgc.sm/en/single-news/coppa-titano-eve-of-the-quarter-finals/2494";
  const sanMarinoSuspendedTieSource = "https://www.fsgc.sm/en/single-news/titano-cup-domagnano-tre-fiori-to-be-completed-on-9-december/2499";
  const sanMarinoQualificationSource = "https://www.fsgc.sm/en/single-news/coppa-titano-eve-of-the-quarter-finals/2494";
  for (const [url, title] of [
    [sanMarinoRound16Source, "FSGC — Coppa Titano 2026/27 Round-of-16 draw and first-leg dates"],
    [sanMarinoRound16ReturnSource, "FSGC — Coppa Titano 2026/27 Round-of-16 return-leg results and quarter-finalists"],
    [sanMarinoQuarterFinalSource, "FSGC — Coppa Titano 2026/27 quarter-final draw and first-leg fixtures"],
    [sanMarinoSuspendedTieSource, "FSGC — Domagnano–Tre Fiori quarter-final rescheduling notice"],
    [sanMarinoQualificationSource, "FSGC — Coppa Titano winner 2027/28 UEFA Conference League route"]
  ]) {
    sourceByUrl.set(url, { title, url, accessed: top.generatedAt });
  }
  domesticCompetitions.push({
    id: "san-marino-coppa-titano-2026-27",
    name: "Coppa Titano",
    shortName: "Coppa Titano",
    kind: "cup",
    associationId: "san-marino",
    season: "2026/27",
    calendarType: "split-season",
    format: "15 entrants · two-legged Round of 16 · cup holders enter directly in the two-legged quarter-finals",
    entrantClubIds: sanMarinoEntrants.map((name) => sanMarinoClubIds.get(name)!),
    source: sanMarinoRound16Source,
    verification: "provisional",
    researchLevel: "draw-and-dates",
    knownEntrantCount: 15,
    missingData: [
      "The 15 named entrants, all seven Round-of-16 ties, both legs and all four quarter-final ties are loaded. Semi-final and final pairings, dates and results are not yet available in the 3 December 2026 source snapshot, so progression currently stops after the quarter-finals.",
      "Historical scores are not preloaded. A new save replays the 2026/27 Round-of-16 and quarter-final matches rather than loading their real-world results.",
      "The Domagnano–Tre Fiori quarter-final first leg was suspended in fog and ordered to resume on 9 December from the 29th minute; the simulator stores a normal two-leg fixture pair and does not recreate the historical in-progress match state."
    ],
    cupRules: {
      rounds: [
        {
          name: "Round of 16",
          dates: sanMarinoRound16FirstLegDates,
          secondLegDates: sanMarinoRound16SecondLegDates,
          twoLegged: true
        },
        {
          name: "Quarter-finals",
          dates: sanMarinoQuarterFinalDates,
          secondLegDates: sanMarinoQuarterFinalReturnDates,
          twoLegged: true
        }
      ],
      entryRoundByClub: Object.fromEntries(sanMarinoEntrants.map((name) => [
        sanMarinoClubIds.get(name)!, name === "SP La Fiorita" ? 1 : 0
      ])),
      fixedPairingsByRound: {
        0: sanMarinoR16Pairs.map(([home, away]) =>
          [sanMarinoClubIds.get(home)!, sanMarinoClubIds.get(away)!] as [string, string]
        ),
        1: sanMarinoQuarterFinalPairs.map(([home, away]) =>
          [sanMarinoClubIds.get(home)!, sanMarinoClubIds.get(away)!] as [string, string]
        )
      },
      winnerQualification: {
        competition: "uecl", stage: "Q1", season: "2027/28",
        source: sanMarinoQualificationSource
      },
      source: sanMarinoRound16Source
    }
  });
  }

// Copa del Rey Mapfre 2026/27: the RFEF-published 56 first-round ties
  // (112 clubs); four Supercopa clubs enter at the 32-team dieciseisavos.
  const spainTop = divisions.find(({ entry }) => entry.associationId === "spain" && entry.tier === 1)?.entry;
  if (spainTop) {
    const copaDelReyPairs: Array<[string, string]> = [
      ["CD Cuarte", "Girona FC"],
      ["Sestao River Club", "RCD Espanyol"],
      ["CF Calamocha", "CE Europa"],
      ["UD Pinatar", "Elche CF"],
      ["UD Castellonense", "UD Almería"],
      ["RSD Alcalá", "UD Las Palmas"],
      ["Atlético Tordesillas", "CD Mirandés"],
      ["Gimnástica Segoviana", "Cultural y Deportiva Leonesa"],
      ["UD Llanera", "SD Ponferradina"],
      ["CD Ciudad de Lucena", "CF Rayo Majadahonda"],
      ["CD Don Benito", "CD Extremadura"],
      ["CE Manresa", "UE Sant Andreu"],
      ["CD Atlético Paso", "Córdoba CF"],
      ["CD Manacor", "Villarreal CF"],
      ["Recreativo de Huelva", "Rayo Vallecano"],
      ["CD Tudelano", "Real Zaragoza"],
      ["Sporting de Alcázar", "Málaga CF"],
      ["Arosa SC", "Pontevedra CF"],
      ["Utebo FC", "CE Sabadell"],
      ["CD Pamplona", "SD Eibar"],
      ["UD Poblense", "AD Ceuta FC"],
      ["Coruxo FC", "Zamora CF"],
      ["Club Portugalete", "Real Unión Club"],
      ["CD Anaitasuna", "Deportivo Alavés"],
      ["CD Tarancón", "Levante UD"],
      ["Peña Sport FC", "SD Huesca"],
      ["SD Amorebieta", "UD Logroñés"],
      ["CP Mijas Las Lagunas", "Real Jaén CF"],
      ["CD Alcoyano", "RCD Mallorca"],
      ["CF Trival Valderas Alcorcón", "CD Leganés"],
      ["CD Covadonga", "Real Valladolid"],
      ["CD Numancia", "Real Oviedo"],
      ["CD Badajoz", "CD Tenerife"],
      ["CS Puertollano", "Albacete Balompié"],
      ["CD Cieza", "Granada CF"],
      ["Reus FC Reddis", "Barakaldo CF"],
      ["CD Minera", "FC Cartagena"],
      ["RS Gimnástica Torrelavega", "UD Ourense"],
      ["CDA Navalcarnero", "Real Betis"],
      ["Salamanca CF UDS", "RC Celta"],
      ["Xerez CD", "Cádiz CF"],
      ["CFUE Tavernes de la Valldigna", "Valencia CF"],
      ["UB Lebrijana", "Getafe CF"],
      ["Atlético Calatayud", "CA Osasuna"],
      ["CD Atlético Baleares", "CD Eldense"],
      ["UD Sanse", "CD Coria"],
      ["CD Guijuelo", "Real Sporting de Gijón"],
      ["UB Conquense", "CD Castellón"],
      ["CD Laredo", "Burgos CF"],
      ["CD Varea", "FC Andorra"],
      ["Antequera CF", "Águilas FC"],
      ["Real Ávila CF", "Unionistas de Salamanca"],
      ["AE Prat", "Athletic Club"],
      ["Sporting Hortaleza", "Sevilla FC"],
      ["Ribadesella CF", "Racing Santander"],
      ["Auriense CA", "Deportivo de La Coruña"]
    ];
    const copaSecondRoundPairs: Array<[string, string]> = [
      ["Reus FC Reddis", "Racing Santander"],
      ["Antequera CF", "Levante UD"],
      ["SD Huesca", "Girona FC"],
      ["SD Ponferradina", "FC Andorra"],
      ["Albacete Balompié", "UD Las Palmas"],
      ["RS Gimnástica Torrelavega", "Deportivo Alavés"],
      ["CE Europa", "Rayo Vallecano"],
      ["FC Cartagena", "Elche CF"],
      ["CD Extremadura", "Real Betis"],
      ["CD Numancia", "Athletic Club"],
      ["AD Ceuta FC", "Cádiz CF"],
      ["Club Portugalete", "Deportivo de La Coruña"],
      ["UE Sant Andreu", "SD Eibar"],
      ["Cultural y Deportiva Leonesa", "CD Castellón"],
      ["Zamora CF", "Real Valladolid"],
      ["CD Mirandés", "CD Leganés"],
      ["UD Almería", "Granada CF"],
      ["CD Eldense", "CD Tenerife"],
      ["CE Sabadell", "Real Sporting de Gijón"],
      ["CF Rayo Majadahonda", "RCD Mallorca"],
      ["Sestao River Club", "Villarreal CF"],
      ["Arosa SC", "RC Celta"],
      ["CD Atlético Paso", "Sevilla FC"],
      ["Real Ávila CF", "Getafe CF"],
      ["SD Amorebieta", "CA Osasuna"],
      ["Real Zaragoza", "Burgos CF"],
      ["CD Coria", "Málaga CF"],
      ["Real Jaén CF", "Valencia CF"]
    ];
    const copaSecondRoundDates = [
      "2026-12-01", "2026-12-01", "2026-12-01", "2026-12-01", "2026-12-01",
      "2026-12-01", "2026-12-01", "2026-12-01", "2026-12-01", "2026-12-01",
      "2026-12-02", "2026-12-02", "2026-12-02", "2026-12-02", "2026-12-02",
      "2026-12-02", "2026-12-02", "2026-12-02", "2026-12-02", "2026-12-02",
      "2026-12-02", "2026-12-02",
      "2026-12-03", "2026-12-03", "2026-12-03", "2026-12-03", "2026-12-03", "2026-12-03"
    ];
    const officialSecondRoundEntrants = new Set(copaSecondRoundPairs.flat());
    if (copaSecondRoundPairs.length !== 28 || officialSecondRoundEntrants.size !== 56 ||
      copaDelReyPairs.some((pair) => pair.filter((club) => officialSecondRoundEntrants.has(club)).length !== 1) ||
      [...officialSecondRoundEntrants].some((club) => !copaDelReyPairs.some((pair) => pair.includes(club)))) {
      throw new Error("The official Copa del Rey second-round draw must use exactly one winner from each first-round tie.");
    }
    if (copaSecondRoundDates.length !== copaSecondRoundPairs.length) {
      throw new Error("Every official Copa del Rey second-round tie needs its published match date.");
    }
    const supercopaEntrants = [
      "FC Barcelona", "Real Sociedad", "Real Madrid", "Atlético de Madrid"
    ];
    const entrantNames = [...new Set([...copaDelReyPairs.flat(), ...supercopaEntrants])];
    if (copaDelReyPairs.length !== 56 || entrantNames.length !== 116) {
      throw new Error("The RFEF first-round Copa del Rey catalogue must contain 56 ties and 116 unique clubs.");
    }
    const copaClubId = new Map(entrantNames.map((name) => [name, addCupEntrant("spain", name)]));
    const entryRoundByClub: Record<string, number> = {};
    for (const name of copaDelReyPairs.flat()) entryRoundByClub[copaClubId.get(name)!] = 0;
    for (const name of supercopaEntrants) entryRoundByClub[copaClubId.get(name)!] = 2;
    const copaSource = "https://rfef.es/es/noticias/56-eliminatorias-emplazadas-para-vivir-la-fiesta-de-la-copa";
    const copaStageSource = "https://rfef.es/es/noticias/establecidos-los-dias-horarios-y-canales-de-la-segunda-eliminatoria-de-copa";
    const copaQualificationSource = "https://documents.uefa.com/r/Regulations-of-the-UEFA-Europa-League-2026/27/Article-3-Entries-for-the-competition-Online";
    sourceByUrl.set(copaSource, { title: "RFEF — Copa del Rey 2026/27 official 56 first-round ties", url: copaSource, accessed: top.generatedAt });
    sourceByUrl.set(copaStageSource, { title: "RFEF — Copa del Rey 2026/27 second-round calendar and four Supercopa byes", url: copaStageSource, accessed: top.generatedAt });
    domesticCompetitions.push({
      id: "spain-copa-del-rey-2026-27",
      name: "Copa del Rey Mapfre",
      shortName: "Copa del Rey",
      kind: "cup",
      associationId: "spain",
      season: "2026/27",
      calendarType: "split-season",
      format: "116 entrants · 56 official first-round ties · 4 Supercopa clubs enter at the 32-team stage · single-match knockout",
      entrantClubIds: entrantNames.map((name) => copaClubId.get(name)!),
      source: copaSource,
      verification: "verified",
      researchLevel: "draw-and-dates",
      knownEntrantCount: 116,
      missingData: [
        "The official 28 second-round pairings and match dates are imported. They are applied only when the simulated first-round winners match the 56 real-world qualifiers; otherwise this alternate timeline receives a generated draw.",
        "The round-of-32 draw is scheduled for 4 December 2026; its pairings and exact match dates are not yet available in this 3 December 2026 data snapshot.",
        "Later knockout-round dates remain provisional pending the complete 2026/27 RFEF calendar import."
      ],
      cupRules: {
        rounds: [
          { name: "Primera eliminatoria", dates: ["2026-10-27", "2026-10-28", "2026-10-29"] },
          { name: "Segunda eliminatoria", dates: copaSecondRoundDates },
          { name: "Dieciseisavos de final", dates: ["2027-01-06"] },
          { name: "Octavos de final", dates: ["2027-01-27"] },
          { name: "Cuartos de final", dates: ["2027-02-10"] },
          { name: "Semifinales", dates: ["2027-03-03"], secondLegDates: ["2027-03-10"], twoLegged: true },
          { name: "Final", dates: ["2027-04-24"] }
        ],
        entryRoundByClub,
        fixedPairingsByRound: {
          0: copaDelReyPairs.map(([home, away]) => [copaClubId.get(home)!, copaClubId.get(away)!] as [string, string]),
          1: copaSecondRoundPairs.map(([home, away]) => [copaClubId.get(home)!, copaClubId.get(away)!] as [string, string])
        },
        source: copaSource,
        winnerQualification: {
          competition: "uel",
          stage: "League phase",
          season: "2027/28",
          source: copaQualificationSource
        }
      }
    });
  }

  for (const { entry, isLower } of divisions) {
    const calendarType = calendarFor(entry, isLower);
    const season = seasonFor(calendarType);
    const dates = datesFor(calendarType);
    const formatProfile = getDomesticLeagueFormat(entry.associationId, entry.clubs.length, entry.tier);
    const legs = formatProfile?.regularLegs ?? options.legs;
    const hasSplitFormat = Boolean(formatProfile && formatProfile.splitGroupSizes.length > 0);
    const leagueId = `${entry.associationId}-tier-${entry.tier}-${slug(divisionName(entry))}`;
    const clubIds = entry.clubs.map((club) => club.id);

    leagues.push({
      id: leagueId,
      associationId: entry.associationId,
      name: divisionName(entry),
      tier: entry.tier,
      clubIds,
      legs,
      splitAfterRounds: hasSplitFormat ? ((clubIds.length % 2 === 0 ? clubIds.length - 1 : clubIds.length) * legs) : undefined,
      splitGroups: hasSplitFormat ? formatProfile?.splitGroupSizes.length : undefined,
      splitGroupSizes: hasSplitFormat ? formatProfile?.splitGroupSizes : undefined,
      splitGroupNames: hasSplitFormat ? formatProfile?.splitGroupNames : undefined,
      splitGroupLegs: hasSplitFormat ? formatProfile?.splitGroupLegs : undefined,
      splitPointsPolicy: hasSplitFormat ? formatProfile?.splitPointsPolicy : undefined,
      splitGroupPointsPolicies: hasSplitFormat ? formatProfile?.splitGroupPointsPolicies : undefined,
      splitGoalDifferencePolicy: hasSplitFormat ? formatProfile?.splitGoalDifferencePolicy : undefined,
      splitGroupHomeTargets: hasSplitFormat ? formatProfile?.splitGroupHomeTargets : undefined,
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
      verification: rosterIsVerified(entry) ? "verified" : "provisional",
      source: entry.sourceUrl,
      season,
      calendarType
    });

    for (const club of entry.clubs) {
      const existingCupClub = clubs.find((item) => item.id === club.id);
      if (existingCupClub) {
        // A Liechtenstein Cup entrant such as FC Vaduz can play in the
        // Swiss league pyramid. Keep its national identity while attaching
        // the real Swiss league affiliation to the same club record.
        existingCupClub.leagueId = leagueId;
        existingCupClub.cupOnly = undefined;
        Object.assign(existingCupClub, clubRatingFields(entry.associationId, club.name));
      } else {
        clubs.push({
          id: club.id,
          name: club.name,
          nation: entry.associationId,
          leagueId,
          ...clubRatingFields(entry.associationId, club.name)
        });
      }
    }
  }

  assertEveryAssociationHasACup(ASSOCIATIONS);
  const selectedCupRecords = [...new Set(options.associationIds)].map((associationId) => NATIONAL_CUP_BY_ASSOCIATION[associationId]);
  const provisionalCupAssociationIds: string[] = [];
  const missingCupData: string[] = [];

  for (const record of selectedCupRecords) {
    if (!record) continue;
    sourceByUrl.set(record.sourceUrl, {
      title: record.name + " · " + record.season + " research source",
      url: record.sourceUrl,
      accessed: top.generatedAt
    });
    const existingCupCompetitions = domesticCompetitions.filter((competition) =>
      competition.associationId === record.associationId && competition.kind === "cup"
    );
    if (existingCupCompetitions.length === 0) {
      domesticCompetitions.push({
        id: record.associationId + "-national-cup-" + slug(record.name) + "-" + slug(record.season),
        name: record.name,
        shortName: record.name,
        kind: "cup",
        associationId: record.associationId,
        season: record.season,
        calendarType: record.calendarType,
        format: record.knownEntrants
          ? record.name + " · " + record.knownEntrants + " entrants reported · entrant identities and official bracket still being imported"
          : record.name + " · competition identified · full entrant list and regulations are not yet loaded",
        entrantClubIds: [],
        verification: "provisional",
        source: record.sourceUrl,
        researchLevel: record.level,
        knownEntrantCount: record.knownEntrants,
        missingData: nationalCupDataGaps(record)
      });
    } else {
      for (const competition of existingCupCompetitions) {
        competition.researchLevel = record.level;
        competition.knownEntrantCount = competition.entrantClubIds.length || record.knownEntrants;
        competition.missingData = competition.id === "england-carabao-cup-2026-27"
          ? ["The later EFL draw is not yet restricted to the official northern/southern geographic sections."]
          : nationalCupDataGaps(record);
      }
    }
    if (record.level !== "complete-format" || record.missingData.length > 0) {
      provisionalCupAssociationIds.push(record.associationId);
    }
    for (const gap of nationalCupDataGaps(record)) {
      missingCupData.push(record.name + " (" + record.associationId + "): " + gap);
    }
  }

  // Any extra cup in a country (e.g. England's EFL Cup) receives its own
  // competition-specific caveat; it is not mistaken for the national cup record.
  for (const competition of domesticCompetitions) {
    if (competition.id === "england-carabao-cup-2026-27") {
      for (const gap of competition.missingData ?? []) {
        missingCupData.push(competition.name + ": " + gap);
      }
    }
  }

  const hasSplitSeason = leagues.some((league) => league.calendarType === "split-season") || domesticCompetitions.some((competition) => competition.calendarType === "split-season");
  const assumptions = [
    `${leagues.filter((league) => !league.splitGroups).length} unprofiled divisions use the selected ${options.legs}-meeting round-robin baseline; ${leagues.filter((league) => league.splitGroups).length} top flights use a researched country-specific phase profile where one is available.`,
    "Roster verification and league-format verification are separate. Only roster lists with official federation/league or official club-directory evidence are marked verified; aggregator-derived, secondary-only and calendar-with-secondary-roster lists remain provisional. Lower-division format rules and national promotion/relegation still need further verification.",
    "Divisions with a sourced country profile use its published season dates. Only unprofiled calendar-year divisions use the provisional 1 March 2026 to 30 November 2026 baseline, and only unprofiled split-season divisions use the provisional 1 August 2026 to 31 May 2027 baseline.",
    "Lower divisions inherit their association's top-flight calendar and season label where the lower-division catalogue does not specify one.",
    "Every one of the 55 UEFA associations has its real national cup identity represented. Where a fully sourced participant list and playable draw are not yet imported, the cup is represented as a named competition record with zero fabricated entrants rather than a synthetic bracket.",
    "National cup entrant eligibility, lower-tier qualifiers, regional sections and competition schedules are only playable where sourced and imported. Cup names and format research levels are not equivalent to a complete entrant database.",
    "Promotion and relegation remain unactivated in the initial catalogue draft.",
    includeLiechtensteinCup ? "Liechtenstein remains cup-only. Its 18 official cup entrants, including reserve sides, are loaded as distinct tournament entrants; sides without selected Swiss league rosters remain cup-only rather than receiving invented league affiliations." : "Liechtenstein remains cup-only; its official cup is included only when the Liechtenstein association is selected.",
    domesticCompetitions.some((competition) => competition.id === "england-carabao-cup-2026-27") ? "The 2026/27 Carabao Cup uses all 20 Premier League and 72 EFL clubs. The two published preliminary pairings are fixed; later draws are seeded generated draws. Regionalisation is approximated by the current general knockout draw and is not yet modelled in geographic North/South sections." : "The 2026/27 Carabao Cup is added only when England's Premier League, Championship, League One and League Two rosters are all selected."
  ];
  const missingCupNames = options.associationIds.filter((id) => !NATIONAL_CUP_BY_ASSOCIATION[id]);
  for (const id of missingCupNames) missingCupData.push(id + ": no national cup identity is registered.");
  const missingFormatData = leagues
    .filter((league) => !league.formatSource || league.formatVerification !== "verified")
    .map((league) => league.name + " (" + (ASSOCIATIONS.find((association) => association.id === league.associationId)?.name ?? league.associationId) + "): country-specific season dates, fixture pattern, split/tie-break rules and promotion/relegation are not all verified.");
  if (includeLiechtensteinCup) missingCupData.push("Liechtensteiner Cup: the 2026/27 final date is not yet published in the sourced catalogue.");
  else missingCupData.push("Liechtensteiner Cup: omitted because Liechtenstein was not selected (Liechtenstein has no domestic league).");
  const lowerCoverage = lower.coverage;
  const singleTierAssociations = lowerCoverage?.singleTierAssociations ?? ["gibraltar", "san-marino"];
  const cupOnlyAssociations = lowerCoverage?.cupOnlyAssociations ?? ["liechtenstein"];
  const multiTierAssociationCount = Math.max(0,
    (lowerCoverage?.leagueSystemAssociations ?? ASSOCIATIONS.length - cupOnlyAssociations.length) - singleTierAssociations.length);
  const associationsWithLowerRosters = lowerCoverage?.associationsWithAtLeastOneLowerDivisionRoster ??
    new Set(lowerEntries.map((entry) => entry.associationId)).size;
  const lowerAssociationsNotYetCatalogued = lowerCoverage?.associationsWithLowerTierStructuresNotYetCatalogued ??
    Math.max(0, multiTierAssociationCount - associationsWithLowerRosters);
  const lowerRosterCount = lowerCoverage?.lowerDivisionRosters ?? lowerEntries.length;
  const lowerClubIdentityCount = lowerCoverage?.lowerDivisionClubIdentities ??
    lowerEntries.reduce((sum, entry) => sum + entry.clubs.length, 0);
  const missingDivisionData = [
    `Lower-tier coverage: ${lowerRosterCount} lower-division rosters containing ${lowerClubIdentityCount} club identities are represented across ${associationsWithLowerRosters} of ${multiTierAssociationCount} multi-tier association systems; ${lowerAssociationsNotYetCatalogued} multi-tier systems still need their first lower-division roster imported. Represented systems may still have additional tiers missing.`,
    `The ${singleTierAssociations.length} single-tier men's league systems (${singleTierAssociations.join(", ")}) are intentionally excluded from missing-lower-tier counts. ${cupOnlyAssociations.join(", ")} is cup-only and has no domestic league.`,
    "Promotion/relegation, reserve-team and regional-pyramid membership need further federation-verified data."
  ];
  const missingDivisions = [...missingDivisionData];
  const missingUefaData = [
    "The 2027/28 access allocation is the base access list only. Three titleholder places and two European Performance Spots, plus their rebalancing, are not yet resolved for the unfinished 2026/27 season.",
    "The 2027/28 qualifying date windows in src/engine/uefaQualifying.ts are provisional planning dates, not confirmed UEFA match dates.",
    "UEFA qualifying draws use current simulator club ratings as a stand-in for official UEFA club coefficients; complete historical club coefficients and seeding pots are not loaded.",
    "The 36-club league-phase opponent schedule is a generated eight-match skeleton. Official pot allocation, association restrictions and the UEFA same-country draw constraints are not fully reproduced.",
    "League-phase standings, the 9–24 knockout play-off draw, round-of-16 through final bracket progression and all cross-competition elimination routes are not fully simulated.",
    "Aggregate ties use a deterministic shoot-out placeholder when level; extra time and event-by-event penalty shoot-outs are not simulated."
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
    coverage: {
      complete: false,
      missingDivisions,
      missingCups: missingCupData,
      missingFormats: missingFormatData,
      missingUefa: missingUefaData
    },
    assumptions
  };
}
