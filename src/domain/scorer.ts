import type { Concern, RatedIngredient, ScoreResult, Tier } from './types';

const HIGH_PENALTY = 22;
const MODERATE_PENALTY = 8;
const GOOD_MIN = 75;
const WORRIED_MIN = 45;

const VERDICTS: Record<Tier, string> = {
  good: 'Looks ocean-friendlier',
  worried: 'Some ingredients of concern',
  upset: 'Several ingredients of high concern',
};

const NOTHING_RECOGNISED = "I don't recognise these ingredients yet";

function tierFor(score: number): Tier {
  if (score >= GOOD_MIN) return 'good';
  if (score >= WORRIED_MIN) return 'worried';
  return 'upset';
}

/**
 * Turns rated ingredients into a 0-100 score, a tier (which drives the mascot mood)
 * and a verdict. Slice 3 will weight by label position and percentage; keep the
 * interface small so that change stays inside this file.
 */
export function scoreIngredients(rated: readonly RatedIngredient[]): ScoreResult {
  const counts: Record<Concern, number> = { high: 0, moderate: 0, low: 0 };
  for (const { ingredient } of rated) counts[ingredient.concern]++;

  if (rated.length === 0) {
    return { score: null, tier: null, verdict: NOTHING_RECOGNISED, counts };
  }

  const score = Math.max(0, 100 - counts.high * HIGH_PENALTY - counts.moderate * MODERATE_PENALTY);
  const tier = tierFor(score);
  return { score, tier, verdict: VERDICTS[tier], counts };
}
