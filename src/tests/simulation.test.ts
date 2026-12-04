import { describe, expect, it } from "vitest";
import type { Club, WorldDataPack } from "../domain/types";
import { ASSOCIATIONS } from "../data/associations";
import { NATION_NAME_POOLS, createFullName } from "../data/namePools";
import { UEFA_FORMATS, UEFA_QUALIFYING_TRANSFERS } from "../data/uefaFormats";
import { generateRoundRobinFixtures, generateSeededKnockoutRound } from "../engine/fixtures";
import { getClubEloRecord, clubRatingFromElo } from "../data/clubEloRatings";
import { HOME_ADVANTAGE_RATING_POINTS } from "../engine/match";
import { DOMESTIC_LEAGUE_FORMATS } from "../data/domesticLeagueFormats";
import { generateUefaLeaguePhase } from "../engine/uefaDraw";
import { advanceOneDay, beginCalendarYearSeason, createEmptyWorld, createWorldFromDataPack, getLeagueTable, importWorld, startWatchingMatch, advanceWatchedMatch, validateDataPack, resolveDomesticUefaQualifications } from "../engine/world";
import { simulateMatch } from "../engine/match";
import { advanceSeasonLifecycle } from "../engine/lifecycle";
import { calculateAssociationSeasonCoefficient, calculateFiveYearAssociationCoefficient, compareAssociationCoefficients, getUefaLeaguePhasePositionBonus, getUefaMatchPoints, getUefaProgressionBonus, rankAssociationCoefficients } from "../engine/coefficients";
import { CATALOG_ASSOCIATION_IDS, createCatalogDataPack, summarizeCatalogSelection } from "../engine/catalogDataPack";
import { getUefaAssociationRoutes, UEFA_ACCESS_LIST_2027_28 } from "../data/uefaAccessList2027_28";
import { scheduleUefaQualifyingDraws, progressUefaQualifying } from "../engine/uefaQualifying";
import { NATIONAL_CUP_BY_ASSOCIATION, NATIONAL_CUP_RESEARCH, assertEveryAssociationHasACup } from "../data/nationalCupResearch";

function europeanPremierLeagueClubNames(world: ReturnType<typeof createWorldFromDataPack>, clubs: Set<string>): boolean {
  const names = new Set([...clubs].map((id) => world.clubs.find((club) => club.id === id)?.name));
  return ["Arsenal", "Manchester City", "Manchester United", "Aston Villa", "Liverpool",
    "AFC Bournemouth", "Sunderland", "Crystal Palace", "Brighton & Hove Albion"]
    .every((name) => names.has(name));
}

function makePack(): WorldDataPack {
  const clubIds = ["real-club-a", "real-club-b", "real-club-c", "real-club-d"];
  return {
    kind: "footy-universe-data-pack", schemaVersion: 1, season: "2026/27", seed: 77,
    sourceManifest: [{ title: "Unit test fixture data", url: "https://example.invalid/source", accessed: "2026-12-02", license: "Test-only" }],
    clubs: clubIds.map((id, index) => ({
      id, name: `Test Association Club ${index + 1}`, nation: "england",
      leagueId: "test-league", baseRating: 60 + index
    })),
    leagues: [{
      id: "test-league", associationId: "england", name: "Test league definition",
      tier: 1, clubIds, legs: 2, seasonStart: "2026-08-01", seasonEnd: "2027-05-31",
      verification: "provisional", source: "https://example.invalid/rules",
      promotionPlaces: 0, relegationPlaces: 0
    }]
  };
}
function makeClub(id: string, rating: number, nation = "england"): Club {
  return {
    id, name: id, shortName: id, nation, city: "", leagueId: "uefa-test", tier: 1,
    baseRating: rating, currentRating: rating, reputation: rating, stadium: "", foundedYear: 0,
    seasonStats: { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 }, history: []
  };
}

describe("European catalogue world builder", () => {
  it("uses sourced ClubElo ratings for clubs behind the original rating-order complaints", () => {
    expect(getClubEloRecord("scotland", "Rangers")?.elo).toBe(1638);
    expect(getClubEloRecord("scotland", "Hibernian")?.elo).toBe(1473);
    expect(getClubEloRecord("czechia", "AC Sparta Praha")?.elo).toBe(1635);
    expect(getClubEloRecord("serbia", "Red Star Belgrade")?.elo).toBe(1672);
    expect(clubRatingFromElo(1638)).toBe(64);
    expect(clubRatingFromElo(1473)).toBe(50);
    expect(clubRatingFromElo(1635)).toBe(64);
    expect(clubRatingFromElo(1672)).toBe(67);
  });

  it("carries sourced ClubElo ratings and provenance into generated worlds", () => {
    const pack = createCatalogDataPack({
      associationIds: ["scotland", "czechia", "serbia"], includeLowerDivisions: false, legs: 2
    });
    const world = createWorldFromDataPack(pack, 991);
    const find = (id: string) => world.clubs.find((club) => club.id === id)!;
    expect(find("scotland-rangers")).toMatchObject({
      eloRating: 1638, eloAsOf: "2026-12-04", ratingSource: "ClubElo"
    });
    expect(find("scotland-hibernian").baseRating).toBe(50);
    expect(find("czechia-ac-sparta-praha").baseRating).toBe(64);
    expect(find("serbia-red-star-belgrade").baseRating).toBe(67);
  });

  it("rates Romanian clubs individually instead of assigning them an inflated generic European prior", () => {
    const pack = createCatalogDataPack({ associationIds: ["romania"], includeLowerDivisions: false, legs: 2 });
    const world = createWorldFromDataPack(pack, 992);
    const arges = world.clubs.find((club) => club.id === "romania-fc-arges")!;
    expect(arges).toMatchObject({
      eloRating: 1435, eloAsOf: "2026-12-04", ratingSource: "ClubElo"
    });
    expect(arges.baseRating).toBe(47);
  });


  it("keeps official roster verification separate from competition-format confidence", () => {
    const pack = createCatalogDataPack({
      associationIds: ["england", "gibraltar", "san-marino", "italy", "armenia", "faroe-islands", "iceland"],
      includeLowerDivisions: true,
      legs: 2
    });
    const league = (associationId: string, tier = 1) =>
      pack.leagues.find((item) => item.associationId === associationId && item.tier === tier);
    expect(league("england")?.verification).toBe("verified");
    expect(league("gibraltar")?.verification).toBe("verified");
    expect(league("san-marino")?.verification).toBe("verified");
    expect(league("italy")?.verification).toBe("verified");
    expect(league("faroe-islands")?.verification).toBe("verified");
    expect(league("iceland")?.verification).toBe("verified");
    expect(league("armenia")?.verification).toBe("provisional");
    expect(league("italy", 4)?.verification).toBe("verified");
    expect(pack.coverage?.missingDivisions?.some((item) => item.includes("gibraltar, san-marino"))).toBe(true);
  });

  it("records the Finnish Cup's sourced scale without inventing its 417 entrants", () => {
    const pack = createCatalogDataPack({ associationIds: ["finland"], includeLowerDivisions: false, legs: 2 });
    const cup = pack.domesticCompetitions?.find((item) => item.associationId === "finland");
    expect(cup?.name).toBe("Suomen Cup");
    expect(cup?.researchLevel).toBe("draw-and-dates");
    expect(cup?.knownEntrantCount).toBe(417);
    expect(cup?.entrantClubIds).toEqual([]);
    expect(cup?.missingData?.some((gap) => gap.includes("417-team"))).toBe(true);
  });

  it("summarizes the published catalogue coverage without fabricating clubs", () => {
    const summary = summarizeCatalogSelection({
      associationIds: [...CATALOG_ASSOCIATION_IDS, "liechtenstein"],
      includeLowerDivisions: true,
      legs: 2
    });
    expect(CATALOG_ASSOCIATION_IDS).toHaveLength(54);
    expect(summary.associationCount).toBe(55);
    expect(summary.topFlightCount).toBe(54);
    expect(summary.lowerDivisionCount).toBe(50);
    expect(summary.topFlightClubCount).toBe(737);
    expect(summary.lowerDivisionClubCount).toBe(916);
    expect(summary.verifiedLeagues).toBe(62);
    expect(summary.multiTierAssociationCount).toBe(52);
    expect(summary.singleTierAssociationCount).toBe(2);
    expect(summary.cupOnlyAssociationCount).toBe(1);
    expect(summary.associationsWithLowerRosters).toBe(17);
    expect(summary.lowerAssociationsNotYetCatalogued).toBe(35);
    expect(summary.provisionalLeagues).toBe(42);
    expect(summary.clubCount).toBe(1670);
    expect(summary.formatAuditRows).toHaveLength(104);
    expect(summary.verifiedFormatDivisions).toBe(33);
    expect(summary.provisionalFormatDivisions).toBe(6);
    expect(summary.unprofiledFormatDivisions).toBe(65);
    expect(summary.formatAuditRows.filter((row) => row.status === "unprofiled")).toHaveLength(65);
    expect(summary.formatAuditRows.find((row) => row.associationId === "bulgaria" && row.tier === 1)?.status).toBe("verified");
    expect(summary.formatAuditRows.find((row) => row.associationId === "bulgaria" && row.tier === 2)?.status).toBe("verified");
    expect(summary.formatAuditRows.find((row) => row.associationId === "bulgaria" && row.tier === 2)?.clubCount).toBe(18);
    for (const associationId of ["belgium", "croatia", "netherlands", "poland"]) {
      expect(summary.formatAuditRows.find((row) => row.associationId === associationId && row.tier === 1)?.status).toBe("verified");
    }
    expect(summary.formatAuditRows.find((row) => row.associationId === "serbia" && row.tier === 1)?.status).toBe("provisional");
    expect(summary.formatAuditRows.find((row) => row.associationId === "england" && row.tier === 1)?.status).toBe("verified");
    expect(summary.formatAuditRows.find((row) => row.associationId === "germany" && row.tier === 1)?.status).toBe("verified");
    expect(summary.formatAuditRows.find((row) => row.associationId === "germany" && row.tier === 2)?.status).toBe("unprofiled");
    expect(summary.formatAuditRows.find((row) => row.associationId === "spain" && row.tier === 2)?.status).toBe("verified");
    expect(summary.researchedCupCount).toBe(20);
    expect(summary.drawAndDatesCupCount).toBe(17);
    expect(summary.partialFormatCupCount).toBe(8);
    expect(summary.confirmedCompetitionCupCount).toBe(10);
    expect(summary.nameOnlyCupCount).toBe(0);
    expect(summary.incompleteCupCount).toBe(55);

  });

  it("uses first-party 2026/27 participant lists for Montenegro, North Macedonia, Slovenia and Slovakia", () => {
    const pack = createCatalogDataPack({
      associationIds: ["montenegro", "north-macedonia", "slovenia", "slovakia"],
      includeLowerDivisions: false,
      legs: 2
    });
    const leagueClubs = pack.clubs.filter((club) => club.leagueId !== "");
    const namesFor = (associationId: string) => leagueClubs
      .filter((club) => club.nation === associationId)
      .map((club) => club.name)
      .sort();
    expect(leagueClubs).toHaveLength(42);
    expect(new Set(leagueClubs.map((club) => club.id)).size).toBe(42);
    const macedoniaCup = pack.domesticCompetitions?.find((competition) => competition.id === "north-macedonia-cup-2026-27");
    expect(macedoniaCup?.entrantClubIds).toHaveLength(31);
    expect(macedoniaCup?.entrantClubIds.every((id) => pack.clubs.some((club) => club.id === id))).toBe(true);
    expect(new Set(pack.clubs.map((club) => club.id)).size).toBe(pack.clubs.length);
    expect(namesFor("north-macedonia")).toEqual([
      "FC Aresimi 1973", "FC Bregalnica 2008", "FC Shkendija",
      "FC Shkendija Arachinovo 77", "FC Sileks", "FC Skopje",
      "FC Struga-Trim-Lum", "FC Vardar", "FK Bashkimi 1947 Kumanovo",
      "GFC Tikvesh 1930 Kavadarci"
    ].sort());
    expect(namesFor("slovenia")).toEqual([
      "DNŠ Mura", "FC Koper", "ND Lendava 1903", "NK Aluminij Kidričevo",
      "NK Bravo", "NK Brinje-Grosuplje", "NK Celje", "NK Maribor Branik",
      "NK Radomlje", "ŠD NK Olimpija Ljubljana"
    ].sort());
    expect(namesFor("slovakia")).toEqual([
      "AS Trenčín", "FC DAC 1904 Dunajská Streda", "FC Košice",
      "FC Spartak Trnava", "FK Železiarne Podbrezová", "KFC Komárno",
      "MFK Dukla Banská Bystrica", "MFK Ružomberok", "MFK Skalica",
      "MFK Zemplín Michalovce", "MŠK Žilina", "ŠK Slovan Bratislava"
    ].sort());
    expect(namesFor("montenegro")).toEqual([
      "FK Arsenal Tivat", "FK Bokelj", "FK Budućnost", "FK Dečić",
      "FK Jezero", "FK Mornar", "FK Otrant-Olympic", "FK Sutjeska Nikšić",
      "OFK Mladost Donja Gorica", "OFK Petrovac"
    ].sort());
    expect(() => validateDataPack(pack)).not.toThrow();
  });

  it("verifies all three English EFL divisions against official tables", () => {
    const pack = createCatalogDataPack({ associationIds: ["england"], includeLowerDivisions: true, legs: 2 });
    for (const name of ["Championship", "League One", "League Two"]) {
      const league = pack.leagues.find((item) => item.associationId === "england" && item.name === name);
      expect(league?.verification).toBe("verified");
      expect(league?.clubIds).toHaveLength(24);
    }
  });

  it("verifies German, Italian and Scottish lower-tier rosters against official tables", () => {
    const pack = createCatalogDataPack({
      associationIds: ["germany", "italy", "scotland"],
      includeLowerDivisions: true,
      legs: 2
    });
    const getLeague = (associationId: string, name: string) =>
      pack.leagues.find((league) => league.associationId === associationId && league.name === name);
    expect(getLeague("germany", "2. Bundesliga")?.verification).toBe("verified");
    expect(getLeague("germany", "2. Bundesliga")?.clubIds).toHaveLength(18);
    expect(getLeague("italy", "Serie B")?.verification).toBe("verified");
    expect(getLeague("italy", "Serie B")?.clubIds).toHaveLength(20);
    for (const name of ["Championship", "League One", "League Two"]) {
      expect(getLeague("scotland", name)?.verification).toBe("verified");
      expect(getLeague("scotland", name)?.clubIds).toHaveLength(10);
    }
    const scottishLeagueTwo = getLeague("scotland", "League Two")!;
    const names = scottishLeagueTwo.clubIds.map((id) => pack.clubs.find((club) => club.id === id)?.name);
    expect(names).toContain("Kelty Hearts");
    expect(names).toContain("The Spartans");
    expect(names).not.toContain("Albion Rovers");
    expect(names).not.toContain("Bonnyrigg Rose");
    expect(() => validateDataPack(pack)).not.toThrow();
  });

  it("verifies Albania and Bosnia from their 2026/27 federation standings", () => {
    const pack = createCatalogDataPack({
      associationIds: ["albania", "bosnia-herzegovina"],
      includeLowerDivisions: false,
      legs: 2
    });
    for (const associationId of ["albania", "bosnia-herzegovina"]) {
      const league = pack.leagues.find((item) => item.associationId === associationId);
      expect(league?.verification).toBe("verified");
      expect(league?.clubIds).toHaveLength(10);
    }
  });

  it("verifies the Czech and Swiss top-flight rosters from their league tables", () => {
    const pack = createCatalogDataPack({ associationIds: ["czechia", "switzerland"], includeLowerDivisions: false, legs: 2 });
    expect(pack.leagues.find((item) => item.associationId === "czechia")?.verification).toBe("verified");
    expect(pack.leagues.find((item) => item.associationId === "czechia")?.clubIds).toHaveLength(16);
    expect(pack.leagues.find((item) => item.associationId === "switzerland")?.verification).toBe("verified");
    expect(pack.leagues.find((item) => item.associationId === "switzerland")?.clubIds).toHaveLength(12);
  });

  it("verifies the Scottish Premiership roster against SPFL's official table", () => {
    const pack = createCatalogDataPack({ associationIds: ["scotland"], includeLowerDivisions: false, legs: 2 });
    const league = pack.leagues.find((item) => item.associationId === "scotland");
    expect(league?.verification).toBe("verified");
    expect(league?.clubIds).toHaveLength(12);
  });

  it("verifies Georgia and Portugal from their official 2026 tables", () => {
    const pack = createCatalogDataPack({
      associationIds: ["georgia", "portugal"],
      includeLowerDivisions: false,
      legs: 2
    });
    const georgia = pack.leagues.find((league) => league.associationId === "georgia");
    const portugal = pack.leagues.find((league) => league.associationId === "portugal");
    expect(georgia?.verification).toBe("verified");
    expect(georgia?.clubIds).toHaveLength(10);
    expect(portugal?.verification).toBe("verified");
    expect(portugal?.clubIds).toHaveLength(18);
  });

  it("uses official current-season club lists for France, Greece, the Netherlands and Poland", () => {
    const pack = createCatalogDataPack({
      associationIds: ["france", "greece", "netherlands", "poland"],
      includeLowerDivisions: false,
      legs: 2
    });
    for (const associationId of ["france", "greece", "netherlands", "poland"]) {
      expect(pack.leagues.find((league) => league.associationId === associationId)?.verification).toBe("verified");
    }
    expect(pack.leagues.find((league) => league.associationId === "france")?.clubIds).toHaveLength(18);
    expect(pack.leagues.find((league) => league.associationId === "greece")?.clubIds).toHaveLength(14);
    expect(pack.leagues.find((league) => league.associationId === "netherlands")?.clubIds).toHaveLength(18);
    expect(pack.leagues.find((league) => league.associationId === "poland")?.clubIds).toHaveLength(18);
  });

  it("includes Serbia's official 16-club Prva Liga and its split-season structure", () => {
    const pack = createCatalogDataPack({ associationIds: ["serbia"], includeLowerDivisions: true, legs: 2 });
    const top = pack.leagues.find((league) => league.tier === 1);
    const second = pack.leagues.find((league) => league.tier === 2);
    expect(top?.verification).toBe("verified");
    expect(second?.name).toBe("Prva Liga Srbije");
    expect(second?.clubIds).toHaveLength(16);
    expect(second?.verification).toBe("verified");
    expect(second?.legs).toBe(2);
    expect(second?.splitAfterRounds).toBe(30);
    expect(second?.splitGroupSizes).toEqual([6, 10]);
    expect(second?.splitGroupLegs).toEqual([1, 1]);
    expect(second?.formatVerification).toBe("provisional");
    expect(() => validateDataPack(pack)).not.toThrow();
  });

  it("reuses Prva Liga club identities in the Serbian Cup when lower divisions are loaded", () => {
    const pack = createCatalogDataPack({ associationIds: ["serbia"], includeLowerDivisions: true, legs: 2 });
    const cup = pack.domesticCompetitions?.find((competition) => competition.id === "serbia-cup-2026-27");
    const lower = pack.leagues.find((league) => league.associationId === "serbia" && league.tier === 2);
    const lowerIds = new Set(lower?.clubIds ?? []);
    for (const id of [
      "serbia-fk-tsc", "serbia-gfk-dubocica-1923", "serbia-fk-teleoptik-zemun",
      "serbia-fk-vozdovac", "serbia-ofk-vrsac", "serbia-fk-smederevo-1924",
      "serbia-fk-napredak-krusevac", "serbia-rfk-graficar", "serbia-fk-borac-1926",
      "serbia-fk-javor-matis", "serbia-fk-jedinstvo-ub"
    ]) {
      expect(lowerIds.has(id)).toBe(true);
      expect(cup?.entrantClubIds).toContain(id);
    }
    expect(new Set(pack.clubs.map((club) => club.id)).size).toBe(pack.clubs.length);
  });

  it("uses the complete RFEF 2026/27 Primera Federación Group 1 roster", () => {
    const pack = createCatalogDataPack({ associationIds: ["spain"], includeLowerDivisions: true, legs: 2 });
    const group = pack.leagues.find((league) => league.name === "Primera Federación Group 1");
    const names = group?.clubIds.map((id) => pack.clubs.find((club) => club.id === id)?.name).sort();
    expect(group?.verification).toBe("verified");
    expect(names).toEqual([
      "AD Mérida", "Arenas Club", "Athletic Club B", "Barakaldo CF", "CD Coria",
      "CD Extremadura", "CD Lugo", "CD Mirandés", "CP Cacereño",
      "Cultural y Deportiva Leonesa", "Pontevedra CF", "RC Deportivo Fabril",
      "Racing Club Ferrol", "Real Avilés", "Real Unión Club", "SD Ponferradina",
      "UD Logroñés", "UD Ourense", "Unionistas de Salamanca CF", "Zamora CF"
    ].sort());
  });

  it("includes Slovenia's official 2026/27 2. SNL and both regional 3. SNL rosters", () => {
    const pack = createCatalogDataPack({
      associationIds: ["slovenia"],
      includeLowerDivisions: true,
      legs: 2
    });
    expect(pack.leagues).toHaveLength(4);
    const lower = pack.leagues.filter((league) => league.tier > 1);
    expect(lower.map((league) => [league.name, league.tier, league.clubIds.length])).toEqual([
      ["2. SNL", 2, 16],
      ["3. SNL East", 3, 14],
      ["3. SNL West", 3, 14]
    ]);
    expect(pack.clubs).toHaveLength(54);
    expect(new Set(pack.clubs.map((club) => club.id)).size).toBe(54);
    expect(pack.leagues.every((league) => league.season === "2026/27")).toBe(true);
    expect(() => validateDataPack(pack)).not.toThrow();
  });

  it("builds North Macedonia's 31-club Cup draw through the Round of 16", () => {
    const pack = createCatalogDataPack({
      associationIds: ["north-macedonia"],
      includeLowerDivisions: false,
      legs: 2
    });
    const cup = pack.domesticCompetitions?.find((entry) =>
      entry.id === "north-macedonia-cup-2026-27"
    )!;
    expect(cup).toBeDefined();
    expect(pack.leagues).toHaveLength(1);
    expect(cup.entrantClubIds).toHaveLength(31);
    expect(new Set(cup.entrantClubIds).size).toBe(31);
    expect(pack.clubs).toHaveLength(32);
    expect(cup.knownEntrantCount).toBe(31);
    expect(cup.researchLevel).toBe("complete-format");
    expect(cup.cupRules?.fixedPairingsByRound?.[0]).toHaveLength(15);
    expect(cup.cupRules?.fixedPairingsByRound?.[1]).toHaveLength(8);
    expect(cup.cupRules?.rounds.map((round) => round.dates)).toEqual([
      [
        "2026-09-03", "2026-09-02", "2026-10-06", "2026-09-24",
        "2026-09-09", "2026-09-02", "2026-09-02", "2026-09-02",
        "2026-10-14", "2026-09-09", "2026-09-09", "2026-09-09",
        "2026-09-09", "2026-09-09", "2026-09-09"
      ],
      [
        "2026-10-28", "2026-10-28", "2026-11-25", "2026-10-28",
        "2026-10-28", "2026-10-28", "2026-10-28", "2026-10-28"
      ]
    ]);
    expect(() => validateDataPack(pack)).not.toThrow();

    const world = createWorldFromDataPack(pack, 2281);
    const round32 = world.fixtures.filter((fixture) =>
      fixture.competitionId === cup.id && fixture.stage === "Round of 32"
    );
    expect(round32).toHaveLength(15);
    expect(round32.map((fixture) => fixture.date)).toEqual(cup.cupRules!.rounds[0].dates);
    const round16Entrants = new Set(cup.cupRules!.fixedPairingsByRound![1].flat());
    for (const fixture of round32) {
      const winner = [fixture.homeClubId, fixture.awayClubId]
        .find((clubId) => round16Entrants.has(clubId));
      expect(winner).toBeDefined();
      fixture.status = "played";
      fixture.homeGoals = winner === fixture.homeClubId ? 1 : 0;
      fixture.awayGoals = winner === fixture.awayClubId ? 1 : 0;
    }
    advanceOneDay(world);
    const round16 = world.fixtures.filter((fixture) =>
      fixture.competitionId === cup.id && fixture.stage === "Round of 16"
    );
    expect(round16).toHaveLength(8);
    expect(round16.map((fixture) => [fixture.homeClubId, fixture.awayClubId])).toEqual(
      cup.cupRules!.fixedPairingsByRound![1]
    );
    expect(round16.map((fixture) => fixture.date)).toEqual(cup.cupRules!.rounds[1].dates);
    expect(world.fixtures.some((fixture) =>
      fixture.competitionId === cup.id && fixture.stage === "Quarter-finals"
    )).toBe(false);
  });

  it("has a real national cup identity recorded for every UEFA association", () => {
    expect(ASSOCIATIONS).toHaveLength(55);
    expect(NATIONAL_CUP_RESEARCH).toHaveLength(55);
    expect(new Set(NATIONAL_CUP_RESEARCH.map((cup) => cup.associationId)).size).toBe(55);
    expect(() => assertEveryAssociationHasACup(ASSOCIATIONS)).not.toThrow();
    for (const association of ASSOCIATIONS) {
      const cup = NATIONAL_CUP_BY_ASSOCIATION[association.id];
      expect(cup, association.name + " must have its actual national cup name").toBeDefined();
      expect(cup.name).not.toBe(association.name + " National Cup");
      expect(cup.sourceUrl).toMatch(/^https:\/\//);
      expect(cup.missingData.length).toBeGreaterThan(0);
    }
  });

  it("does not invent clubs or fixtures for national cups whose entrant data has not been imported", () => {
    const pack = createCatalogDataPack({
      associationIds: [...CATALOG_ASSOCIATION_IDS, "liechtenstein"],
      includeLowerDivisions: true,
      legs: 2
    });
    const cups = (pack.domesticCompetitions ?? []).filter((competition) => competition.kind === "cup");
    expect(new Set(cups.map((cup) => cup.associationId)).size).toBe(55);
    const albania = cups.find((cup) => cup.associationId === "albania")!;
    expect(albania.name).toBe("Kupa e Shqipërisë");
    expect(albania.knownEntrantCount).toBe(32);
    expect(albania.entrantClubIds).toHaveLength(0);
    expect(albania.cupRules).toBeUndefined();
    const finland = cups.find((cup) => cup.associationId === "finland")!;
    expect(finland.name).toBe("Suomen Cup");
    expect(finland.researchLevel).toBe("draw-and-dates");
    expect(finland.entrantClubIds).toHaveLength(0);
    const carabao = cups.find((cup) => cup.id === "england-carabao-cup-2026-27")!;
    expect(carabao.knownEntrantCount).toBe(92);
    expect(carabao.missingData).toEqual([
      "The later EFL draw is not yet restricted to the official northern/southern geographic sections."
    ]);
    expect(pack.coverage?.missingCups?.some((gap) => gap.includes("Suomen Cup"))).toBe(true);
    expect(pack.coverage?.missingUefa?.some((gap) => gap.includes("club coefficients"))).toBe(true);
    expect(pack.coverage?.missingUefa?.some((gap) => gap.includes("European Performance Spots"))).toBe(true);
    expect(() => validateDataPack(pack)).not.toThrow();
  });

  it("validates the full catalogue draft with all currently listed clubs and divisions", () => {
    const pack = createCatalogDataPack({
      associationIds: CATALOG_ASSOCIATION_IDS,
      includeLowerDivisions: true,
      legs: 2
    });
    expect(() => validateDataPack(pack)).not.toThrow();
    expect(pack.leagues).toHaveLength(104);
    expect(pack.clubs.length).toBeGreaterThanOrEqual(1485);
    expect(new Set(pack.clubs.map((club) => club.id)).size).toBe(pack.clubs.length);
    expect(pack.domesticCompetitions?.map((cup) => cup.id)).toEqual(expect.arrayContaining([
      "england-fa-cup-2026-27", "england-carabao-cup-2026-27",
      "germany-dfb-pokal-2026-27", "italy-coppa-italia-2026-27",
      "bosnia-herzegovina-cup-2026-27", "serbia-cup-2026-27"
    ]));
  });

  it("builds the full Bulgarian Cup preliminary field and published knockout bracket", () => {
    const pack = createCatalogDataPack({ associationIds: ["bulgaria"], includeLowerDivisions: true, legs: 2 });
    const cupPack = pack.domesticCompetitions?.find((competition) => competition.id === "bulgaria-cup-2026-27")!;
    expect(cupPack).toBeDefined();
    expect(cupPack.entrantClubIds).toHaveLength(50);
    expect(new Set(cupPack.entrantClubIds).size).toBe(50);
    const preliminaryPairs = cupPack.cupRules!.fixedPairingsByRound![0];
    const firstRoundPairs = cupPack.cupRules!.fixedPairingsByRound![1];
    const preliminaryEntrantIds = new Set(preliminaryPairs.flat());
    const firstRoundEntrants = new Set(firstRoundPairs.flat());
    expect(preliminaryPairs).toHaveLength(18);
    expect(preliminaryPairs.every((pair) => pair.filter((clubId) => firstRoundEntrants.has(clubId)).length === 1)).toBe(true);
    expect([...firstRoundEntrants].filter((clubId) => preliminaryEntrantIds.has(clubId))).toHaveLength(18);
    expect([...firstRoundEntrants].filter((clubId) => !preliminaryEntrantIds.has(clubId))).toHaveLength(14);
    expect(cupPack.researchLevel).toBe("draw-and-dates");
    expect(cupPack.knownEntrantCount).toBe(50);
    expect(cupPack.cupRules?.fixedPairingsByRound?.[0]).toHaveLength(18);
    expect(cupPack.cupRules?.fixedPairingsByRound?.[1]).toHaveLength(16);
    expect(cupPack.cupRules?.fixedPairingsByRound?.[2]).toHaveLength(8);
    expect(cupPack.cupRules?.fixedWinnerPairingsByRound?.[3]).toEqual([[2, 6], [5, 7], [4, 0], [3, 1]]);
    expect(cupPack.cupRules?.winnerQualification).toMatchObject({
      competition: "uel", stage: "Q1", season: "2027/28"
    });
    expect(cupPack.cupRules?.rounds.map((round) => round.dates?.[0])).toEqual([
      "2026-10-03", "2026-10-16", "2026-12-11",
      "2027-03-03", "2027-04-13", "2027-05-19"
    ]);
    expect(() => validateDataPack(pack)).not.toThrow();

    const world = createWorldFromDataPack(pack, 1807);
    const cupId = cupPack.id;
    const preliminary = world.fixtures.filter((fixture) => fixture.competitionId === cupId);
    expect(preliminary).toHaveLength(18);
    expect(preliminary.map((fixture) => fixture.date)).toEqual([
      "2026-10-03", "2026-10-03", "2026-10-03", "2026-10-03",
      ...Array(14).fill("2026-10-04")
    ]);
    const round32Entrants = new Set(cupPack.cupRules!.fixedPairingsByRound![1].flat());
    for (const fixture of preliminary) {
      const winner = [fixture.homeClubId, fixture.awayClubId].find((clubId) => round32Entrants.has(clubId));
      expect(winner).toBeDefined();
      fixture.status = "played";
      fixture.homeGoals = winner === fixture.homeClubId ? 1 : 0;
      fixture.awayGoals = winner === fixture.awayClubId ? 1 : 0;
    }
    advanceOneDay(world);
    const firstRound = world.fixtures.filter((fixture) => fixture.competitionId === cupId &&
      fixture.stage === "First Round (Round of 32)");
    expect(firstRound).toHaveLength(16);
    expect(firstRound.map((fixture) => fixture.date)).toEqual([
      "2026-10-16", "2026-10-16",
      "2026-10-17", "2026-10-17", "2026-10-17", "2026-10-17",
      "2026-10-17", "2026-10-17", "2026-10-17",
      "2026-10-18", "2026-10-18", "2026-10-18", "2026-10-18", "2026-10-18",
      "2026-10-19", "2026-10-19"
    ]);
    const round16Entrants = new Set(cupPack.cupRules!.fixedPairingsByRound![2].flat());
    for (const fixture of firstRound) {
      const winner = [fixture.homeClubId, fixture.awayClubId].find((clubId) => round16Entrants.has(clubId));
      expect(winner).toBeDefined();
      fixture.status = "played";
      fixture.homeGoals = winner === fixture.homeClubId ? 1 : 0;
      fixture.awayGoals = winner === fixture.awayClubId ? 1 : 0;
    }
    advanceOneDay(world);
    const round16 = world.fixtures.filter((fixture) => fixture.competitionId === cupId &&
      fixture.stage === "Second Round (Round of 16)");
    expect(round16).toHaveLength(8);
    expect(round16.map((fixture) => fixture.date)).toEqual([
      "2026-12-11", "2026-12-12", "2026-12-12", "2026-12-13",
      "2026-12-13", "2026-12-13", "2026-12-14", "2026-12-15"
    ]);
    for (const fixture of round16) {
      fixture.status = "played";
      fixture.homeGoals = 1;
      fixture.awayGoals = 0;
    }
    advanceOneDay(world);
    const quarterFinals = world.fixtures.filter((fixture) => fixture.competitionId === cupId &&
      fixture.stage === "Third Round (Quarter-finals)");
    expect(quarterFinals).toHaveLength(4);
    expect(quarterFinals.map((fixture) => [
      world.clubs.find((club) => club.id === fixture.homeClubId)?.name,
      world.clubs.find((club) => club.id === fixture.awayClubId)?.name
    ])).toEqual([
      ["PFC Cherno More Varna", "PFC Slavia Sofia"],
      ["Lokomotiv G. Oryahovitsa", "PFC Levski Sofia"],
      ["FC CSKA 1948 Sofia", "FC Arda Kardzhali"],
      ["PFC Spartak Varna", "Dunav Rousse"]
    ]);
    expect(quarterFinals.every((fixture) => fixture.date === "2027-03-03")).toBe(true);
  });

  it("builds the Bosnia and Herzegovina Cup draw and applies its two-leg tie rules", () => {
    const pack = createCatalogDataPack({ associationIds: ["bosnia-herzegovina"], includeLowerDivisions: false, legs: 2 });
    const cupPack = pack.domesticCompetitions?.find((competition) =>
      competition.id === "bosnia-herzegovina-cup-2026-27"
    )!;
    expect(cupPack).toBeDefined();
    expect(cupPack.entrantClubIds).toHaveLength(32);
    expect(new Set(cupPack.entrantClubIds).size).toBe(32);
    expect(cupPack.researchLevel).toBe("draw-and-dates");
    expect(cupPack.knownEntrantCount).toBe(32);
    expect(cupPack.cupRules?.fixedPairingsByRound?.[0]).toHaveLength(16);
    expect(cupPack.cupRules?.fixedPairingsByRound?.[1]).toHaveLength(8);
    expect(cupPack.cupRules?.fixedWinnerPairingsByRound?.[2]).toEqual([
      [2, 7], [4, 1], [5, 3], [0, 6]
    ]);
    expect(cupPack.cupRules?.twoLeggedDecision).toBe("match-points-then-goal-difference");
    expect(cupPack.cupRules?.winnerQualification).toMatchObject({
      competition: "uecl", stage: "Q2", season: "2027/28"
    });
    expect(cupPack.cupRules?.rounds.map((round) => round.dates?.[0])).toEqual([
      "2026-10-28", "2027-01-30", "2027-02-24", "2027-04-07", "2027-05-05"
    ]);
    expect(cupPack.cupRules?.rounds[2].secondLegDates).toEqual(["2027-03-17"]);
    expect(cupPack.cupRules?.rounds[3].secondLegDates).toEqual(["2027-04-21"]);
    expect(cupPack.cupRules?.rounds[4].secondLegDates).toEqual(["2027-05-12"]);
    expect(() => validateDataPack(pack)).not.toThrow();

    const world = createWorldFromDataPack(pack, 1808);
    const cupId = cupPack.id;
    const round32 = world.fixtures.filter((fixture) => fixture.competitionId === cupId);
    expect(round32).toHaveLength(16);
    expect(new Set(round32.map((fixture) => fixture.date))).toEqual(new Set(["2026-10-27", "2026-10-28"]));
    const round16Entrants = new Set(cupPack.cupRules!.fixedPairingsByRound![1].flat());
    for (const fixture of round32) {
      const winner = [fixture.homeClubId, fixture.awayClubId].find((clubId) => round16Entrants.has(clubId));
      expect(winner).toBeDefined();
      fixture.status = "played";
      fixture.homeGoals = winner === fixture.homeClubId ? 1 : 0;
      fixture.awayGoals = winner === fixture.awayClubId ? 1 : 0;
    }
    advanceOneDay(world);
    const round16 = world.fixtures.filter((fixture) =>
      fixture.competitionId === cupId && fixture.stage === "Round of 16"
    );
    expect(round16).toHaveLength(8);
    expect(new Set(round16.map((fixture) => fixture.date))).toEqual(new Set(["2027-01-30", "2027-01-31"]));
    for (const fixture of round16) {
      fixture.status = "played";
      fixture.homeGoals = 1;
      fixture.awayGoals = 0;
    }
    advanceOneDay(world);
    const quarterFinals = world.fixtures.filter((fixture) =>
      fixture.competitionId === cupId && fixture.stage === "Quarter-finals"
    );
    expect(quarterFinals).toHaveLength(8);
    expect(quarterFinals.filter((fixture) => fixture.leg === 1).map((fixture) => [
      world.clubs.find((club) => club.id === fixture.homeClubId)?.name,
      world.clubs.find((club) => club.id === fixture.awayClubId)?.name
    ])).toEqual([
      ["FK Sloga Doboj", "NK GOŠK Gabela"],
      ["HŠK Zrinjski Mostar", "NK Zvijezda Gradačac"],
      ["HNK Čapljina", "FK Radnik Bijeljina"],
      ["FK FAMOS Istočna Ilidža", "HNK Tomislav Tomislavgrad"]
    ]);
    expect(quarterFinals.every((fixture) =>
      fixture.date === (fixture.leg === 1 ? "2027-02-24" : "2027-03-17")
    )).toBe(true);

    // One win in each leg gives each club three match points; total goal difference breaks the tie.
    for (const fixture of quarterFinals) {
      fixture.status = "played";
      fixture.homeGoals = fixture.leg === 1 ? 2 : 1;
      fixture.awayGoals = 0;
    }
    advanceOneDay(world);
    const semiFinals = world.fixtures.filter((fixture) =>
      fixture.competitionId === cupId && fixture.stage === "Semi-finals"
    );
    expect(semiFinals).toHaveLength(4);
    expect(semiFinals.every((fixture) =>
      fixture.date === (fixture.leg === 1 ? "2027-04-07" : "2027-04-21")
    )).toBe(true);
    for (const fixture of semiFinals) {
      fixture.status = "played";
      fixture.homeGoals = fixture.leg === 1 ? 1 : 0;
      fixture.awayGoals = fixture.leg === 1 ? 0 : 1;
    }
    advanceOneDay(world);
    const final = world.fixtures.filter((fixture) =>
      fixture.competitionId === cupId && fixture.stage === "Final"
    );
    expect(final).toHaveLength(2);
    expect(final.every((fixture) =>
      fixture.date === (fixture.leg === 1 ? "2027-05-05" : "2027-05-12")
    )).toBe(true);
  });

  it("builds Serbia's published Cup preliminary, Round-of-32 and Round-of-16 draws", () => {
    const pack = createCatalogDataPack({ associationIds: ["serbia"], includeLowerDivisions: false, legs: 2 });
    const cup = pack.domesticCompetitions?.find((entry) => entry.id === "serbia-cup-2026-27")!;
    expect(cup).toBeDefined();
    expect(cup.entrantClubIds).toHaveLength(36);
    expect(new Set(cup.entrantClubIds).size).toBe(36);
    expect(cup.knownEntrantCount).toBe(36);
    expect(cup.researchLevel).toBe("complete-format");
    expect(cup.cupRules?.fixedPairingsByRound?.[0]).toHaveLength(4);
    expect(cup.cupRules?.fixedPairingsByRound?.[1]).toHaveLength(16);
    expect(cup.cupRules?.fixedPairingsByRound?.[2]).toHaveLength(8);
    expect(cup.cupRules?.winnerQualification).toMatchObject({
      competition: "uel", stage: "Q2", season: "2027/28"
    });
    expect(cup.cupRules?.rounds.map((round) => round.dates?.[0])).toEqual([
      "2026-09-02", "2026-10-28", "2026-12-02",
      "2027-03-03", "2027-04-02", "2027-05-12"
    ]);
    expect(() => validateDataPack(pack)).not.toThrow();

    const world = createWorldFromDataPack(pack, 1827);
    const cupId = cup.id;
    const round32Entrants = new Set(cup.cupRules!.fixedPairingsByRound![1].flat());
    const preliminary = world.fixtures.filter((fixture) => fixture.competitionId === cupId);
    expect(preliminary).toHaveLength(4);
    expect(preliminary.every((fixture) => fixture.date === "2026-09-02")).toBe(true);
    for (const fixture of preliminary) {
      const winner = [fixture.homeClubId, fixture.awayClubId].find((clubId) => round32Entrants.has(clubId));
      expect(winner).toBeDefined();
      fixture.status = "played";
      fixture.homeGoals = winner === fixture.homeClubId ? 1 : 0;
      fixture.awayGoals = winner === fixture.awayClubId ? 1 : 0;
    }
    advanceOneDay(world);
    const round32 = world.fixtures.filter((fixture) =>
      fixture.competitionId === cupId && fixture.stage === "Round of 32 (1/16 final)"
    );
    expect(round32).toHaveLength(16);
    expect(round32.map((fixture) => fixture.date)).toEqual([
      "2026-10-28", "2026-11-18", "2026-10-28", "2026-10-28",
      "2026-10-28", "2026-11-18", "2026-10-28", "2026-11-18",
      "2026-10-28", "2026-10-27", "2026-10-28", "2026-10-28",
      "2026-10-28", "2026-11-04", "2026-10-28", "2026-10-28"
    ]);
    const round16Entrants = new Set(cup.cupRules!.fixedPairingsByRound![2].flat());
    for (const fixture of round32) {
      const winner = [fixture.homeClubId, fixture.awayClubId].find((clubId) => round16Entrants.has(clubId));
      expect(winner).toBeDefined();
      fixture.status = "played";
      fixture.homeGoals = winner === fixture.homeClubId ? 1 : 0;
      fixture.awayGoals = winner === fixture.awayClubId ? 1 : 0;
    }
    advanceOneDay(world);
    const round16 = world.fixtures.filter((fixture) =>
      fixture.competitionId === cupId && fixture.stage === "Round of 16 (1/8 final)"
    );
    expect(round16).toHaveLength(8);
    expect(round16.every((fixture) => fixture.date === "2026-12-02")).toBe(true);
    expect(round16.map((fixture) => [fixture.homeClubId, fixture.awayClubId])).toEqual(
      cup.cupRules!.fixedPairingsByRound![2]
    );
  });

  it("builds San Marino's 15-team Coppa Titano bracket through the quarter-finals", () => {
    const pack = createCatalogDataPack({ associationIds: ["san-marino"], includeLowerDivisions: false, legs: 2 });
    const cup = pack.domesticCompetitions?.find((entry) =>
      entry.id === "san-marino-coppa-titano-2026-27"
    )!;
    expect(cup).toBeDefined();
    expect(pack.leagues).toHaveLength(1);
    expect(pack.clubs).toHaveLength(16);
    expect(cup.entrantClubIds).toHaveLength(15);
    expect(new Set(cup.entrantClubIds).size).toBe(15);
    expect(cup.knownEntrantCount).toBe(15);
    expect(cup.researchLevel).toBe("draw-and-dates");
    expect(cup.cupRules?.fixedPairingsByRound?.[0]).toHaveLength(7);
    expect(cup.cupRules?.fixedPairingsByRound?.[1]).toHaveLength(4);
    expect(cup.cupRules?.winnerQualification).toMatchObject({
      competition: "uecl", stage: "Q1", season: "2027/28"
    });
    expect(cup.cupRules?.rounds[0]).toMatchObject({
      name: "Round of 16",
      dates: ["2026-09-08", "2026-09-08", "2026-09-08", "2026-09-08", "2026-09-09", "2026-09-09", "2026-09-09"],
      secondLegDates: ["2026-10-27", "2026-10-28", "2026-10-28", "2026-10-27", "2026-10-27", "2026-10-28", "2026-10-28"],
      twoLegged: true
    });
    expect(cup.cupRules?.rounds[1]).toMatchObject({
      name: "Quarter-finals",
      dates: Array(4).fill("2026-11-25"),
      secondLegDates: Array(4).fill("2026-12-09"),
      twoLegged: true
    });
    expect(() => validateDataPack(pack)).not.toThrow();

    const world = createWorldFromDataPack(pack, 229);
    const firstRound = world.fixtures.filter((fixture) =>
      fixture.competitionId === cup.id && fixture.stage === "Round of 16"
    );
    expect(firstRound).toHaveLength(14);
    expect(firstRound.filter((fixture) => fixture.leg === 1).map((fixture) => fixture.date)).toEqual([
      "2026-09-08", "2026-09-08", "2026-09-08", "2026-09-08",
      "2026-09-09", "2026-09-09", "2026-09-09"
    ]);
    expect(firstRound.filter((fixture) => fixture.leg === 2).map((fixture) => fixture.date)).toEqual([
      "2026-10-27", "2026-10-28", "2026-10-28", "2026-10-27",
      "2026-10-27", "2026-10-28", "2026-10-28"
    ]);

    const actualWinners = new Set([
      "SS Cosmos", "FC Domagnano", "SP Tre Fiori", "SP Tre Penne",
      "SS Pennarossa", "SS Folgore", "SS Virtus"
    ]);
    for (const fixture of firstRound) {
      fixture.status = "played";
      if (fixture.leg === 1) {
        const homeName = world.clubs.find((club) => club.id === fixture.homeClubId)?.name;
        const homeWins = homeName ? actualWinners.has(homeName) : false;
        fixture.homeGoals = homeWins ? 1 : 0;
        fixture.awayGoals = homeWins ? 0 : 1;
      } else {
        fixture.homeGoals = 0;
        fixture.awayGoals = 0;
      }
    }
    advanceOneDay(world);
    const quarterFinals = world.fixtures.filter((fixture) =>
      fixture.competitionId === cup.id && fixture.stage === "Quarter-finals"
    );
    expect(quarterFinals).toHaveLength(8);
    expect(quarterFinals.filter((fixture) => fixture.leg === 1).map((fixture) => [
      world.clubs.find((club) => club.id === fixture.homeClubId)?.name,
      world.clubs.find((club) => club.id === fixture.awayClubId)?.name
    ])).toEqual([
      ["FC Domagnano", "SP Tre Fiori"],
      ["SP La Fiorita", "SS Cosmos"],
      ["SP Tre Penne", "SS Pennarossa"],
      ["SS Folgore", "SS Virtus"]
    ]);
    expect(quarterFinals.filter((fixture) => fixture.leg === 1).every((fixture) =>
      fixture.date === "2026-11-25"
    )).toBe(true);
    expect(quarterFinals.filter((fixture) => fixture.leg === 2).every((fixture) =>
      fixture.date === "2026-12-09"
    )).toBe(true);
    expect(world.fixtures.some((fixture) =>
      fixture.competitionId === cup.id && fixture.stage === "Semi-finals"
    )).toBe(false);
  });

  it("creates a playable Liechtenstein Cup-only data pack with 18 distinct entrants", () => {
    const pack = createCatalogDataPack({
      associationIds: ["liechtenstein"],
      includeLowerDivisions: false,
      legs: 2
    });
    expect(pack.leagues).toHaveLength(0);
    expect(pack.clubs).toHaveLength(18);
    expect(pack.clubs.every((club) => club.cupOnly && club.leagueId === "")).toBe(true);
    expect(pack.domesticCompetitions).toHaveLength(1);
    expect(pack.domesticCompetitions?.[0].entrantClubIds).toHaveLength(18);
    expect(new Set(pack.domesticCompetitions?.[0].entrantClubIds).size).toBe(18);
    expect(pack.domesticCompetitions?.[0].cupRules?.winnerQualification?.competition).toBe("uecl");
    expect(() => validateDataPack(pack)).not.toThrow();

    const world = createWorldFromDataPack(pack, 413);
    expect(world.clubs).toHaveLength(18);
    expect(world.leagues).toHaveLength(0);
    expect(world.clubs.every((club) => club.cupOnly)).toBe(true);
    const cup = world.competitions.find((competition) => competition.id === "liechtenstein-cup-2026-27")!;
    expect(cup.kind).toBe("cup");
    expect(cup.cupRules?.entryRoundByClub).toBeDefined();
    const firstRound = world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Preliminary round 1");
    expect(firstRound).toHaveLength(6);
  });

  it("progresses the Liechtenstein Cup through published entry rounds without inventing a final date", () => {
    const pack = createCatalogDataPack({ associationIds: ["liechtenstein"], includeLowerDivisions: false, legs: 2 });
    const world = createWorldFromDataPack(pack, 414);
    const cupId = "liechtenstein-cup-2026-27";
    function finishStage(stage: string) {
      for (const fixture of world.fixtures.filter((item) => item.competitionId === cupId && item.stage === stage)) {
        fixture.status = "played";
        fixture.homeGoals = 1;
        fixture.awayGoals = 0;
      }
      advanceOneDay(world);
    }
    finishStage("Preliminary round 1");
    expect(world.fixtures.filter((fixture) => fixture.competitionId === cupId && fixture.stage === "Preliminary round 2")).toHaveLength(4);
    finishStage("Preliminary round 2");
    expect(world.fixtures.filter((fixture) => fixture.competitionId === cupId && fixture.stage === "Quarter-finals")).toHaveLength(4);
    finishStage("Quarter-finals");
    expect(world.fixtures.filter((fixture) => fixture.competitionId === cupId && fixture.stage === "Semi-finals")).toHaveLength(2);
    finishStage("Semi-finals");
    expect(world.fixtures.some((fixture) => fixture.competitionId === cupId && fixture.stage === "Final")).toBe(false);
    expect(world.competitions.find((competition) => competition.id === cupId)?.status).toBe("scheduled");
  });

  it("builds and progresses the 2026/27 Carabao Cup with official 92-club entry stages", () => {
    const pack = createCatalogDataPack({ associationIds: ["england"], includeLowerDivisions: true, legs: 2 });
    const cupPack = pack.domesticCompetitions?.find((competition) => competition.id === "england-carabao-cup-2026-27")!;
    expect(cupPack).toBeDefined();
    expect(cupPack.entrantClubIds).toHaveLength(92);
    expect(new Set(cupPack.entrantClubIds).size).toBe(92);
    expect(cupPack.cupRules?.winnerQualification?.competition).toBe("uecl");
    const entryRounds = Object.values(cupPack.cupRules!.entryRoundByClub);
    expect(entryRounds.filter((round) => round === 0)).toHaveLength(4);
    expect(entryRounds.filter((round) => round === 1)).toHaveLength(68);
    expect(entryRounds.filter((round) => round === 2)).toHaveLength(11);
    expect(entryRounds.filter((round) => round === 3)).toHaveLength(9);
    expect(cupPack.cupRules?.fixedPairingsByRound?.[0]).toHaveLength(2);
    expect(() => validateDataPack(pack)).not.toThrow();

    const world = createWorldFromDataPack(pack, 1415);
    const cup = world.competitions.find((competition) => competition.id === cupPack.id)!;
    const initial = world.fixtures.filter((fixture) => fixture.competitionId === cup.id);
    expect(initial).toHaveLength(2);
    expect(initial.map((fixture) => [world.clubs.find((club) => club.id === fixture.homeClubId)?.name,
      world.clubs.find((club) => club.id === fixture.awayClubId)?.name])).toEqual([
      ["Tranmere Rovers", "Rochdale"], ["York City", "Crawley Town"]
    ]);
    expect(initial.map((fixture) => fixture.date)).toEqual(["2026-08-01", "2026-08-03"]);

    const finishStage = (stage: string) => {
      const fixtures = world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === stage);
      expect(fixtures.length).toBeGreaterThan(0);
      for (const fixture of fixtures) {
        fixture.status = "played";
        fixture.homeGoals = 1;
        fixture.awayGoals = 0;
      }
      advanceOneDay(world);
    };
    finishStage("Preliminary Round");
    expect(world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Round One")).toHaveLength(35);
    finishStage("Round One");
    expect(world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Round Two")).toHaveLength(23);
    finishStage("Round Two");
    const roundThree = world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Round Three");
    expect(roundThree).toHaveLength(16);
    const roundThreeClubs = new Set(roundThree.flatMap((fixture) => [fixture.homeClubId, fixture.awayClubId]));
    expect(roundThreeClubs.size).toBe(32);
    expect(europeanPremierLeagueClubNames(world, roundThreeClubs)).toBe(true);
    finishStage("Round Three");
    expect(world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Round Four")).toHaveLength(8);
    finishStage("Round Four");
    expect(world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Round Five")).toHaveLength(4);
    finishStage("Round Five");
    const semiFinals = world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Semi-Finals");
    expect(semiFinals).toHaveLength(4);
    expect(semiFinals.filter((fixture) => fixture.leg === 2).every((fixture) =>
      ["2027-02-02", "2027-02-03"].includes(fixture.date)
    )).toBe(true);
  });

  it("assigns the completed Carabao Cup winner to England's Conference League play-off place", () => {
    const pack = createCatalogDataPack({ associationIds: ["england"], includeLowerDivisions: true, legs: 2 });
    const world = createWorldFromDataPack(pack, 1416);
    const league = world.leagues.find((item) => item.associationId === "england" && item.tier === 1)!;
    for (const fixture of world.fixtures.filter((item) => item.competitionId === league.id)) {
      fixture.status = "played";
      fixture.homeGoals = 1;
      fixture.awayGoals = 0;
    }
    const cup = world.competitions.find((item) => item.id === "england-carabao-cup-2026-27")!;
    cup.status = "completed";
    cup.winnerClubId = cup.entrantClubIds.find((id) => world.clubs.find((club) => club.id === id)?.tier === 3)!;
    const faCup = world.competitions.find((item) => item.id === "england-fa-cup-2026-27")!;
    faCup.status = "completed";
    faCup.winnerClubId = faCup.entrantClubIds.find((id) => world.clubs.find((club) => club.id === id)?.tier === 2)!;
    const qualifications = resolveDomesticUefaQualifications(world, "2027/28", ["england"]);
    const uecl = qualifications.find((record) => record.competition === "uecl")!;
    expect(uecl).toMatchObject({
      competition: "uecl", entryStage: "play-offs", path: "main", sourceSelector: "cup-winner"
    });
    expect(uecl.clubId).toBe(cup.winnerClubId);
    expect(qualifications.filter((record) => record.competition === "ucl")).toHaveLength(4);
    expect(qualifications.filter((record) => record.competition === "uel")).toHaveLength(2);
    expect(qualifications.some((record) => record.competition === "uel" && record.clubId === faCup.winnerClubId &&
      record.sourceSelector === "cup-winner")).toBe(true);
    expect(new Set(qualifications.map((record) => record.clubId)).size).toBe(qualifications.length);
  });

  it("adds the FA Cup from its 40 published first-round ties and enters 44 PL/Championship clubs in round three", () => {
    const pack = createCatalogDataPack({ associationIds: ["england"], includeLowerDivisions: true, legs: 2 });
    const cup = pack.domesticCompetitions?.find((entry) => entry.id === "england-fa-cup-2026-27")!;
    expect(cup).toBeDefined();
    expect(cup.entrantClubIds).toHaveLength(124);
    expect(new Set(cup.entrantClubIds).size).toBe(124);
    expect(cup.cupRules?.fixedPairingsByRound?.[0]).toHaveLength(40);
    const entries = Object.values(cup.cupRules!.entryRoundByClub);
    expect(entries.filter((round) => round === 0)).toHaveLength(80);
    expect(entries.filter((round) => round === 2)).toHaveLength(44);
    expect(cup.cupRules?.winnerQualification?.competition).toBe("uel");
    expect(() => validateDataPack(pack)).not.toThrow();

    const world = createWorldFromDataPack(pack, 1501);
    const firstRound = world.fixtures.filter((fixture) => fixture.competitionId === cup.id);
    expect(firstRound).toHaveLength(40);
    expect(firstRound[0].stage).toBe("First Round Proper");
    for (const fixture of firstRound) {
      fixture.status = "played"; fixture.homeGoals = 1; fixture.awayGoals = 0;
    }
    advanceOneDay(world);
    expect(world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Second Round Proper")).toHaveLength(20);
    for (const fixture of world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Second Round Proper")) {
      fixture.status = "played"; fixture.homeGoals = 1; fixture.awayGoals = 0;
    }
    advanceOneDay(world);
    expect(world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Third Round Proper")).toHaveLength(32);
  });

  it("builds the 116-team Copa del Rey from the 56 official RFEF first-round ties", () => {
    const pack = createCatalogDataPack({ associationIds: ["spain"], includeLowerDivisions: true, legs: 2 });
    const cupPack = pack.domesticCompetitions?.find((competition) => competition.id === "spain-copa-del-rey-2026-27")!;
    expect(cupPack).toBeDefined();
    expect(cupPack.name).toBe("Copa del Rey Mapfre");
    expect(cupPack.entrantClubIds).toHaveLength(116);
    expect(new Set(cupPack.entrantClubIds).size).toBe(116);
    expect(cupPack.cupRules?.fixedPairingsByRound?.[0]).toHaveLength(56);
    expect(cupPack.cupRules?.fixedPairingsByRound?.[1]).toHaveLength(28);
    const entries = cupPack.cupRules!.entryRoundByClub;
    expect(Object.values(entries).filter((round) => round === 0)).toHaveLength(112);
    expect(Object.values(entries).filter((round) => round === 2)).toHaveLength(4);
    expect(cupPack.knownEntrantCount).toBe(116);
    expect(cupPack.researchLevel).toBe("complete-format");
    expect(() => validateDataPack(pack)).not.toThrow();

    const expectedSecondRound: Array<[string, string]> = [
      ["Reus FC Reddis", "Racing Santander"],
      ["Antequera CCF", "Levante UD"],
      ["SD Huesca", "Girona FC"],
      ["SD Ponferradina", "FC Andorra"],
      ["Albacete Balompié", "UD Las Palmas"],
      ["RS Gimnástica Torrelavega", "Deportivo Alavés"],
      ["CE Europa", "Rayo Vallecano"],
      ["FC Cartagena", "Elche CF"],
      ["CD Extremadura", "Real Betis"],
      ["CD Numancia", "Athletic Bilbao"],
      ["AD Ceuta FC", "Cádiz CF"],
      ["Club Portugalete", "Deportivo de la Coruña"],
      ["UE Sant Andreu", "SD Eibar"],
      ["Cultural y Deportiva Leonesa", "CD Castellón"],
      ["Zamora CF", "Real Valladolid"],
      ["CD Mirandés", "CD Leganés"],
      ["UD Almería", "Granada CF"],
      ["CD Eldense", "CD Tenerife"],
      ["CE Sabadell", "Sporting Gijón"],
      ["CF Rayo Majadahonda", "RCD Mallorca"],
      ["Sestao River Club", "Villarreal CF"],
      ["Arosa SC", "Celta de Vigo"],
      ["Atlético Paso", "Sevilla FC"],
      ["Real Ávila CF", "Getafe"],
      ["SD Amorebieta", "CA Osasuna"],
      ["Real Zaragoza", "Burgos CF"],
      ["CD Coria", "Málaga CF"],
      ["Real Jaén CF", "Valencia"]
    ];
    const expectedSecondRoundDates = [
      ...Array(10).fill("2026-12-01"),
      ...Array(12).fill("2026-12-02"),
      ...Array(6).fill("2026-12-03")
    ];

    const world = createWorldFromDataPack(pack, 1601);
    const firstRound = world.fixtures.filter((fixture) => fixture.competitionId === cupPack.id);
    expect(firstRound).toHaveLength(56);
    expect(new Set(firstRound.flatMap((fixture) => [fixture.homeClubId, fixture.awayClubId])).size).toBe(112);
    expect(firstRound.every((fixture) => ["2026-10-27", "2026-10-28", "2026-10-29"].includes(fixture.date))).toBe(true);
    const officialSecondRoundIds = new Set(cupPack.cupRules!.fixedPairingsByRound![1].flat());
    const nameById = new Map(world.clubs.map((club) => [club.id, club.name]));
    for (const fixture of firstRound) {
      const publishedWinner = [fixture.homeClubId, fixture.awayClubId].find((clubId) => officialSecondRoundIds.has(clubId));
      expect(publishedWinner).toBeDefined();
      fixture.status = "played";
      fixture.homeGoals = publishedWinner === fixture.homeClubId ? 1 : 0;
      fixture.awayGoals = publishedWinner === fixture.awayClubId ? 1 : 0;
    }
    advanceOneDay(world);
    const secondRound = world.fixtures.filter((fixture) => fixture.competitionId === cupPack.id && fixture.stage === "Segunda eliminatoria");
    expect(secondRound).toHaveLength(28);
    expect(secondRound.map((fixture) => [nameById.get(fixture.homeClubId), nameById.get(fixture.awayClubId)])).toEqual(expectedSecondRound);
    expect(secondRound.map((fixture) => fixture.date)).toEqual(expectedSecondRoundDates);
    for (const fixture of secondRound) {
      fixture.status = "played";
      fixture.homeGoals = 1;
      fixture.awayGoals = 0;
    }
    advanceOneDay(world);
    const roundOf32 = world.fixtures.filter((fixture) => fixture.competitionId === cupPack.id && fixture.stage === "Dieciseisavos de final");
    expect(roundOf32).toHaveLength(16);
    const entrantsAtRoundOf32 = new Set(roundOf32.flatMap((fixture) => [fixture.homeClubId, fixture.awayClubId]));
    for (const name of ["FC Barcelona", "Real Sociedad", "Real Madrid", "Atlético de Madrid"]) {
      expect([...entrantsAtRoundOf32].map((id) => world.clubs.find((club) => club.id === id)?.name)).toContain(name);
    }

    const alternateWorld = createWorldFromDataPack(pack, 1602);
    const alternateFirstRound = alternateWorld.fixtures.filter((fixture) => fixture.competitionId === cupPack.id);
    for (const fixture of alternateFirstRound) {
      const alternateWinner = [fixture.homeClubId, fixture.awayClubId].find((clubId) => !officialSecondRoundIds.has(clubId))!;
      fixture.status = "played";
      fixture.homeGoals = alternateWinner === fixture.homeClubId ? 1 : 0;
      fixture.awayGoals = alternateWinner === fixture.awayClubId ? 1 : 0;
    }
    advanceOneDay(alternateWorld);
    const alternateSecondRound = alternateWorld.fixtures.filter((fixture) =>
      fixture.competitionId === cupPack.id && fixture.stage === "Segunda eliminatoria"
    );
    expect(alternateSecondRound).toHaveLength(28);
    const alternateEntrants = new Set(alternateSecondRound.flatMap((fixture) => [fixture.homeClubId, fixture.awayClubId]));
    expect(alternateEntrants.size).toBe(56);
    expect([...alternateEntrants].every((clubId) => !officialSecondRoundIds.has(clubId))).toBe(true);
  });

  it("adds the full 64-club 2026/27 DFB-Pokal field with the actual first-round draw", () => {
    const pack = createCatalogDataPack({ associationIds: ["germany"], includeLowerDivisions: true, legs: 2 });
    const cup = pack.domesticCompetitions?.find((entry) => entry.id === "germany-dfb-pokal-2026-27")!;
    expect(cup).toBeDefined();
    expect(cup.entrantClubIds).toHaveLength(64);
    expect(new Set(cup.entrantClubIds).size).toBe(64);
    expect(cup.cupRules?.fixedPairingsByRound?.[0]).toHaveLength(32);
    expect(Object.values(cup.cupRules!.entryRoundByClub).every((round) => round === 0)).toBe(true);
    expect(cup.cupRules?.winnerQualification?.competition).toBe("uel");
    const world = createWorldFromDataPack(pack, 1502);
    const firstRound = world.fixtures.filter((fixture) => fixture.competitionId === cup.id);
    expect(firstRound).toHaveLength(32);
    expect(firstRound.some((fixture) => fixture.date === "2026-09-01" || fixture.date === "2026-09-02")).toBe(true);
    expect(() => validateDataPack(pack)).not.toThrow();
  });

  it("builds the 44-club Coppa Italia bracket with preliminary, delayed and seeded entries", () => {
    const pack = createCatalogDataPack({ associationIds: ["italy"], includeLowerDivisions: true, legs: 2 });
    const cup = pack.domesticCompetitions?.find((entry) => entry.id === "italy-coppa-italia-2026-27")!;
    expect(cup).toBeDefined();
    expect(cup.entrantClubIds).toHaveLength(44);
    expect(new Set(cup.entrantClubIds).size).toBe(44);
    const entries = Object.values(cup.cupRules!.entryRoundByClub);
    expect(entries.filter((round) => round === 0)).toHaveLength(8);
    expect(entries.filter((round) => round === 1)).toHaveLength(28);
    expect(entries.filter((round) => round === 3)).toHaveLength(8);
    expect(cup.cupRules?.fixedPairingsByRound?.[0]).toHaveLength(4);
    const world = createWorldFromDataPack(pack, 1503);
    const preliminary = world.fixtures.filter((fixture) => fixture.competitionId === cup.id);
    expect(preliminary).toHaveLength(4);
    expect(preliminary.map((fixture) => fixture.date)).toEqual(["2026-08-09","2026-08-09","2026-08-09","2026-08-09"]);
    for (const fixture of preliminary) {
      fixture.status = "played"; fixture.homeGoals = 1; fixture.awayGoals = 0;
    }
    advanceOneDay(world);
    expect(world.fixtures.filter((fixture) => fixture.competitionId === cup.id && fixture.stage === "Trentaduesimi")).toHaveLength(16);
    expect(() => validateDataPack(pack)).not.toThrow();
  });

  it("includes the new federation-listed Spanish and Italian lower divisions without duplicate clubs", () => {
    const pack = createCatalogDataPack({ associationIds: ["spain", "italy"], includeLowerDivisions: true, legs: 2 });
    expect(pack.leagues.some((league) => league.name === "Primera Federación Group 2" && league.tier === 3)).toBe(true);
    expect(pack.leagues.filter((league) => league.name.startsWith("Serie D Girone "))).toHaveLength(9);
    expect(pack.leagues.filter((league) => league.name.startsWith("Serie D Girone ")).reduce((sum, league) => sum + league.clubIds.length, 0)).toBe(162);
    const segundaFederacion = pack.leagues.filter((league) => league.name.startsWith("Segunda Federación Group "));
    expect(segundaFederacion).toHaveLength(5);
    expect(segundaFederacion.reduce((sum, league) => sum + league.clubIds.length, 0)).toBe(90);
    expect(segundaFederacion.every((league) => league.seasonStart === "2026-09-06" && league.seasonEnd === "2027-05-09" && league.legs === 2)).toBe(true);
    expect(new Set(pack.clubs.map((club) => club.id)).size).toBe(pack.clubs.length);
  });

  it("builds a valid provisional data pack for a selected association and inherits its league calendar", () => {
    const pack = createCatalogDataPack({
      associationIds: ["spain"],
      includeLowerDivisions: true,
      legs: 2
    });
    expect(pack.kind).toBe("footy-universe-data-pack");
    expect(pack.clubs.length).toBe(203);
    expect(new Set(pack.clubs.map((club) => club.id)).size).toBe(pack.clubs.length);
    expect(pack.clubs.filter((club) => club.cupOnly).length).toBe(31);
    expect(pack.leagues).toHaveLength(9);
    expect(pack.leagues.every((league) => league.calendarType === "split-season")).toBe(true);
    expect(pack.leagues.every((league) => league.season === "2026/27")).toBe(true);
    const sourcedSegundaGroups = pack.leagues.filter((league) => league.name.startsWith("Segunda Federación Group "));
    expect(sourcedSegundaGroups).toHaveLength(5);
    expect(sourcedSegundaGroups.every((league) => league.seasonStart === "2026-09-06" && league.seasonEnd === "2027-05-09")).toBe(true);
    expect(pack.leagues.find((league) => league.associationId === "spain" && league.tier === 1)?.seasonStart).toBe("2026-08-15");
    expect(pack.leagues.find((league) => league.associationId === "spain" && league.tier === 2)?.seasonStart).toBe("2026-08-16");
    expect(pack.leagues.filter((league) => league.tier === 3).every((league) => league.seasonStart === "2026-08-01")).toBe(true);
    expect(pack.leagues.some((league) => league.verification === "verified")).toBe(true);
    expect(pack.leagues.some((league) => league.verification === "provisional")).toBe(true);
    expect(pack.assumptions?.length).toBeGreaterThan(0);
    expect(pack.coverage?.complete).toBe(false);
  });

  it("keeps calendar-year northern leagues separate from autumn-to-spring leagues", () => {
    const pack = createCatalogDataPack({
      associationIds: ["norway", "finland", "sweden", "lithuania", "england"],
      includeLowerDivisions: false,
      legs: 2
    });
    const leagueFor = (id: string) => pack.leagues.find((league) => league.associationId === id)!;
    for (const country of ["norway", "finland", "sweden", "lithuania"]) {
      expect(leagueFor(country).calendarType).toBe("calendar-year");
      expect(leagueFor(country).season).toBe("2026");
    }
    expect(leagueFor("norway").seasonStart).toBe("2026-03-14");
    expect(leagueFor("norway").seasonEnd).toBe("2026-12-06");
    expect(leagueFor("finland").seasonStart).toBe("2026-04-04");
    expect(leagueFor("sweden").seasonStart).toBe("2026-04-04");
    expect(leagueFor("lithuania").seasonStart).toBe("2026-03-01");
    expect(leagueFor("england").calendarType).toBe("split-season");
    expect(leagueFor("england").season).toBe("2026/27");
    expect(leagueFor("england").seasonStart).toBe("2026-08-21");
    expect(leagueFor("england").seasonEnd).toBe("2027-05-30");
  });

  it("creates an importable world and persists the assumptions used by the builder", () => {
    const pack = createCatalogDataPack({
      associationIds: ["spain"],
      includeLowerDivisions: false,
      legs: 2
    });
    const world = createWorldFromDataPack(pack, 500);
    expect(world.dataMode).toBe("real_data_pack");
    expect(world.clubs).toHaveLength(117);
    expect(world.leagues).toHaveLength(1);
    expect(world.fixtures).toHaveLength(436);
    expect(world.dataAssumptions).toEqual(pack.assumptions);
    expect(world.leagues[0].calendarType).toBe("split-season");
  });
});

describe("UEFA domestic access-list qualification", () => {
  it("contains all 55 associations and preserves the Liechtenstein cup-only and Russia-suspended allocations", () => {
    expect(UEFA_ACCESS_LIST_2027_28).toHaveLength(55);
    expect(new Set(UEFA_ACCESS_LIST_2027_28.map((row) => row.rank)).size).toBe(55);
    const liechtenstein = UEFA_ACCESS_LIST_2027_28.find((row) => row.associationId === "liechtenstein")!;
    expect(liechtenstein.uclLeaguePhase + liechtenstein.uclQualifying + liechtenstein.uelLeaguePhase +
      liechtenstein.uelQualifying + liechtenstein.ueclPlayOffs + liechtenstein.ueclQualifying).toBe(1);
    expect(liechtenstein.ueclQualifyingRound).toBe("Q1");
    const russia = UEFA_ACCESS_LIST_2027_28.find((row) => row.associationId === "russia")!;
    expect(russia.uclLeaguePhase + russia.uclQualifying + russia.uelLeaguePhase +
      russia.uelQualifying + russia.ueclPlayOffs + russia.ueclQualifying).toBe(0);
    expect(getUefaAssociationRoutes("russia")).toHaveLength(0);
    for (const row of UEFA_ACCESS_LIST_2027_28) {
      const expectedSlots = row.uclLeaguePhase + row.uclQualifying + row.uelLeaguePhase +
        row.uelQualifying + row.ueclPlayOffs + row.ueclQualifying;
      expect(getUefaAssociationRoutes(row.associationId)).toHaveLength(expectedSlots);
    }
    expect(getUefaAssociationRoutes("belgium").map((route) => [route.competition, route.entryStage, route.entryRound]))
      .toEqual([["ucl", "league-phase", undefined], ["ucl", "qualifying", "Q3"],
        ["uel", "play-offs", undefined], ["uel", "qualifying", "Q2"], ["uecl", "qualifying", "Q2"]]);
    expect(getUefaAssociationRoutes("england").map((route) => [route.competition, route.sourceSelector, route.entryStage]))
      .toEqual([["ucl", "league-position", "league-phase"], ["ucl", "league-position", "league-phase"],
        ["ucl", "league-position", "league-phase"], ["ucl", "league-position", "league-phase"],
        ["uel", "cup-winner", "league-phase"], ["uel", "league-position", "league-phase"],
        ["uecl", "cup-winner", "play-offs"]]);
  });

  it("waits for the domestic season to finish and assigns the 2027/28 Spanish base places", () => {
    const pack = createCatalogDataPack({ associationIds: ["spain"], includeLowerDivisions: false, legs: 2 });
    const world = createWorldFromDataPack(pack, 910);
    const league = world.leagues[0];
    expect(resolveDomesticUefaQualifications(world, "2027/28", ["spain"])).toHaveLength(0);
    const fixtures = world.fixtures.filter((fixture) => fixture.competitionId === league.id);
    for (const fixture of fixtures) {
      fixture.status = "played";
      fixture.homeGoals = 1;
      fixture.awayGoals = 0;
    }
    const copaDelRey = world.competitions.find((competition) => competition.id === "spain-copa-del-rey-2026-27")!;
    copaDelRey.status = "completed";
    copaDelRey.winnerClubId = copaDelRey.entrantClubIds[0];
    const qualifiers = resolveDomesticUefaQualifications(world, "2027/28", ["spain"]);
    expect(qualifiers.filter((record) => record.competition === "ucl")).toHaveLength(4);
    expect(qualifiers.filter((record) => record.competition === "uel")).toHaveLength(2);
    expect(qualifiers.some((record) => record.sourceSelector === "cup-winner" && record.competition === "uel")).toBe(true);
    expect(qualifiers.filter((record) => record.competition === "uecl")).toHaveLength(1);
    expect(qualifiers.filter((record) => record.competition === "ucl").every((record) => record.entryStage === "league-phase")).toBe(true);
    expect(qualifiers.find((record) => record.competition === "uel" && record.sourceSelector === "league-position")?.domesticPosition).toBe(5);
    expect(qualifiers.find((record) => record.competition === "uecl")?.domesticPosition).toBe(6);
    expect(new Set(qualifiers.map((record) => record.clubId)).size).toBe(qualifiers.length);
    expect(world.competitions.find((competition) => competition.id === "uefa-champions-league")?.entrantClubIds).toHaveLength(4);
    expect(world.competitions.find((competition) => competition.id === "uefa-europa-league")?.entrantClubIds).toHaveLength(2);
  });

  it("replaces a cup winner already qualified for the Champions League with the next league clubs", () => {
    const pack = createCatalogDataPack({ associationIds: ["spain"], includeLowerDivisions: false, legs: 2 });
    const world = createWorldFromDataPack(pack, 912);
    const league = world.leagues[0];
    const fixtures = world.fixtures.filter((fixture) => fixture.competitionId === league.id);
    for (const fixture of fixtures) {
      fixture.status = "played";
      fixture.homeGoals = 1;
      fixture.awayGoals = 0;
    }
    const leagueWinner = getLeagueTable(world, league.id)[0].clubId;
    const copaDelRey = world.competitions.find((competition) => competition.id === "spain-copa-del-rey-2026-27")!;
    copaDelRey.status = "completed";
    copaDelRey.winnerClubId = leagueWinner;
    const qualifiers = resolveDomesticUefaQualifications(world, "2027/28", ["spain"]);
    const uelQualifiers = qualifiers.filter((record) => record.competition === "uel");
    const ueclQualifier = qualifiers.find((record) => record.competition === "uecl");
    expect(uelQualifiers).toHaveLength(2);
    expect(uelQualifiers.map((record) => record.domesticPosition)).toEqual([5, 6]);
    expect(ueclQualifier?.domesticPosition).toBe(7);
    expect(uelQualifiers.some((record) => record.sourceSelector === "cup-winner-replacement")).toBe(true);
    expect(new Set(qualifiers.map((record) => record.clubId)).size).toBe(qualifiers.length);
  });

  it("assigns calendar-year association places when Norway's season rolls over in January", () => {
    const pack = createCatalogDataPack({ associationIds: ["norway"], includeLowerDivisions: false, legs: 1 });
    const world = createWorldFromDataPack(pack, 913);
    const league = world.leagues[0];
    const fixtures = world.fixtures.filter((fixture) => fixture.competitionId === league.id);
    for (const fixture of fixtures) {
      fixture.status = "played";
      fixture.homeGoals = 1;
      fixture.awayGoals = 0;
    }
    beginCalendarYearSeason(world, "2027-01-01");
    const qualifiers = world.uefaQualifications?.filter((record) =>
      record.associationId === "norway" && record.season === "2027/28"
    ) ?? [];
    expect(qualifiers).toHaveLength(4);
    expect(qualifiers.filter((record) => record.competition === "ucl").map((record) => record.entryRound)).toEqual([undefined, "Q2"]);
    expect(qualifiers.filter((record) => record.competition === "uecl").every((record) => record.entryRound === "Q2")).toBe(true);
    expect(world.leagues[0].season).toBe("2027");
    expect(world.competitions.find((competition) => competition.id === "uefa-champions-league")?.season).toBe("2027/28");
  });

  it("schedules two-leg UEFA qualifying ties and transfers UCL Champions Path losers into the UECL Champions Path", () => {
    const pack = createCatalogDataPack({ associationIds: ["norway"], includeLowerDivisions: false, legs: 2 });
    const world = createWorldFromDataPack(pack, 1701);
    const entrants = world.clubs.slice(0, 4);
    world.uefaQualifications = entrants.map((club, index) => ({
      id: "qualification-" + index, season: "2027/28", associationId: "norway", associationRank: 15,
      clubId: club.id, competition: "ucl" as const, entryStage: "qualifying" as const, entryRound: "Q1" as const,
      path: "champions" as const, sourceSelector: "league-position" as const, domesticPosition: index + 1,
      accessListSeason: "2027/28", currentRound: "Q1" as const, status: "provisional" as const
    }));
    const created = scheduleUefaQualifyingDraws(world, "2027/28");
    expect(created).toBe(4);
    const firstLegs = world.fixtures.filter((fixture) => fixture.competitionId === "uefa-champions-league" &&
      fixture.stage === "Qualifying · Champions Path · Q1" && fixture.leg === 1);
    expect(firstLegs).toHaveLength(2);
    const firstLegWinners = new Set(firstLegs.map((fixture) => fixture.homeClubId));
    const firstStageFixtures = world.fixtures.filter((fixture) => fixture.competitionId === "uefa-champions-league" &&
      fixture.stage === "Qualifying · Champions Path · Q1");
    for (const fixture of firstStageFixtures) {
      fixture.status = "played";
      if (fixture.leg === 1) {
        fixture.homeGoals = 2;
        fixture.awayGoals = 0;
      } else {
        fixture.homeGoals = 0;
        fixture.awayGoals = 1;
      }
    }
    const resolvedTies = progressUefaQualifying(world, "2027/28");
    expect(resolvedTies).toBe(2);
    const championsWinners = world.uefaQualifications!.filter((record) =>
      record.competition === "ucl" && record.path === "champions" && record.currentRound === "Q2"
    );
    const transferredLosers = world.uefaQualifications!.filter((record) =>
      record.competition === "uecl" && record.path === "champions" && record.currentRound === "Q2"
    );
    expect(championsWinners).toHaveLength(2);
    expect(transferredLosers).toHaveLength(2);
    expect(transferredLosers.every((record) => record.sourceSelector === "uefa-transfer")).toBe(true);
    expect(transferredLosers.every((record) => record.status === "scheduled")).toBe(true);
    expect(transferredLosers.some((record) => firstLegWinners.has(record.clubId))).toBe(false);
    expect(world.fixtures.filter((fixture) => fixture.competitionId === "uefa-champions-league" &&
      fixture.stage === "Qualifying · Champions Path · Q2")).toHaveLength(2);
    expect(world.fixtures.filter((fixture) => fixture.competitionId === "uefa-conference-league" &&
      fixture.stage === "Qualifying · Champions Path · Q2")).toHaveLength(2);
  });

  it("uses the Liechtenstein Cup winner for its only 2027/28 European place", () => {
    const pack = createCatalogDataPack({ associationIds: ["liechtenstein"], includeLowerDivisions: false, legs: 2 });
    const world = createWorldFromDataPack(pack, 911);
    const cup = world.competitions.find((competition) => competition.associationId === "liechtenstein")!;
    cup.status = "completed";
    cup.winnerClubId = cup.entrantClubIds[0];
    const qualifiers = resolveDomesticUefaQualifications(world, "2027/28", ["liechtenstein"]);
    expect(qualifiers).toHaveLength(1);
    expect(qualifiers[0]).toMatchObject({
      associationId: "liechtenstein", associationRank: 42,
      competition: "uecl", sourceSelector: "cup-winner", entryRound: "Q1"
    });
    expect(qualifiers[0].clubId).toBe(cup.winnerClubId);
  });
});

describe("Country-specific league formats", () => {
  it("applies researched 2026/27 split rules to matching top-flight club counts", () => {
    const expected: Array<{ associationId: string; legs: number; rounds: number; sizes: number[]; groupLegs: number[] }> = [
      { associationId: "albania", legs: 3, rounds: 27, sizes: [6, 4], groupLegs: [2, 3] },
      { associationId: "cyprus", legs: 2, rounds: 26, sizes: [6, 8], groupLegs: [2, 1] },
      { associationId: "greece", legs: 2, rounds: 26, sizes: [4, 4, 6], groupLegs: [2, 2, 2] },
      { associationId: "austria", legs: 2, rounds: 22, sizes: [6, 6], groupLegs: [2, 2] },
      { associationId: "bulgaria", legs: 2, rounds: 26, sizes: [4, 4, 6], groupLegs: [2, 2, 1] },
      { associationId: "czechia", legs: 2, rounds: 30, sizes: [6, 4, 6], groupLegs: [1, 0, 1] },
      { associationId: "denmark", legs: 2, rounds: 22, sizes: [6, 6], groupLegs: [2, 2] },
      { associationId: "romania", legs: 2, rounds: 30, sizes: [6, 10], groupLegs: [2, 1] },
      { associationId: "scotland", legs: 3, rounds: 33, sizes: [6, 6], groupLegs: [1, 1] },
      { associationId: "switzerland", legs: 3, rounds: 33, sizes: [6, 6], groupLegs: [1, 1] },
      { associationId: "wales", legs: 2, rounds: 30, sizes: [6, 4, 6], groupLegs: [1, 1, 1] },
      { associationId: "finland", legs: 2, rounds: 22, sizes: [6, 6], groupLegs: [2, 1] },
      { associationId: "northern-ireland", legs: 3, rounds: 33, sizes: [6, 6], groupLegs: [1, 1] }
    ];
    for (const item of expected) {
      const profile = DOMESTIC_LEAGUE_FORMATS.find((entry) =>
        entry.associationId === item.associationId &&
        entry.regularLegs === item.legs &&
        (entry.expectedTeams - 1) * entry.regularLegs === item.rounds
      )!;
      expect(profile.regularLegs).toBe(item.legs);
      expect((profile.expectedTeams - 1) * profile.regularLegs).toBe(item.rounds);
      expect(profile.splitGroupSizes).toEqual(item.sizes);
      expect(profile.splitGroupLegs).toEqual(item.groupLegs);
    }
    expect(DOMESTIC_LEAGUE_FORMATS.find((entry) => entry.associationId === "albania")?.splitPointsPolicy).toBe("halve-floor");
    expect(DOMESTIC_LEAGUE_FORMATS.find((entry) => entry.associationId === "austria")?.splitPointsPolicy).toBe("carry");
    expect(DOMESTIC_LEAGUE_FORMATS.find((entry) => entry.associationId === "romania")?.splitGoalDifferencePolicy).toBe("reset");
    for (const [associationId, sourceDomain, start, end] of [
      ["france", "ligue1.com", "2026-08-21", "2027-05-29"],
      ["portugal", "ligaportugal.pt", "2026-08-09", "2027-05-16"],
      ["turkiye", "tff.org", "2026-08-14", "2027-05-23"]
    ] as const) {
      const profile = DOMESTIC_LEAGUE_FORMATS.find((entry) => entry.associationId === associationId)!;
      expect(profile.expectedTeams).toBe(18);
      expect(profile.regularLegs).toBe(2);
      expect(profile.splitGroupSizes).toEqual([]);
      expect(profile.formatVerification).toBe("verified");
      expect(profile.seasonStart).toBe(start);
      expect(profile.seasonEnd).toBe(end);
      expect(profile.formatSource).toContain(sourceDomain);
    }
    const cyprus = DOMESTIC_LEAGUE_FORMATS.find((entry) => entry.associationId === "cyprus")!;
    expect(cyprus.formatVerification).toBe("verified");
    expect(cyprus.splitPointsPolicy).toBe("carry");
    expect(cyprus.splitGroupHomeTargets).toEqual([[], [4, 4, 4, 4, 3, 3, 3, 3]]);
    expect(cyprus.seasonStart).toBe("2026-08-29");
    expect(cyprus.seasonEnd).toBe("2027-05-23");
    const greece = DOMESTIC_LEAGUE_FORMATS.find((entry) => entry.associationId === "greece")!;
    expect(greece.formatVerification).toBe("provisional");
    expect(greece.splitGroupPointsPolicies).toEqual(["carry", "halve-nearest", "carry"]);
  });

  it("uses the 2026/27 Cymru Premier three-conference split and carries first-phase points", () => {
    const pack = createCatalogDataPack({ associationIds: ["wales"], includeLowerDivisions: false, legs: 1 });
    const league = pack.leagues[0];
    expect(league.clubIds).toHaveLength(16);
    expect(league.legs).toBe(2);
    expect(league.splitAfterRounds).toBe(30);
    expect(league.splitGroupSizes).toEqual([6, 4, 6]);
    expect(league.splitGroupLegs).toEqual([1, 1, 1]);
    expect(league.splitGroupNames).toEqual(["Championship Conference", "Play-Off Conference", "Relegation Conference"]);
    expect(league.splitPointsPolicy).toBe("carry");
    expect(league.splitGoalDifferencePolicy).toBe("carry");
    expect(league.formatVerification).toBe("verified");
    expect(league.formatSource).toContain("faw.cymru");
  });

  it("uses Finland's 2026 calendar-year league and the 22 + 10/5 continuation format", () => {
    const pack = createCatalogDataPack({ associationIds: ["finland"], includeLowerDivisions: false, legs: 1 });
    const league = pack.leagues[0];
    expect(league.calendarType).toBe("calendar-year");
    expect(league.season).toBe("2026");
    expect(league.seasonStart).toBe("2026-04-04");
    expect(league.seasonEnd).toBe("2026-11-08");
    expect(league.legs).toBe(2);
    expect(league.splitAfterRounds).toBe(22);
    expect(league.splitGroupSizes).toEqual([6, 6]);
    expect(league.splitGroupLegs).toEqual([2, 1]);
    expect(league.splitPointsPolicy).toBe("carry");
    expect(league.splitGoalDifferencePolicy).toBe("carry");
  });

  it("uses the 2026/27 NIFL Premiership 33-match phase plus five matches in each six-team section", () => {
    const pack = createCatalogDataPack({ associationIds: ["northern-ireland"], includeLowerDivisions: false, legs: 1 });
    const league = pack.leagues[0];
    expect(league.clubIds).toHaveLength(12);
    expect(league.legs).toBe(3);
    expect(league.splitAfterRounds).toBe(33);
    expect(league.splitGroupSizes).toEqual([6, 6]);
    expect(league.splitGroupLegs).toEqual([1, 1]);
    expect(league.splitPointsPolicy).toBe("carry");
    expect(league.formatVerification).toBe("verified");
    expect(league.formatSource).toContain("nifootballleague.com");
    expect(league.formatNotes?.some((note) => note.includes("European play-off"))).toBe(true);
  });

  it("models Allsvenskan and Eliteserien as calendar-year single-table 16-club leagues", () => {
    const sweden = createCatalogDataPack({ associationIds: ["sweden"], includeLowerDivisions: false, legs: 1 }).leagues[0];
    const norway = createCatalogDataPack({ associationIds: ["norway"], includeLowerDivisions: false, legs: 1 }).leagues[0];
    for (const league of [sweden, norway]) {
      expect(league.clubIds).toHaveLength(16);
      expect(league.calendarType).toBe("calendar-year");
      expect(league.season).toBe("2026");
      expect(league.legs).toBe(2);
      expect(league.splitAfterRounds).toBeUndefined();
      expect(league.splitGroups).toBeUndefined();
      expect(league.splitGroupSizes).toBeUndefined();
    }
    expect(sweden.seasonStart).toBe("2026-04-04");
    expect(sweden.seasonEnd).toBe("2026-11-29");
    expect(norway.seasonStart).toBe("2026-03-14");
    expect(norway.seasonEnd).toBe("2026-12-06");
  });

  it("uses country profiles instead of the generic round-robin selector", () => {
    const albania = createCatalogDataPack({ associationIds: ["albania"], includeLowerDivisions: false, legs: 2 });
    const austria = createCatalogDataPack({ associationIds: ["austria"], includeLowerDivisions: false, legs: 1 });
    const scotland = createCatalogDataPack({ associationIds: ["scotland"], includeLowerDivisions: false, legs: 2 });
    expect(albania.leagues[0].legs).toBe(3);
    expect(albania.leagues[0].splitAfterRounds).toBe(27);
    expect(albania.leagues[0].splitPointsPolicy).toBe("halve-floor");
    expect(austria.leagues[0].legs).toBe(2);
    expect(austria.leagues[0].splitGroupLegs).toEqual([2, 2]);
    expect(austria.leagues[0].splitPointsPolicy).toBe("carry");
    expect(scotland.leagues[0].legs).toBe(3);
    expect(scotland.leagues[0].splitAfterRounds).toBe(33);
  });

  it("builds Cyprus's sourced 2026/27 fixture phases and lower-group home allocation", () => {
    const pack = createCatalogDataPack({ associationIds: ["cyprus"], includeLowerDivisions: false, legs: 1 });
    const leaguePack = pack.leagues[0];
    expect(leaguePack.legs).toBe(2);
    expect(leaguePack.seasonStart).toBe("2026-08-29");
    expect(leaguePack.seasonEnd).toBe("2027-05-23");
    expect(leaguePack.splitPointsPolicy).toBe("carry");
    expect(leaguePack.splitGroupHomeTargets).toEqual([[], [4, 4, 4, 4, 3, 3, 3, 3]]);

    const world = createWorldFromDataPack(pack, 812);
    const league = world.leagues[0];
    const regular = world.fixtures.filter((fixture) => fixture.competitionId === league.id);
    expect(regular).toHaveLength(182);
    for (const fixture of regular) {
      fixture.status = "played";
      fixture.homeGoals = 1;
      fixture.awayGoals = 0;
    }
    const tableAtSplit = getLeagueTable(world, league.id);
    const lowerGroupIds = tableAtSplit.slice(6).map((row) => row.clubId);
    world.date = regular.map((fixture) => fixture.date).sort().at(-1)!;
    advanceOneDay(world);

    const lowerFixtures = world.fixtures.filter((fixture) => fixture.competitionId === league.id && fixture.stage === "Relegation group");
    expect(lowerFixtures).toHaveLength(28);
    const homeCounts = new Map(lowerGroupIds.map((id) => [id, lowerFixtures.filter((fixture) => fixture.homeClubId === id).length]));
    expect(lowerGroupIds.map((id) => homeCounts.get(id))).toEqual([4, 4, 4, 4, 3, 3, 3, 3]);
  });

  it("uses different points carry rules for Greece's 2026/27 final groups", () => {
    const pack = createCatalogDataPack({ associationIds: ["greece"], includeLowerDivisions: false, legs: 1 });
    expect(pack.leagues[0].splitGroupPointsPolicies).toEqual(["carry", "halve-nearest", "carry"]);
    expect(pack.leagues[0].formatVerification).toBe("provisional");
    const world = createWorldFromDataPack(pack, 813);
    const league = world.leagues[0];
    const regular = world.fixtures.filter((fixture) => fixture.competitionId === league.id);
    for (const fixture of regular) {
      fixture.status = "played";
      fixture.homeGoals = 1;
      fixture.awayGoals = 0;
    }
    const tableAtSplit = getLeagueTable(world, league.id);
    const regularPoints = new Map(tableAtSplit.map((row) => [row.clubId, row.points]));
    world.date = regular.map((fixture) => fixture.date).sort().at(-1)!;
    advanceOneDay(world);
    const groupFixtures = world.fixtures.filter((fixture) => fixture.competitionId === league.id && fixture.stage !== "Regular season");
    for (const fixture of groupFixtures) {
      fixture.status = "played";
      fixture.homeGoals = 0;
      fixture.awayGoals = 0;
    }
    const finalTable = getLeagueTable(world, league.id);
    for (const row of finalTable) {
      const pointsBefore = regularPoints.get(row.clubId)!;
      const expectedCarry = row.groupName === "European play-offs" ? Math.round(pointsBefore / 2) : pointsBefore;
      const phaseDrawPoints = row.groupName === "Relegation play-outs" ? 10 : 6;
      expect(row.points).toBe(expectedCarry + phaseDrawPoints);
    }
  });

  it("enforces Bulgaria's three-home/two-away allocation in the six-team lower group", () => {
    const clubIds = ["ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth"];
    const fixtures = generateRoundRobinFixtures(clubIds, "bulgaria-lower", "2027-04-01", 1, 91, "2026/27", "Relegation group", [3, 3, 3, 2, 2, 2]);
    const homeCounts = new Map(clubIds.map((id) => [id, fixtures.filter((fixture) => fixture.homeClubId === id).length]));
    expect(clubIds.map((id) => homeCounts.get(id))).toEqual([3, 3, 3, 2, 2, 2]);
  });

  it("makes placement play-off draws open and reproducibly random, not standings-seeded", () => {
    const entrants = ["seventh", "eighth", "ninth", "tenth"];
    const fixtures = generateSeededKnockoutRound(
      entrants, "czech-league", "Placement play-off · Semi-final",
      "2027-05-01", 5, true, "2026/27"
    );
    const firstLegs = fixtures.filter((fixture) => fixture.leg === 1);
    const pairKeys = firstLegs.map((fixture) =>
      [fixture.homeClubId, fixture.awayClubId].sort().join("|")
    ).sort();
    expect(pairKeys).toEqual(["eighth|seventh", "ninth|tenth"]);
    expect(new Set(firstLegs.flatMap((fixture) => [fixture.homeClubId, fixture.awayClubId]))).toEqual(new Set(entrants));
    expect(fixtures).toHaveLength(4);
    expect(fixtures.every((fixture) => fixture.stage === "Placement play-off · Semi-final")).toBe(true);
    expect(generateSeededKnockoutRound(
      entrants, "czech-league", "Placement play-off · Semi-final",
      "2027-05-01", 5, true, "2026/27"
    )).toEqual(fixtures);
    expect(HOME_ADVANTAGE_RATING_POINTS).toBe(3);
  });

  it("rejects a split-group play-off unless the four-team knockout group is explicit", () => {
    const pack = makePack();
    pack.leagues[0].legs = 1;
    pack.leagues[0].splitAfterRounds = 3;
    pack.leagues[0].splitGroups = 2;
    pack.leagues[0].splitGroupSizes = [2, 2];
    pack.leagues[0].splitGroupLegs = [1, 0];
    pack.leagues[0].splitPointsPolicy = "carry";
    pack.leagues[0].splitGoalDifferencePolicy = "carry";
    expect(() => createWorldFromDataPack(pack)).toThrow(/valid meeting count|four-club split group/);
  });
});

describe("Footy Universe core", () => {
  it("registers all 55 UEFA associations and a country-specific player-name pool for each", () => {
    expect(ASSOCIATIONS).toHaveLength(55);
    expect(Object.keys(NATION_NAME_POOLS)).toHaveLength(55);
    for (const association of ASSOCIATIONS) {
      const pool = NATION_NAME_POOLS[association.id];
      expect(pool.given.length).toBeGreaterThanOrEqual(100);
      expect(pool.family.length).toBeGreaterThanOrEqual(90);
      expect(pool.sourceLocales.length).toBeGreaterThan(0);
    }
  });

  it("creates deterministic generated names for the selected nationality", () => {
    const name1 = createFullName("italy", () => 0.2);
    const name2 = createFullName("italy", () => 0.2);
    expect(name1).toBe(name2);
    expect(name1).not.toBe("");
  });

  it("starts with no clubs rather than generated or placeholder club identities", () => {
    const world = createEmptyWorld(21);
    expect(world.dataMode).toBe("empty");
    expect(world.clubs).toHaveLength(0);
    expect(world.players).toHaveLength(0);
    expect(world.leagues).toHaveLength(0);
    expect(world.fixtures).toHaveLength(0);
    expect(world.associations).toHaveLength(55);
  });

  it("generates a valid double round robin for even-sized divisions", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const fixtures = generateRoundRobinFixtures(ids, "test", "2026-08-01", 2, 99, "2026/27");
    expect(fixtures).toHaveLength(30);
    for (const id of ids) expect(fixtures.filter((fixture) => fixture.homeClubId === id || fixture.awayClubId === id)).toHaveLength(10);
    const pairCounts = new Map<string, number>();
    for (const fixture of fixtures) {
      const key = [fixture.homeClubId, fixture.awayClubId].sort().join("|");
      pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
    }
    expect(pairCounts.size).toBe(15);
    expect([...pairCounts.values()].every((count) => count === 2)).toBe(true);
  });

  it("generates bye rounds for odd-sized divisions", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const fixtures = generateRoundRobinFixtures(ids, "odd", "2026-08-01", 2, 11);
    expect(fixtures).toHaveLength(20);
    for (const id of ids) expect(fixtures.filter((fixture) => fixture.homeClubId === id || fixture.awayClubId === id)).toHaveLength(8);
  });

  it("keeps historical and current-season fixture IDs distinct", () => {
    const firstSeason = generateRoundRobinFixtures(["a", "b", "c", "d"], "multi-season", "2026-08-01", 2, 9, "2026/27");
    const secondSeason = generateRoundRobinFixtures(["a", "b", "c", "d"], "multi-season", "2027-08-01", 2, 9, "2027/28");
    const ids = [...firstSeason, ...secondSeason].map((fixture) => fixture.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(firstSeason.every((fixture) => fixture.id.includes("2026-27"))).toBe(true);
    expect(secondSeason.every((fixture) => fixture.id.includes("2027-28"))).toBe(true);
  });

  it("generates three full meetings per opponent for triple round robins", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const fixtures = generateRoundRobinFixtures(ids, "triple", "2026-02-01", 3, 61, "2026");
    expect(fixtures).toHaveLength(45);
    for (const id of ids) expect(fixtures.filter((fixture) => fixture.homeClubId === id || fixture.awayClubId === id)).toHaveLength(15);
    expect(new Set(fixtures.map((fixture) => fixture.leg))).toEqual(new Set([1, 2, 3]));
    const pairCounts = new Map<string, number>();
    for (const fixture of fixtures) {
      const key = [fixture.homeClubId, fixture.awayClubId].sort().join("|");
      pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
    }
    expect(pairCounts.size).toBe(15);
    expect([...pairCounts.values()].every((count) => count === 3)).toBe(true);
  });

  it("uses Croatia's four-leg profile and supports a four-meeting generic World Builder baseline", () => {
    const croatiaPack = createCatalogDataPack({
      associationIds: ["croatia"], includeLowerDivisions: false, legs: 2
    });
    const croatiaLeague = croatiaPack.leagues.find((league) =>
      league.associationId === "croatia" && league.tier === 1
    )!;
    expect(croatiaLeague.clubIds).toHaveLength(10);
    expect(croatiaLeague.legs).toBe(4);
    const croatiaWorld = createWorldFromDataPack(croatiaPack, 1809);
    const croatiaFixtures = croatiaWorld.fixtures.filter((fixture) => fixture.competitionId === croatiaLeague.id);
    expect(croatiaFixtures).toHaveLength(180);
    expect(new Set(croatiaFixtures.map((fixture) => fixture.leg))).toEqual(new Set([1, 2, 3, 4]));

    const genericPack = createCatalogDataPack({
      associationIds: ["montenegro"], includeLowerDivisions: false, legs: 4
    });
    const genericLeague = genericPack.leagues.find((league) =>
      league.associationId === "montenegro" && league.tier === 1
    )!;
    expect(genericLeague.legs).toBe(4);
    const genericWorld = createWorldFromDataPack(genericPack, 1810);
    const genericFixtures = genericWorld.fixtures.filter((fixture) => fixture.competitionId === genericLeague.id);
    expect(genericFixtures).toHaveLength((genericLeague.clubIds.length * (genericLeague.clubIds.length - 1) / 2) * 4);
    expect(new Set(genericFixtures.map((fixture) => fixture.leg))).toEqual(new Set([1, 2, 3, 4]));
  });

  it("generates four complete meetings per opponent for a quadruple round robin", () => {
    const ids = ["dinamo", "hajduk", "gorica", "istra", "lokomotiva", "osijek", "rijeka", "rudes", "slaven", "varazdin"];
    const fixtures = generateRoundRobinFixtures(ids, "hnl", "2026-07-31", 4, 812, "2026/27");
    expect(fixtures).toHaveLength(180);
    expect(new Set(fixtures.map((fixture) => fixture.leg))).toEqual(new Set([1, 2, 3, 4]));
    for (const id of ids) {
      const clubFixtures = fixtures.filter((fixture) => fixture.homeClubId === id || fixture.awayClubId === id);
      expect(clubFixtures).toHaveLength(36);
      expect(clubFixtures.filter((fixture) => fixture.homeClubId === id)).toHaveLength(18);
      expect(clubFixtures.filter((fixture) => fixture.awayClubId === id)).toHaveLength(18);
    }
    const pairCounts = new Map<string, { total: number; home: number }>();
    for (const fixture of fixtures) {
      const key = [fixture.homeClubId, fixture.awayClubId].sort().join("|");
      const counts = pairCounts.get(key) ?? { total: 0, home: 0 };
      counts.total += 1;
      if (fixture.homeClubId === key.split("|")[0]) counts.home += 1;
      pairCounts.set(key, counts);
    }
    expect(pairCounts.size).toBe(45);
    expect([...pairCounts.values()].every((counts) => counts.total === 4 && counts.home === 2)).toBe(true);
  });

  it("starts final groups after the regular phase and applies the declared carry rules", () => {
    const pack = makePack();
    const league = pack.leagues[0];
    league.legs = 1;
    league.splitAfterRounds = 3;
    league.splitGroups = 2;
    league.splitGroupSizes = [2, 2];
    league.splitGroupLegs = [1, 1];
    league.splitGroupNames = ["Championship group", "Relegation group"];
    league.splitPointsPolicy = "halve-floor";
    league.splitGoalDifferencePolicy = "reset";
    const world = createWorldFromDataPack(pack);
    expect(world.leagues[0].splitPointsPolicy).toBe("halve-floor");
    expect(world.leagues[0].splitGoalDifferencePolicy).toBe("reset");
    const regular = world.fixtures.filter((fixture) => fixture.competitionId === league.id);
    expect(regular).toHaveLength(6);
    expect(regular.every((fixture) => fixture.stage === "Regular season")).toBe(true);
    for (const fixture of regular) {
      fixture.status = "played";
      fixture.homeGoals = 1;
      fixture.awayGoals = 0;
    }

    const tableAtSplit = getLeagueTable(world, league.id);
    const pointsAtSplit = new Map<string, number>(tableAtSplit.map((row) => [row.clubId, row.points]));
    world.date = regular.map((fixture) => fixture.date).sort().at(-1)!;
    advanceOneDay(world);

    const groupFixtures = world.fixtures.filter((fixture) => fixture.competitionId === league.id && fixture.stage !== "Regular season");
    expect(groupFixtures).toHaveLength(2);
    expect(new Set(groupFixtures.map((fixture) => fixture.stage))).toEqual(new Set(["Championship group", "Relegation group"]));
    const clubsByGroup = new Map<string, Set<string>>();
    for (const fixture of groupFixtures) {
      const groupClubs = clubsByGroup.get(fixture.stage) ?? new Set<string>();
      groupClubs.add(fixture.homeClubId);
      groupClubs.add(fixture.awayClubId);
      clubsByGroup.set(fixture.stage, groupClubs);
    }
    expect([...clubsByGroup.values()].every((groupClubs) => groupClubs.size === 2)).toBe(true);

    for (const fixture of groupFixtures) {
      fixture.status = "played";
      fixture.homeGoals = 0;
      fixture.awayGoals = 0;
    }
    const finalTable = getLeagueTable(world, league.id);
    expect(finalTable).toHaveLength(4);
    expect(finalTable.every((row) => row.groupName !== undefined && row.groupPosition !== undefined)).toBe(true);
    for (const row of finalTable) {
      expect(row.points).toBe(Math.floor(pointsAtSplit.get(row.clubId)! / 2) + 1);
      expect(row.goalsFor).toBe(0);
      expect(row.goalsAgainst).toBe(0);
    }
    expect(finalTable.map((row) => row.position)).toEqual([1, 2, 3, 4]);
    expect(finalTable.map((row) => row.groupPosition).sort()).toEqual([1, 1, 2, 2]);
  });

  it("only advances player lifecycle for leagues whose season calendar rolls over", () => {
    const pack = makePack();
    const calendarClubIds = ["calendar-club-a", "calendar-club-b", "calendar-club-c", "calendar-club-d"];
    pack.clubs.push(...calendarClubIds.map((id, index) => ({
      id, name: "Calendar Club " + (index + 1), nation: "finland",
      leagueId: "calendar-league", baseRating: 58 + index
    })));
    pack.leagues.push({
      id: "calendar-league", associationId: "finland", name: "Calendar-year test league",
      tier: 1, clubIds: calendarClubIds, legs: 2, season: "2026", calendarType: "calendar-year",
      seasonStart: "2026-02-01", seasonEnd: "2026-11-30",
      verification: "provisional", source: "https://example.invalid/calendar-rules"
    });

    const world = createWorldFromDataPack(pack);
    const splitClubId = "real-club-a";
    const splitPlayer = world.players.find((player) => player.clubId === splitClubId)!;
    const calendarPlayer = world.players.find((player) => player.clubId === calendarClubIds[0])!;
    const splitAge = splitPlayer.age;
    const calendarAge = calendarPlayer.age;
    splitPlayer.seasonStats["2026/27"].appearances = 7;
    calendarPlayer.seasonStats["2026"].appearances = 9;

    world.date = "2026-12-31";
    advanceOneDay(world);
    const afterJanuarySplitPlayer = world.players.find((player) => player.id === splitPlayer.id)!;
    const afterJanuaryCalendarPlayer = world.players.find((player) => player.id === calendarPlayer.id)!;
    expect(afterJanuarySplitPlayer.age).toBe(splitAge);
    expect(afterJanuarySplitPlayer.seasonStats["2026/27"].appearances).toBe(7);
    expect(afterJanuaryCalendarPlayer.age).toBe(calendarAge + 1);
    expect(afterJanuaryCalendarPlayer.seasonStats["2027"]).toBeDefined();

    world.date = "2027-06-30";
    advanceOneDay(world);
    const afterJulySplitPlayer = world.players.find((player) => player.clubId === splitClubId)!;
    const afterJulyCalendarPlayer = world.players.find((player) => player.clubId === calendarClubIds[0])!;
    expect(afterJulySplitPlayer.age).toBe(splitAge + 1);
    expect(afterJulySplitPlayer.seasonStats["2027/28"]).toBeDefined();
    expect(afterJulyCalendarPlayer.age).toBe(calendarAge + 1);
    expect(afterJulyCalendarPlayer.seasonStats["2027"]?.appearances).toBeDefined();
  });

  it("uses each league's configured points for wins in club season totals", () => {
    const pack = makePack();
    pack.leagues[0].pointsForWin = 2;
    const world = createWorldFromDataPack(pack);
    const fixture = world.fixtures[0];
    expect(startWatchingMatch(world, fixture.id)).toBe(true);
    expect(advanceWatchedMatch(world, 90)).toBe(true);
    const home = world.clubs.find((club) => club.id === fixture.homeClubId)!;
    const away = world.clubs.find((club) => club.id === fixture.awayClubId)!;
    if (fixture.homeGoals! > fixture.awayGoals!) {
      expect(home.seasonStats.points).toBe(2);
      expect(away.seasonStats.points).toBe(0);
    } else if (fixture.homeGoals! < fixture.awayGoals!) {
      expect(away.seasonStats.points).toBe(2);
      expect(home.seasonStats.points).toBe(0);
    } else {
      expect(home.seasonStats.points).toBe(1);
      expect(away.seasonStats.points).toBe(1);
    }
  });

  it("rolls calendar-year and autumn-to-spring leagues on separate dates", () => {
    const calendarPack = makePack();
    calendarPack.leagues[0].season = "2026";
    calendarPack.leagues[0].calendarType = "calendar-year";
    calendarPack.leagues[0].seasonStart = "2026-02-01";
    calendarPack.leagues[0].seasonEnd = "2026-11-30";
    const calendarWorld = createWorldFromDataPack(calendarPack);
    expect(calendarWorld.season).toBe("2026/27");
    expect(calendarWorld.leagues[0].season).toBe("2026");
    expect(calendarWorld.fixtures.every((fixture) => fixture.season === "2026")).toBe(true);
    calendarWorld.date = "2026-12-31";
    advanceOneDay(calendarWorld);
    expect(calendarWorld.date).toBe("2027-01-01");
    expect(calendarWorld.leagues[0].season).toBe("2027");
    expect(calendarWorld.competitions.find((competition) => competition.id === "test-league")?.season).toBe("2027");
    expect(calendarWorld.season).toBe("2026/27");
    expect(calendarWorld.fixtures.some((fixture) => fixture.season === "2027")).toBe(true);

    const splitWorld = createWorldFromDataPack(makePack());
    splitWorld.date = "2026-06-30";
    advanceOneDay(splitWorld);
    expect(splitWorld.date).toBe("2026-07-01");
    expect(splitWorld.season).toBe("2026/27");
    expect(splitWorld.leagues[0].season).toBe("2026/27");
    splitWorld.date = "2027-06-30";
    advanceOneDay(splitWorld);
    expect(splitWorld.date).toBe("2027-07-01");
    expect(splitWorld.season).toBe("2027/28");
    expect(splitWorld.leagues[0].season).toBe("2027/28");
    expect(splitWorld.competitions.find((competition) => competition.id === "test-league")?.season).toBe("2027/28");
  });

  it("keeps verified 2026/27 UEFA competition league-phase formats separate", () => {
    expect(UEFA_FORMATS.map((format) => format.leaguePhaseGames)).toEqual([8, 8, 6]);
    expect(UEFA_FORMATS.every((format) => format.leaguePhaseTeams === 36)).toBe(true);
    expect(UEFA_FORMATS.every((format) => format.playoffPlaces[0] === 9 && format.playoffPlaces[1] === 24)).toBe(true);
    expect(UEFA_QUALIFYING_TRANSFERS.length).toBeGreaterThan(10);
    expect(UEFA_QUALIFYING_TRANSFERS.some((route) => route.from.includes("UCL · Champions Path · Q1") && route.to.includes("UECL"))).toBe(true);
  });

  it("creates eight league-phase fixtures for each of 36 clubs in a UCL schedule skeleton", () => {
    const clubs = Array.from({ length: 36 }, (_, index) => makeClub(`club-${index + 1}`, 50 + index % 25));
    const fixtures = generateUefaLeaguePhase(clubs, "uefa-champions-league", "2026-09-01", 77);
    expect(fixtures).toHaveLength(144);
    for (const club of clubs) expect(fixtures.filter((fixture) => fixture.homeClubId === club.id || fixture.awayClubId === club.id)).toHaveLength(8);
  });

  it("creates only supplied real clubs and generates player squads for them", () => {
    const world = createWorldFromDataPack(makePack());
    expect(world.clubs).toHaveLength(4);
    expect(world.players).toHaveLength(4 * 23);
    expect(world.dataCoverage.complete).toBe(false);
    expect(world.dataCoverage.loadedAssociations).toEqual(["england"]);
    expect(world.dataCoverage.missingAssociations).toHaveLength(54);
    expect(world.clubs.every((club) => club.baseRating >= 0 && club.baseRating <= 99)).toBe(true);
    expect(world.clubs.every((club) => club.currentRating === club.baseRating)).toBe(true);
    expect(world.players.every((player) => player.isGenerated && player.overall >= 0 && player.overall <= 99)).toBe(true);
    expect(world.clubs.map((club) => club.name)).toEqual(["Test Association Club 1", "Test Association Club 2", "Test Association Club 3", "Test Association Club 4"]);
  });

  it("accepts a club registered in one UEFA association playing in another association's league", () => {
    const pack = makePack();
    pack.clubs[0].nation = "liechtenstein";
    const world = createWorldFromDataPack(pack);
    expect(world.clubs[0].nation).toBe("liechtenstein");
    expect(world.leagues[0].associationId).toBe("england");
    expect(world.dataCoverage.loadedAssociations).toContain("liechtenstein");
    expect(world.dataCoverage.loadedAssociations).toContain("england");
  });

  it("rejects data packs with missing team records instead of auto-filling a league", () => {
    const pack = makePack();
    pack.leagues[0].clubIds.push("missing-club");
    expect(() => createWorldFromDataPack(pack)).toThrow(/references missing club/);
  });

  it("does not overwrite a club's starting rating while current rating changes", () => {
    const world = createWorldFromDataPack(makePack());
    const club = world.clubs[0];
    const baseline = club.baseRating;
    club.currentRating = Math.min(99, club.currentRating + 6);
    expect(club.baseRating).toBe(baseline);
    expect(club.currentRating).not.toBe(baseline);
  });

  it("keeps a large strength gap capable of dominant scorelines without filtering the result", () => {
    const elite = makeClub("elite", 95);
    const semiPro = makeClub("semi-pro", 15);
    const scores = Array.from({ length: 100 }, (_, index) => {
      const fixture = {
        id: "mismatch-" + index, date: "2026-12-01", competitionId: "friendly",
        stage: "Friendly", round: 1, homeClubId: elite.id, awayClubId: semiPro.id,
        status: "scheduled" as const, homeGoals: null, awayGoals: null, matchSeed: index + 1
      };
      return simulateMatch(fixture, elite, semiPro, []);
    });
    const averageEliteGoals = scores.reduce((sum, match) => sum + match.homeScore, 0) / scores.length;
    const averageUnderdogGoals = scores.reduce((sum, match) => sum + match.awayScore, 0) / scores.length;
    expect(averageEliteGoals).toBeGreaterThan(8);
    expect(averageUnderdogGoals).toBeLessThan(0.5);
    expect(Math.max(...scores.map((match) => match.homeScore))).toBeGreaterThanOrEqual(15);
  });

  it("simulates a deterministic match and records the match event stream", () => {
    const world = createWorldFromDataPack(makePack());
    const fixture = world.fixtures[0];
    const home = world.clubs.find((club) => club.id === fixture.homeClubId)!;
    const away = world.clubs.find((club) => club.id === fixture.awayClubId)!;
    const first = simulateMatch(fixture, home, away, world.players);
    const second = simulateMatch(fixture, home, away, world.players);
    expect(first).toEqual(second);
    expect(first.minute).toBe(90);
    expect(first.status).toBe("finished");
    expect(first.events.at(-1)?.kind).toBe("fulltime");
    expect(first.homeStats.passes).toBeGreaterThan(300);
    expect(first.awayStats.passes).toBeGreaterThan(300);
    expect(first.homeStats.accuratePasses).toBeLessThanOrEqual(first.homeStats.passes);
    expect(first.awayStats.accuratePasses).toBeLessThanOrEqual(first.awayStats.passes);
    expect(first.homeStats.tackles + first.awayStats.tackles).toBeGreaterThan(8);
    expect(first.homeStats.corners + first.awayStats.corners).toBeGreaterThan(2);

  });

  it("supports a live watched match and commits its final result", () => {
    const world = createWorldFromDataPack(makePack());
    const fixture = world.fixtures[0];
    expect(startWatchingMatch(world, fixture.id)).toBe(true);
    expect(advanceWatchedMatch(world, 10)).toBe(true);
    expect(world.watchedMatch?.minute).toBe(10);
    expect(advanceWatchedMatch(world, 90)).toBe(true);
    expect(world.watchedMatch?.status).toBe("finished");
    expect(fixture.status).toBe("played");
    expect(fixture.homeGoals).not.toBeNull();
    expect(getLeagueTable(world, "test-league")).toHaveLength(4);
  });

  it("ages players and creates academy intakes at season rollover", () => {
    const world = createWorldFromDataPack(makePack());
    const result = advanceSeasonLifecycle(world.players, world.clubs, "2027/28", 77, "2027-07-01");
    expect(result.activePlayers.length).toBeGreaterThan(world.players.length);
    expect(result.activePlayers.some((player) => player.isYouth)).toBe(true);
    expect(result.activePlayers.every((player) => player.overall >= 0 && player.overall <= 99)).toBe(true);
  });

  it("imports a data pack through the same strict validation path", () => {
    const world = importWorld(JSON.stringify(makePack()));
    expect(world.dataMode).toBe("real_data_pack");
    expect(world.clubs).toHaveLength(4);
    expect(world.dataCoverage.complete).toBe(false);
  });
});


describe("UEFA association coefficients", () => {
  it("awards UEFA-standard match points for league phase, knockout and qualifying", () => {
    expect(getUefaMatchPoints("win", "league-phase")).toBe(2);
    expect(getUefaMatchPoints("draw", "knockout")).toBe(1);
    expect(getUefaMatchPoints("loss", "qualifying")).toBe(0);
    expect(getUefaMatchPoints("win", "qualifying")).toBe(1);
    expect(getUefaMatchPoints("draw", "playoff")).toBe(0.5);
  });

  it("applies the special single-leg adjustment but not to finals", () => {
    expect(getUefaMatchPoints("win", "knockout", true)).toBe(3);
    expect(getUefaMatchPoints("draw", "knockout", true)).toBe(2);
    expect(getUefaMatchPoints("loss", "knockout", true)).toBe(1);
    expect(getUefaMatchPoints("win", "qualifying", true)).toBe(1.5);
    expect(getUefaMatchPoints("draw", "qualifying", true)).toBe(1);
    expect(getUefaMatchPoints("win", "final", true)).toBe(2);
  });

  it("uses 2026/27 league-phase bonus tables", () => {
    expect(getUefaLeaguePhasePositionBonus("ucl", 1)).toBe(12);
    expect(getUefaLeaguePhasePositionBonus("ucl", 24)).toBe(6.25);
    expect(getUefaLeaguePhasePositionBonus("ucl", 36)).toBe(6);
    expect(getUefaLeaguePhasePositionBonus("uel", 1)).toBe(6);
    expect(getUefaLeaguePhasePositionBonus("uel", 25)).toBe(0);
    expect(getUefaLeaguePhasePositionBonus("uecl", 1)).toBe(4);
    expect(getUefaLeaguePhasePositionBonus("uecl", 12)).toBe(1.625);
    expect(getUefaLeaguePhasePositionBonus("uecl", 36)).toBe(0);
    expect(getUefaLeaguePhasePositionBonus("ucl", 37)).toBe(0);
  });

  it("adds progression bonuses by competition", () => {
    const rounds = ["round-of-16", "quarter-final", "semi-final"] as const;
    expect(getUefaProgressionBonus("ucl", [...rounds])).toBe(4.5);
    expect(getUefaProgressionBonus("uel", [...rounds])).toBe(3);
    expect(getUefaProgressionBonus("uecl", [...rounds])).toBe(1.5);
  });

  it("calculates the association coefficient with correct denominator and truncation", () => {
    expect(calculateAssociationSeasonCoefficient([12, 10, 8, 7])).toBe(9.25);
    expect(calculateAssociationSeasonCoefficient([12, 10, 8], 4)).toBe(7.5);
    expect(calculateAssociationSeasonCoefficient([1, 1, 1])).toBe(1);
    expect(calculateAssociationSeasonCoefficient([1, 1, 0.001])).toBe(0.667);
  });

  it("sums five-year values and applies UEFA's latest-season tie-break", () => {
    expect(calculateFiveYearAssociationCoefficient([10.1, 9, 8, 7, 6])).toBe(40.1);
    const a = { associationId: "a", fiveYearCoefficient: 40, seasonCoefficients: [10, 8, 7, 8, 7] };
    const b = { associationId: "b", fiveYearCoefficient: 40, seasonCoefficients: [9, 9, 7, 8, 7] };
    expect(compareAssociationCoefficients(a, b)).toBeLessThan(0);
    expect(rankAssociationCoefficients([b, a]).map((entry) => entry.associationId)).toEqual(["a", "b"]);
  });
});
