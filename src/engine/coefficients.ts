export type UefaCompetition = "ucl" | "uel" | "uecl";
export type UefaMatchOutcome = "win" | "draw" | "loss";
export type UefaMatchPhase = "qualifying" | "playoff" | "league-phase" | "knockout" | "final";
export type UefaProgressionRound = "round-of-16" | "quarter-final" | "semi-final" | "final";

const LEAGUE_PHASE_BONUSES: Record<UefaCompetition, number[]> = {
  ucl: [12, 11.75, 11.5, 11.25, 11, 10.75, 10.5, 10.25, 10, 9.75, 9.5, 9.25, 9, 8.75, 8.5, 8.25, 8, 7.75, 7.5, 7.25, 7, 6.75, 6.5, 6.25, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
  uel: [6, 5.75, 5.5, 5.25, 5, 4.75, 4.5, 4.25, 4, 3.75, 3.5, 3.25, 3, 2.75, 2.5, 2.25, 2, 1.75, 1.5, 1.25, 1, 0.75, 0.5, 0.25, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  uecl: [4, 3.75, 3.5, 3.25, 3, 2.75, 2.5, 2.25, 2, 1.875, 1.75, 1.625, 1.5, 1.375, 1.25, 1.125, 1, 0.875, 0.75, 0.625, 0.5, 0.375, 0.25, 0.125, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
};

const PROGRESSION_BONUS: Record<UefaCompetition, number> = {
  ucl: 1.5,
  uel: 1,
  uecl: 0.5
};

function truncateToThousandth(value: number): number {
  return Math.floor((value + Number.EPSILON) * 1000) / 1000;
}

/**
 * UEFA points for one match. For qualifying/play-off matches the standard
 * win/draw values are halved. When UEFA applies the special single-leg
 * adjustment (not finals), win/draw/loss are 3/2/1, or 1.5/1/0.5 in
 * qualifying/play-offs. Penalty shoot-outs are not part of this outcome.
 */
export function getUefaMatchPoints(
  outcome: UefaMatchOutcome,
  phase: UefaMatchPhase,
  singleLegAdjusted = false
): number {
  const qualifyingOrPlayoff = phase === "qualifying" || phase === "playoff";
  if (singleLegAdjusted && phase !== "final") {
    const points = outcome === "win" ? 3 : outcome === "draw" ? 2 : 1;
    return qualifyingOrPlayoff ? points / 2 : points;
  }
  if (outcome === "loss") return 0;
  const points = outcome === "win" ? 2 : 1;
  return qualifyingOrPlayoff ? points / 2 : points;
}

/** League-phase placement bonus for positions 1–36. */
export function getUefaLeaguePhasePositionBonus(
  competition: UefaCompetition,
  position: number
): number {
  if (!Number.isInteger(position) || position < 1 || position > 36) return 0;
  return LEAGUE_PHASE_BONUSES[competition][position - 1];
}

/** Adds the bonus for each of the specified knockout stages reached. */
export function getUefaProgressionBonus(
  competition: UefaCompetition,
  roundsReached: UefaProgressionRound[]
): number {
  return roundsReached.length * PROGRESSION_BONUS[competition];
}

/**
 * UEFA association season coefficient = points earned by all association
 * clubs / number of participating clubs. If an entitled club was not admitted
 * or refused entry and was not replaced, pass the access-list entitlement count
 * as denominatorOverride.
 */
export function calculateAssociationSeasonCoefficient(
  clubPoints: number[],
  denominatorOverride?: number
): number {
  if (clubPoints.some((points) => !Number.isFinite(points) || points < 0)) {
    throw new Error("Club coefficient points must be finite non-negative numbers.");
  }
  const denominator = denominatorOverride ?? clubPoints.length;
  if (!Number.isInteger(denominator) || denominator <= 0) {
    throw new Error("Association coefficient denominator must be a positive integer.");
  }
  const total = clubPoints.reduce((sum, points) => sum + points, 0);
  return truncateToThousandth(total / denominator);
}

/** Sum the most recent five season coefficients to form the five-year value. */
export function calculateFiveYearAssociationCoefficient(
  seasonCoefficients: number[]
): number {
  if (seasonCoefficients.length > 5) throw new Error("A five-year coefficient accepts at most five seasons.");
  if (seasonCoefficients.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error("Season coefficients must be finite non-negative numbers.");
  }
  return truncateToThousandth(seasonCoefficients.reduce((sum, value) => sum + value, 0));
}

export interface AssociationCoefficientRecord {
  associationId: string;
  seasonCoefficients: number[]; // newest season first
  fiveYearCoefficient: number;
}

/** UEFA equal-coefficient tie-break: latest season, then next-latest unequal season. */
export function compareAssociationCoefficients(
  a: AssociationCoefficientRecord,
  b: AssociationCoefficientRecord
): number {
  if (a.fiveYearCoefficient !== b.fiveYearCoefficient) {
    return b.fiveYearCoefficient - a.fiveYearCoefficient;
  }
  const seasons = Math.max(a.seasonCoefficients.length, b.seasonCoefficients.length);
  for (let index = 0; index < seasons; index++) {
    const aValue = a.seasonCoefficients[index] ?? 0;
    const bValue = b.seasonCoefficients[index] ?? 0;
    if (aValue !== bValue) return bValue - aValue;
  }
  return a.associationId.localeCompare(b.associationId);
}

export function rankAssociationCoefficients(
  records: AssociationCoefficientRecord[]
): Array<AssociationCoefficientRecord & { rank: number }> {
  return [...records].sort(compareAssociationCoefficients).map((record, index) => ({
    ...record,
    rank: index + 1
  }));
}
