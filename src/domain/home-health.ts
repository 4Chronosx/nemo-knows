import { SCORE_WINDOW } from './progress';
import { tierFor } from './scorer';
import type { Tier } from './types';

/** How the home looks. It follows the same 75 and 45 thresholds as the score tiers. */
export type HealthState = 'healthy' | 'worried' | 'bleaching';

export type HomeHealth =
  /** No scans yet. There is no percentage, because there is nothing to average. */
  | { state: 'unknown' }
  | { state: HealthState; percent: number };

const STATE_OF_TIER: Record<Tier, HealthState> = {
  good: 'healthy',
  worried: 'worried',
  upset: 'bleaching',
};

/**
 * Home health from the recent scores, newest first: the average of the last 10, rounded.
 * The state is decided from the rounded percentage, so what the screen says and how the
 * anemone looks always agree.
 */
export function homeHealth(scores: readonly number[], window = SCORE_WINDOW): HomeHealth {
  const recent = scores.slice(0, window);
  if (recent.length === 0) return { state: 'unknown' };
  const percent = Math.round(recent.reduce((sum, score) => sum + score, 0) / recent.length);
  return { state: STATE_OF_TIER[tierFor(percent)], percent };
}
