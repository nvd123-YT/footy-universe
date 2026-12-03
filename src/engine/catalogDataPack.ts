import topFlightCatalog from "../../data/catalog/top-flight-rosters-2026.json";
import lowerDivisionCatalog from "../../data/catalog/lower-division-rosters-2026.json";
import liechtensteinCupCatalog from "../../data/catalog/liechtenstein-cup-2026-27.json";
import type { ClubDataEntry, CompetitionDataEntry, CupRulesDefinition, LeagueDataEntry, WorldDataPack } from "../domain/types";
import { getDomesticLeagueFormat } from "../data/domesticLeagueFormats";
import { ASSOCIATIONS } from "../data/associations";
import { getUefaAssociationRoutes, UEFA_REGULATION_SOURCES } from "../data/uefaAccessList2027_28";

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
  nationalCupCount: number;
  provisionalCupCount: number;
  provisionalCupAssociationIds: string[];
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
      : 0,
    nationalCupCount: options.associationIds.length,
    provisionalCupCount: options.associationIds.filter((id) => !["england", "germany", "italy", "liechtenstein"].includes(id)).length,
    provisionalCupAssociationIds: options.associationIds.filter((id) => !["england", "germany", "italy", "liechtenstein"].includes(id))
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
    "Catania": "Catania"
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
    clubs.push({
      id, name: catalogueClub?.name ?? canonicalName, nation: associationId,
      leagueId: "", cupOnly: true
    });
    return id;
  }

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

  const cupRoundDates = (calendarType: "calendar-year" | "split-season", roundIndex: number): string[] => {
    const splitDates = [
      ["2026-10-03"], ["2026-11-07"], ["2026-12-12"], ["2027-02-06"],
      ["2027-03-13"], ["2027-04-17"], ["2027-05-22"]
    ];
    const calendarDates = [
      ["2026-06-27"], ["2026-07-25"], ["2026-08-22"], ["2026-09-19"],
      ["2026-10-10"], ["2026-10-31"], ["2026-11-21"]
    ];
    return (calendarType === "calendar-year" ? calendarDates : splitDates)[roundIndex] ?? ["2027-05-22"];
  };
  const genericRoundName = (clubsRemaining: number, roundIndex: number, finalIndex: number): string => {
    if (roundIndex === 0) return "Preliminary round";
    if (roundIndex === finalIndex) return "Final";
    if (clubsRemaining === 4) return "Semi-finals";
    if (clubsRemaining === 8) return "Quarter-finals";
    return "Round of " + clubsRemaining;
  };
  const bespokeCupAssociations = new Set(domesticCompetitions
    .filter((competition) => competition.kind === "cup")
    .map((competition) => competition.associationId));
  const provisionalCupAssociationIds: string[] = [];
  const associationsWithoutCup: string[] = [];

  for (const associationId of [...new Set(options.associationIds)]) {
    if (bespokeCupAssociations.has(associationId)) continue;
    const associationClubs = clubs.filter((club) => club.nation === associationId)
      .sort((a, b) => a.tier - b.tier || b.reputation - a.reputation || a.name.localeCompare(b.name));
    if (associationClubs.length < 2) {
      associationsWithoutCup.push(associationId);
      continue;
    }
    let bracketSize = 1;
    while (bracketSize < associationClubs.length) bracketSize *= 2;
    const roundCount = Math.log2(bracketSize);
    const initialActiveCount = roundCount === 1 ? associationClubs.length : 2 * (associationClubs.length - bracketSize / 2);
    const entryRoundByClub: Record<string, number> = {};
    const byeCount = associationClubs.length - initialActiveCount;
    associationClubs.forEach((club, index) => {
      entryRoundByClub[club.id] = index < byeCount ? 1 : 0;
    });
    const rounds = Array.from({ length: roundCount }, (_, index) => {
      const clubsRemaining = bracketSize / (2 ** index);
      return {
        name: genericRoundName(clubsRemaining, index, roundCount - 1),
        dates: cupRoundDates(
          leagues.find((league) => league.associationId === associationId)?.calendarType ?? "split-season",
          index
        )
      };
    });
    const route = getUefaAssociationRoutes(associationId).find((item) => item.sourceSelector === "cup-winner");
    const regulationByCode = route?.competition === "ucl" ? UEFA_REGULATION_SOURCES[0]
      : route?.competition === "uel" ? UEFA_REGULATION_SOURCES[1]
      : route?.competition === "uecl" ? UEFA_REGULATION_SOURCES[2] : undefined;
    const associationName = ASSOCIATIONS.find((association) => association.id === associationId)?.name ?? associationId;
    domesticCompetitions.push({
      id: associationId + "-national-cup-2026-27",
      name: associationName + " National Cup",
      shortName: "National Cup",
      kind: "cup",
      associationId,
      season: leagues.find((league) => league.associationId === associationId)?.season ?? "2026/27",
      calendarType: leagues.find((league) => league.associationId === associationId)?.calendarType ?? "split-season",
      format: associationClubs.length + " loaded clubs · provisional single-match knockout · unverified entry eligibility and dates",
      entrantClubIds: associationClubs.map((club) => club.id),
      verification: "provisional",
      cupRules: {
        rounds,
        entryRoundByClub,
        winnerQualification: route && regulationByCode ? {
          competition: route.competition,
          stage: route.entryStage === "league-phase" ? "League phase" :
            route.entryStage === "play-offs" ? "Play-offs" : (route.entryRound ?? "Qualifying"),
          season: "2027/28",
          source: regulationByCode
        } : undefined
      }
    });
    provisionalCupAssociationIds.push(associationId);
  }

  const hasSplitSeason = leagues.some((league) => league.calendarType === "split-season") || domesticCompetitions.some((competition) => competition.calendarType === "split-season");
  const assumptions = [
    `${leagues.filter((league) => !league.splitGroups).length} unprofiled divisions use the selected ${options.legs}-meeting round-robin baseline; ${leagues.filter((league) => league.splitGroups).length} top flights use a researched country-specific phase profile where one is available.`,
    "Every generated league roster remains provisional. Where a country-specific format profile exists, its sourced split, per-group points policy and home allocation are applied; only profiles explicitly marked verified are presented as verified format rules. Lower-division formats and national promotion/relegation remain unverified.",
    "Calendar-year divisions use a provisional 1 March 2026 to 30 November 2026 season window; split-season divisions use 1 August 2026 to 31 May 2027.",
    "Lower divisions inherit their association's top-flight calendar and season label where the lower-division catalogue does not specify one.",
    "Every selected UEFA association has a national cup in the world. England, Germany, Italy and Liechtenstein use their specifically researched 2026/27 cup structures. The remaining national cups are provisional brackets built from the selected association's loaded clubs; official entrant eligibility, qualifying rounds, regionalisation and dates are not yet verified.",
    "National cup entrants are limited to clubs present in the selected top-flight and optional lower-division catalogues. Clubs from unlisted divisions and non-league qualifying rounds are absent until those rosters are researched.",
    "Promotion and relegation remain unactivated in the initial catalogue draft.",
    includeLiechtensteinCup ? "Liechtenstein remains cup-only. Its 18 official cup entrants, including reserve sides, are loaded as distinct tournament entrants; sides without selected Swiss league rosters remain cup-only rather than receiving invented league affiliations." : "Liechtenstein remains cup-only; its official cup is included only when the Liechtenstein association is selected.",
    domesticCompetitions.some((competition) => competition.id === "england-carabao-cup-2026-27") ? "The 2026/27 Carabao Cup uses all 20 Premier League and 72 EFL clubs. The two published preliminary pairings are fixed; later draws are seeded generated draws. Regionalisation is approximated by the current general knockout draw and is not yet modelled in geographic North/South sections." : "The 2026/27 Carabao Cup is added only when England's Premier League, Championship, League One and League Two rosters are all selected."
  ];
  const provisionalCupNames = provisionalCupAssociationIds.map((id) =>
    ASSOCIATIONS.find((association) => association.id === id)?.name ?? id
  );
  const missingCupData = [
    ...provisionalCupNames.map((name) => name + ": official 2026/27 cup name, qualifying entrants, eligibility, round rules and dates are not sourced; provisional cup currently contains only loaded catalogue clubs."),
    ...associationsWithoutCup.map((id) => (ASSOCIATIONS.find((association) => association.id === id)?.name ?? id) + ": no cup could be generated because fewer than two clubs are loaded.")
  ];
  const missingFormatData = leagues
    .filter((league) => !league.splitGroups)
    .map((league) => league.name + " (" + (ASSOCIATIONS.find((association) => association.id === league.associationId)?.name ?? league.associationId) + "): country-specific season dates, format and promotion/relegation are not fully verified.");
  const missingDivisionData = [
    "Lower divisions are incomplete in most associations; the optional catalogue currently contains 40 selected divisions and is not a complete European pyramid.",
    "Promotion/relegation, reserve-team and regional-pyramid membership need further federation-verified data."
  ];
  const missingDivisions = [
    ...missingDivisionData,
    ...missingFormatData,
    ...missingCupData,
    ...(includeLiechtensteinCup ? ["Liechtenstein Cup final date is not yet published in the sourced catalogue."] : ["Liechtenstein Cup is included only when Liechtenstein is selected."])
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
      missingFormats: missingFormatData
    },
    assumptions
  };
}
