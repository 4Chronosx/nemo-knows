import type { IngredientRow } from './estimate.ts';
import type { FactSheet } from './facts.ts';

/**
 * Thresholds on the median acute aquatic LC50 / EC50 across a chemical's results, in
 * mg/L. These and MIN_RESULTS decide every rules-based rating, so changing them needs
 * the project owner's sign-off.
 *   below HIGH_BELOW          -> high
 *   HIGH_BELOW to MODERATE_UP_TO (both inclusive) -> moderate
 *   above MODERATE_UP_TO      -> low
 *
 * The median, not the lowest result: across the ECOTOX data the lowest of any species
 * rates 45% of chemicals high, which drowns the signal, while the median spreads them.
 * With fewer than MIN_RESULTS results there is not enough to rate from.
 */
export const HIGH_BELOW_MG_PER_L = 1;
export const MODERATE_UP_TO_MG_PER_L = 10;
export const MIN_RESULTS = 3;

export type RatingResult =
  | { ok: true; concern: IngredientRow['concern']; reason: string }
  | { ok: false; reason: 'no_data' };

/** Turns a fact sheet into a rating, or says there is nothing to rate from. */
export function rate(facts: FactSheet): RatingResult {
  // A regulation match wins over any toxicity number, including a missing one.
  const regulations = facts.regulations ?? [];
  if (regulations.length > 0) {
    const regions = regulations.map((hit) => hit.region).join(', ');
    return { ok: true, concern: 'high', reason: `Restricted by regulation: ${regions}.` };
  }

  // A concentration has to be a positive, finite number to be a real measurement, and
  // it has to come from enough results.
  const medianMgPerL = facts.aquaticToxicity?.medianMgPerL;
  const results = facts.aquaticToxicity?.results;
  if (
    medianMgPerL !== undefined &&
    Number.isFinite(medianMgPerL) &&
    medianMgPerL > 0 &&
    results !== undefined &&
    results >= MIN_RESULTS
  ) {
    const concern =
      medianMgPerL < HIGH_BELOW_MG_PER_L
        ? 'high'
        : medianMgPerL <= MODERATE_UP_TO_MG_PER_L
          ? 'moderate'
          : 'low';
    return {
      ok: true,
      concern,
      reason: `Median aquatic LC50/EC50 is ${medianMgPerL} mg/L across ${results} results.`,
    };
  }
  return { ok: false, reason: 'no_data' };
}
