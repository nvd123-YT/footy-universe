import type { Club, Fixture } from "../domain/types";
import { UEFA_FORMATS } from "../data/uefaFormats";
import { generateRoundRobinFixtures } from "./fixtures";

export function generateUefaLeaguePhase(clubs: Club[], competitionId: string, seasonStart: string, seed: number): Fixture[] {
  const format = UEFA_FORMATS.find((item) => item.id === competitionId);
  if (!format) throw new Error(`Unknown UEFA competition: ${competitionId}`);
  if (clubs.length !== format.leaguePhaseTeams) throw new Error(`${format.shortName} league phase requires exactly 36 entrants.`);
  // Circle scheduling guarantees the correct number of distinct opponents and 18 games per matchday.
  // The official pot/association draw constraints are handled by the verified rule template and remain
  // a separate draw-validation milestone; generated opponents here are provisional until that validator lands.
  const fixtures = generateRoundRobinFixtures(clubs.map((club) => club.id), competitionId, seasonStart, 1, seed);
  return fixtures.filter((fixture) => fixture.round <= format.leaguePhaseGames).map((fixture) => ({
    ...fixture, stage: "League Phase"
  }));
}
