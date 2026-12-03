import type { SplitGoalDifferencePolicy, SplitPointsPolicy } from "../domain/types";

export interface DomesticLeagueFormatProfile {
  associationId: string;
  expectedTeams: number;
  tier?: number;
  calendarType?: "calendar-year" | "split-season";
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
  bulgaria: "https://bfunion.bg/uploads/2026-06-24/naredba-za-parvenstavata-26-27.pdf",
  czechia: "https://www.chanceliga.cz/text/122-",
  denmark: "https://www.superliga.dk/datoplaner",
  romania: "https://superbet.ro/wiki/ghid-complet-superliga",
  scotland: "https://spfl.co.uk/league/premiership/table",
  switzerland: "https://www.sfl-org.ch/fileadmin/user_upload/www.sfl.ch/Downloads/Reglemente_de/statuten_spielbetrieb/SFL_Reglement_Spielbetrieb_01-07-2024.pdf",
  france: "https://ligue1.com/en/articles/l1_article_5292-the-2026-27-ligue-1-mcdonald-s-calendar-is-released",
  portugal: "https://www.ligaportugal.pt/backoffice/assets/LP_Betclic2026_27_c30243d58d.pdf",
  turkiye: "https://www.tff.org/Resources/TFF/Documents/STATULER/2026-2027/2026-2027-sezonu-super-lig-musabakalari-statusu.pdf",
  cyprus: "https://www.cfa.com.cy/images/DownloadsGr/%CE%A0%CF%81%CE%BF%CE%BA%CE%AE%CF%81%CF%85%CE%BE%CE%B7%20Cyprus%20League%20by%20Stoiximan.pdf",
  greece: "https://www.foxbet.gr/338995/protathlima-elladas-stoiximan-super-league-2026-27",
  wales: "https://faw.cymru/cymru-leagues/news/the-new-structure-how-the-novira-cymru-premier-will-work/",
  finland: "https://www.veikkausliiga.com/veikkausliiga/sarjajarjestelma",
  northernIreland: "https://www.nifootballleague.com/media/21845/nifl-premiership-rules-regulations-2026-27.pdf",
  sweden: "https://www.svenskfotboll.se/nyheter/serier/2025/12/spelordning-allsvenskan-2026/",
  norway: "https://www.fotball.no/turneringer/eliteserien/2025/slik-spilles-eliteserien-2026/",
  england: "https://www.premierleague.com/en/news/4675097",
  belgium: "https://www.proleague.be/nieuws/kalender-2026-2027-club-brugge-opent-tegen-kv-kortrijk-eerste-super-sunday-al-op-speeldag-4",
  netherlands: "https://www.knvb.nl/competities/competitiezaken/competitiemodel",
  netherlandsCalendar: "https://eredivisie.nl/nieuws/speeldagenkalender-betaald-voetbal-seizoen-2026-27-vastgesteld/",
  poland: "https://ekstraklasa.org/aktualnosci/ramowy-terminarz-pko-bank-polski-ekstraklasy-na-sezon-2026-27/",
  croatia: "https://hns.family/files/documents/33080/Propozicije%20natjecanja%20SuperSport%20HNL%2026-27.pdf",
  serbia: "https://fss.rs/branko-radujko-generalni-sekretar-fss-o-promeni-formata-takmicenja-i-dolasku-inostranog-strucnjaka-na-celo-sudijske-komisije/?script=lat",
  serbiaCalendar: "https://fss.rs/super-liga-pocinje-18-jula-jesenji-deo-zavrsava-6-decembra-nastavak-6-februara-kraj-takmicarske-godine-16-maja/?script=lat",
  germany: "https://www.bundesliga.com/en/bundesliga/news/2026-27-season-fixture-schedules-37671",
  italy: "https://en.legaseriea.it/serie-a/news/looking-forward-to-the-2026-27-serie-a-fixture-list",
  spainLaLiga: "https://www.laliga.com/calendar-2026-2027/laliga-easports",
  spainSegunda: "https://www.laliga.com/calendar-2026-2027/laliga-hypermotion"
};

export const DOMESTIC_LEAGUE_FORMATS: DomesticLeagueFormatProfile[] = [
  {
    associationId: "belgium", expectedTeams: 18, tier: 1, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-07", seasonEnd: "2027-05-21",
    formatVerification: "verified", formatSource: sources.belgium,
    notes: ["The 2026/27 Jupiler Pro League returns to a single 18-club league with 34 matchdays and no championship or relegation play-offs", "The official opening fixture is on 7 August 2026 and the final round is scheduled for the weekend of 21 May 2027", "The bottom two clubs are directly relegated; exact matchday dates are subject to calendar updates"]
  },
  {
    associationId: "netherlands", expectedTeams: 18, tier: 1, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-07", seasonEnd: "2027-05-23",
    formatVerification: "verified", formatSource: sources.netherlands,
    notes: ["The KNVB confirms an 18-team Eredivisie; the normal one-home/one-away league format produces 34 matchdays", "The official 2026/27 calendar starts on 7–9 August 2026 and the last round is scheduled for 23 May 2027", "The European qualification play-off and the 16th-place relegation play-off are separate post-season competitions and are not yet generated by the league engine", "Calendar source: " + sources.netherlandsCalendar]
  },
  {
    associationId: "poland", expectedTeams: 18, tier: 1, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-07-24", seasonEnd: "2027-05-22",
    formatVerification: "verified", formatSource: sources.poland,
    notes: ["The PZPN's 2026/27 regulation places 18 clubs in one Ekstraklasa group and each pair meets home and away (34 matchdays)", "The official season calendar opens on 24–26 July 2026 and the final round is 22 May 2027", "The official schedule includes 18 autumn rounds, a winter break and 16 spring rounds; the engine currently creates its own pairings rather than importing the official matchday list"]
  },
  {
    associationId: "croatia", expectedTeams: 10, tier: 1, regularLegs: 4,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-07-31", seasonEnd: "2027-05-23",
    formatVerification: "verified", formatSource: sources.croatia,
    notes: ["HNS 2026/27 regulations list ten participating clubs and require a four-cycle league format (9 + 9 + 9 + 9 = 36 rounds)", "The official season begins on 31 July 2026 and ends on 23 May 2027", "The ten participating clubs in the federation regulations match the catalogue identities; the fixture engine now supports four meetings per opponent"]
  },
  {
    associationId: "serbia", expectedTeams: 16, tier: 2, regularLegs: 2,
    splitGroupSizes: [6, 10], splitGroupNames: ["Promotion play-off", "Relegation play-out"],
    splitGroupLegs: [1, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "provisional", formatSource: "https://fss.rs/wp-content/uploads/2019/07/Odluka-o-planu-reorganizacije-sistema-takmicenja-FSS.pdf",
    notes: [
      "The FSS restructuring decision states that the 16-club Prva Liga plays a 30-round double round robin before splitting into a six-club promotion play-off and ten-club relegation play-out; each group then plays one single round robin.",
      "The top two play-off clubs are promoted to the SuperLiga; the bottom six play-out clubs are relegated to the Srpske lige.",
      "The split and match counts are sourced from the FSS decision. Full points-carry and phase tie-break wording still needs confirmation from the current-season competition regulations, so the format profile remains provisional."
    ]
  },
  {
    associationId: "serbia", expectedTeams: 14, tier: 1, regularLegs: 2,
    splitGroupSizes: [6, 8], splitGroupNames: ["Championship play-off", "Relegation play-out"],
    splitGroupLegs: [1, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-07-18", seasonEnd: "2027-05-16",
    formatVerification: "provisional", formatSource: sources.serbia,
    notes: ["The 2026/27 transitional season has 14 clubs: 26 double-round-robin matchdays, then a six-team single-round championship group and an eight-team single-round relegation group (31 or 33 total matches per club)", "The FSS calendar sets the opening date as 18 July 2026 and the season end as 16 May 2027; calendar source: " + sources.serbiaCalendar, "The detailed rulebook's exact points-carry/tie-break mechanics and the post-season European play-off are not yet fully modelled; the profile is intentionally provisional until those are verified"]
  },
  {
    associationId: "england", expectedTeams: 20, tier: 1, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-21", seasonEnd: "2027-05-30",
    formatVerification: "verified", formatSource: sources.england,
    notes: ["The Premier League has 20 clubs, 38 matchdays and 380 fixtures", "The official 2026/27 fixture release begins on 21 August 2026 and schedules the final matchday for 30 May 2027", "The published fixture list contains all pairings; exact kick-off dates remain subject to broadcaster and competition changes"]
  },
  {
    associationId: "germany", expectedTeams: 18, tier: 1, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-28", seasonEnd: "2027-05-22",
    formatVerification: "verified", formatSource: sources.germany,
    notes: ["The Bundesliga has 18 clubs and 34 matchdays (double round robin)", "The official 2026/27 schedule starts on 28 August 2026 and ends on 22 May 2027", "The DFL publishes the full opponent schedule and confirms exact kick-off times progressively"]
  },
  {
    associationId: "italy", expectedTeams: 20, tier: 1, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-22", seasonEnd: "2027-05-30",
    formatVerification: "verified", formatSource: sources.italy,
    notes: ["Serie A has 20 clubs, 38 matchdays and 380 fixtures", "The official 2026/27 calendar starts on the weekend of 22–23 August 2026 and ends on 29–30 May 2027", "The league uses a home-and-away double round robin; the published calendar has specific midweek rounds and scheduling breaks"]
  },
  {
    associationId: "spain", expectedTeams: 20, tier: 1, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-15", seasonEnd: "2027-05-30",
    formatVerification: "verified", formatSource: sources.spainLaLiga,
    notes: ["LALIGA EA SPORTS has 20 clubs, 38 matchdays and 380 fixtures", "The official 2026/27 calendar begins on 15 August 2026 and schedules matchday 38 for 30 May 2027", "The imported schedule is currently represented by the league engine's double round-robin generator; exact published home/away pairings are not yet loaded into league fixtures"]
  },
  {
    associationId: "spain", expectedTeams: 22, tier: 2, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-16", seasonEnd: "2027-06-20",
    formatVerification: "verified", formatSource: sources.spainSegunda,
    notes: ["LALIGA HYPERMOTION has 22 clubs and a 42-match double round robin", "The official 2026/27 calendar begins on 16 August 2026; matchday 42 is scheduled for 6 June 2027", "The calendar reserves matchdays 43–46 for the promotion play-off, but that multi-leg promotion bracket is not yet implemented in the simulator"]
  },
  {
    associationId: "spain", expectedTeams: 18, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-09-06", seasonEnd: "2027-05-09",
    formatVerification: "verified", formatSource: "https://rfef.es/sites/default/files/segunda_federacion_grupo_i.pdf",
    notes: ["The five 2026/27 Segunda Federación groups are each 18 clubs and 34 matchdays", "The RFEF group calendars were published on 14 August 2026; matchday 1 is 6 September 2026 and matchday 34 is 9 May 2027", "Each group is a separate geographic 18-team double round robin; the current data pack stores each group as its own tier-four league", "The multi-stage promotion play-offs and lower-tier N3 access/relegation routes are not yet modelled"]
  },

  {
    associationId: "france", expectedTeams: 18, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-21", seasonEnd: "2027-05-29",
    formatVerification: "verified", formatSource: sources.france,
    notes: ["Ligue 1 has 18 clubs and plays a double round robin (34 matchdays)", "The official 2026/27 calendar starts on 21 August 2026 and ends on 29 May 2027", "The 16th-placed club enters a two-leg promotion/relegation play-off against the Ligue 2 play-off winner", "The play-off tie is not yet represented in the league engine"]
  },
  {
    associationId: "portugal", expectedTeams: 18, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-09", seasonEnd: "2027-05-16",
    formatVerification: "verified", formatSource: sources.portugal,
    notes: ["Primeira Liga has 18 clubs and 34 matchdays (double round robin)", "The official 2026/27 match calendar starts 9 August 2026 and schedules matchday 34 for 16 May 2027", "The relegation play-off and European qualification place allocation are not yet implemented"]
  },
  {
    associationId: "turkiye", expectedTeams: 18, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-08-14", seasonEnd: "2027-05-23",
    formatVerification: "verified", formatSource: sources.turkiye,
    notes: ["The TFF 2026/27 competition statute specifies 18 clubs in a double round robin (34 matches)", "The bottom three clubs are relegated to the TFF 1. Lig", "Published 2026/27 fixture coverage gives an opening weekend of 14–17 August 2026 and a 23 May 2027 season finish", "The source statute is primary; the exact calendar dates are corroborated by the published fixture announcement"]
  },
  {
    associationId: "wales", expectedTeams: 16, regularLegs: 2,
    splitGroupSizes: [6, 4, 6], splitGroupNames: ["Championship Conference", "Play-Off Conference", "Relegation Conference"],
    splitGroupLegs: [1, 1, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "verified", formatSource: sources.wales,
    notes: ["The 16 clubs play a 30-match double round robin before the split", "The top six play five further matches, places 7–10 play three, and the bottom six play five", "All first-phase points carry into the final groups", "The two bottom clubs are relegated and 14th enters a relegation play-off; the separate end-of-season European play-off is not yet implemented"]
  },
  {
    associationId: "finland", expectedTeams: 12, calendarType: "calendar-year", regularLegs: 2,
    splitGroupSizes: [6, 6], splitGroupNames: ["Championship Series", "Qualification Series"],
    splitGroupLegs: [2, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-04-04", seasonEnd: "2026-11-08",
    formatVerification: "verified", formatSource: sources.finland,
    notes: ["The 12 clubs play a 22-match double round robin", "The top six play a further double round robin (10 matches); the bottom six play a single round robin (five matches)", "Regular-season points and goals carry into the continuation groups unchanged", "The 11th-placed club enters a promotion/relegation tie and 12th is relegated; those lower-division routes are not yet simulated"]
  },
  {
    associationId: "northern-ireland", expectedTeams: 12, regularLegs: 3,
    splitGroupSizes: [6, 6], splitGroupNames: ["Section A", "Section B"],
    splitGroupLegs: [1, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "verified", formatSource: sources.northernIreland,
    notes: ["The 12 clubs play each opponent three times (33 matches)", "After matchday 33 the table splits into positions 1–6 and 7–12; each section plays every opponent once more (five matches)", "All first-phase points carry forward", "The NIFL rules also include a post-season European play-off involving 3rd–7th and the League Cup winner; that separate competition and its conditional bracket are not yet modelled"]
  },
  {
    associationId: "sweden", expectedTeams: 16, calendarType: "calendar-year", regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-04-04", seasonEnd: "2026-11-29",
    formatVerification: "verified", formatSource: sources.sweden,
    notes: ["Allsvenskan is a single 16-team table", "Each club plays every opponent home and away (30 rounds)", "The 2026 season starts 4–6 April and finishes 29 November", "Promotion/relegation places are determined in the national pyramid; they are not yet simulated"]
  },
  {
    associationId: "norway", expectedTeams: 16, calendarType: "calendar-year", regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    seasonStart: "2026-03-14", seasonEnd: "2026-12-06",
    formatVerification: "verified", formatSource: sources.norway,
    notes: ["Eliteserien is a single 16-team table", "Each club plays every opponent home and away (30 rounds)", "The published 2026 schedule opens 14–15 March and its final round is 6 December", "The 2026 season calendar is independent of autumn-to-spring leagues; promotion/relegation routes are not yet simulated"]
  },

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
    associationId: "bulgaria", expectedTeams: 18, tier: 2, regularLegs: 2,
    splitGroupSizes: [], splitGroupNames: [], splitGroupLegs: [],
    splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "verified", formatSource: sources.bulgaria,
    notes: ["The BFU 2026/27 regulation lists 18 clubs in the Second Professional League", "Article 2(2) applies the default home-and-away round-robin system in an autumn–spring season to leagues without a separately specified split; this yields 34 matches per club", "The 18 club identities in the current roster are sourced from an API-Football-powered secondary listing and remain explicitly provisional pending a full BFU entrant list"]
  },
  {
    associationId: "bulgaria", expectedTeams: 14, regularLegs: 2,
    splitGroupSizes: [4, 4, 6], splitGroupNames: ["Championship group", "European play-off group", "Relegation group"],
    splitGroupLegs: [2, 2, 1], splitPointsPolicy: "carry", splitGoalDifferencePolicy: "carry",
    formatVerification: "verified", formatSource: sources.bulgaria,
    splitGroupHomeTargets: [[], [], [3, 3, 3, 2, 2, 2]],
    notes: ["The BFU 2026/27 Article 2 regulation confirms a 26-round home-and-away regular phase for all 14 clubs", "Places 1–4 and 5–8 each play a second home-and-away cycle (six matches); places 9–14 play one single round (five matches)", "Full first-phase points carry into all three continuation groups", "The official rule explicitly allocates three home games to original places 9–11 and two to places 12–14 in the bottom group", "The final standings within the bottom group map directly to final league places 9–14; 12th and 13th enter relegation play-offs"]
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

export function getDomesticLeagueFormat(associationId: string, teamCount: number, tier?: number): DomesticLeagueFormatProfile | undefined {
  return DOMESTIC_LEAGUE_FORMATS.find((profile) =>
    profile.associationId === associationId && profile.expectedTeams === teamCount &&
    (profile.tier === undefined || profile.tier === tier)
  );
}
