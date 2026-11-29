import type { RatedIngredient } from './types';

const CHEMICAL_UV_FILTERS = new Set([
  'oxybenzone',
  'octinoxate',
  'octocrylene',
  'homosalate',
  'octisalate',
  'avobenzone',
]);

interface Rule {
  matches: (id: string) => boolean;
  tip: string;
}

/**
 * One tip per kind of ingredient, in the order they are shown.
 *
 * Tips describe a type of ingredient to look for or avoid, never a brand or a product,
 * so the advice stays neutral and useful in any shop.
 *
 * Rules key on the ids of the on-device database. An ingredient that was looked up over
 * the network has a generated id, so it can't trigger a rule; it only counts toward the
 * general fallback tip.
 */
const RULES: readonly Rule[] = [
  {
    matches: (id) => CHEMICAL_UV_FILTERS.has(id),
    tip: 'Look for sunscreens with non-nano mineral filters, such as zinc oxide or titanium dioxide, instead of chemical UV filters.',
  },
  {
    matches: (id) => id === 'triclosan',
    tip: 'Skip antibacterial ingredients in everyday washes. They are rarely needed and can harm algae and fish.',
  },
  {
    matches: (id) => id === 'microplastic',
    tip: 'Avoid plastic microbeads. Look for gentle exfoliants made from natural particles instead.',
  },
  {
    matches: (id) => id === 'fragrance',
    tip: 'Choose fragrance-free products when you can.',
  },
];

const FALLBACK_TIP = 'Check the ingredients flagged above and look for a version without them.';
const POSITIVE_TIP = 'Nothing here worries me. This looks like a good pick for the sea!';

/**
 * Rule-based "what to look for" tips for the ingredients that were recognised.
 * Pure. Gives no tips when nothing was recognised, a positive message when nothing is of
 * concern, and a neutral tip when something is of concern but no rule covers it.
 */
export function guidanceFor(rated: readonly RatedIngredient[]): string[] {
  if (rated.length === 0) return [];

  const tips = RULES.filter((rule) => rated.some((r) => rule.matches(r.ingredient.id))).map(
    (rule) => rule.tip,
  );
  if (tips.length > 0) return tips;

  const anyConcern = rated.some((r) => r.ingredient.concern !== 'low');
  return [anyConcern ? FALLBACK_TIP : POSITIVE_TIP];
}
