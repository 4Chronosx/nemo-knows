import type { IngredientRow } from './estimate.ts';
import type { FactSheet } from './facts.ts';

/**
 * Thresholds on the lowest acute aquatic LC50 / EC50, in mg/L. These decide every
 * rules-based rating, so changing them needs the project owner's sign-off.
 *   below HIGH_BELOW          -> high
 *   HIGH_BELOW to MODERATE_UP_TO (both inclusive) -> moderate
 *   above MODERATE_UP_TO      -> low
 */
export const HIGH_BELOW_MG_PER_L = 1;
export const MODERATE_UP_TO_MG_PER_L = 10;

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

  // A concentration has to be a positive, finite number to be a real measurement.
  const lowestMgPerL = facts.aquaticToxicity?.lowestMgPerL;
  if (lowestMgPerL !== undefined && Number.isFinite(lowestMgPerL) && lowestMgPerL > 0) {
    const concern =
      lowestMgPerL < HIGH_BELOW_MG_PER_L
        ? 'high'
        : lowestMgPerL <= MODERATE_UP_TO_MG_PER_L
          ? 'moderate'
          : 'low';
    return { ok: true, concern, reason: `Lowest aquatic LC50/EC50 is ${lowestMgPerL} mg/L.` };
  }
  return { ok: false, reason: 'no_data' };
}
