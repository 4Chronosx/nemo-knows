import type { Concern, RatedIngredient, ScoreResult, Tier } from './types';

// Penalties are for an ingredient that counts in full. Most ingredients count for less,
// so these are tuned against the sample labels: a chemical sunscreen and a microplastic
// scrub with triclosan must still come out "upset", and a mineral one "good".
const HIGH_PENALTY = 30;
const MODERATE_PENALTY = 10;
const GOOD_MIN = 75;
const WORRIED_MIN = 45;

/** No ingredient counts for less than this, so a trace of something still shows up. */
const MIN_WEIGHT = 0.2;
/** How fast weight falls off down the label: position 10 counts half. */
const POSITION_DECAY = 0.1;
/** At or above this percentage an ingredient counts in full. */
const FULL_WEIGHT_PERCENT = 5;

const PENALTY: Record<Concern, number> = {
  high: HIGH_PENALTY,
  moderate: MODERATE_PENALTY,
  low: 0,
};

const VERDICTS: Record<Tier, string> = {
  good: 'Looks ocean-friendlier',
  worried: 'Some ingredients of concern',
  upset: 'Several ingredients of high concern',
};

const NOTHING_RECOGNISED = "I don't recognise these ingredients yet";

export function tierFor(score: number): Tier {
  if (score >= GOOD_MIN) return 'good';
  if (score >= WORRIED_MIN) return 'worried';
  return 'upset';
}

/**
 * How much one ingredient counts, from MIN_WEIGHT up to 1.
 *
 * A stated percentage is the best evidence of how much is in the product, so it wins.
 * Otherwise the place on the label stands in for it, since labels list ingredients from
 * most to least. Below about 1% the order is not required to mean anything, hence the floor.
 */
function weightOf({ percent, position }: RatedIngredient): number {
  const raw =
    percent !== undefined ? percent / FULL_WEIGHT_PERCENT : 1 / (1 + POSITION_DECAY * position);
  return Math.min(1, Math.max(MIN_WEIGHT, raw));
}

/**
 * Turns rated ingredients into a 0-100 score, a tier (which drives the mascot mood),
 * a verdict and how much of the label the score covers.
 *
 * `total` is every ingredient name on the label, recognised or not. Unrecognised names
 * do not change the score; they only show up in the coverage.
 */
export function scoreIngredients(rated: readonly RatedIngredient[], total: number): ScoreResult {
  const counts: Record<Concern, number> = { high: 0, moderate: 0, low: 0 };
  let penalty = 0;
  let estimated = 0;
  for (const entry of rated) {
    counts[entry.ingredient.concern]++;
    penalty += PENALTY[entry.ingredient.concern] * weightOf(entry);
    if (entry.ingredient.estimated) estimated++;
  }
  const coverage = { rated: rated.length, total, estimated };

  if (rated.length === 0) {
    return { score: null, tier: null, verdict: NOTHING_RECOGNISED, counts, coverage };
  }

  const score = Math.max(0, Math.round(100 - penalty));
  const tier = tierFor(score);
  return { score, tier, verdict: VERDICTS[tier], counts, coverage };
}
