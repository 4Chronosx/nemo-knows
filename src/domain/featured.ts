import type { RatedIngredient } from './types';

/** Most high-concern ingredients shown up front. The rest are in the full list. */
const MAX_CONCERNS = 5;
/** Most moderate ingredients shown when nothing is high concern. */
const MAX_WORTH_A_LOOK = 3;

export type FeaturedMode =
  /** There are high-concern ingredients. */
  | 'concern'
  /** Nothing is high concern, but some are moderate. */
  | 'worth-a-look'
  /** Nothing of concern. */
  | 'none';

export interface Featured {
  items: RatedIngredient[];
  mode: FeaturedMode;
}

export type KindFilter = 'all' | 'active' | 'inactive';

/**
 * Picks the ingredients to show first. Expects the list most-concerning-first, as
 * analyzeLabel gives it, and keeps that order.
 */
export function featuredIngredients(rated: readonly RatedIngredient[]): Featured {
  const high = rated.filter((r) => r.ingredient.concern === 'high');
  if (high.length > 0) return { items: high.slice(0, MAX_CONCERNS), mode: 'concern' };

  const moderate = rated.filter((r) => r.ingredient.concern === 'moderate');
  if (moderate.length > 0) {
    return { items: moderate.slice(0, MAX_WORTH_A_LOOK), mode: 'worth-a-look' };
  }
  return { items: [], mode: 'none' };
}

/** Narrows the full list to active or inactive ingredients, keeping its order. */
export function filterByKind(
  rated: readonly RatedIngredient[],
  filter: KindFilter,
): RatedIngredient[] {
  return filter === 'all' ? [...rated] : rated.filter((r) => r.kind === filter);
}
