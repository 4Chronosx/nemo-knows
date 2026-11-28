import type { IngredientRow } from './estimate.ts';

// Functions (CosIng / Open Beauty Facts ids) that mean the ingredient does the product's
// main job. Anything else, such as preservative, solvent or humectant, is a supporting
// role. This is a rule of thumb: an ingredient whose listed functions are only supporting
// ones (triclosan is listed as deodorant and preservative) comes out inactive.
const ACTIVE_FUNCTIONS = new Set([
  'uv-filter',
  'uv-absorber',
  'antimicrobial',
  'antidandruff',
  'antiseborrhoeic',
  'antiplaque',
  'antiperspirant',
]);

const MAX_NAMED_FUNCTIONS = 3;
const PLACEHOLDER = 'not-reported';
const GENERIC_PURPOSE = 'Cosmetic ingredient';

const inPlainWords = (id: string): string => id.replace(/-/g, ' ').replace(/\buv\b/g, 'UV');

/** The kind and a short plain-words purpose for an ingredient, from its listed functions. */
export function describeFunctions(functions: readonly string[] | undefined): {
  kind: IngredientRow['kind'];
  purpose: string;
} {
  const ids = [...new Set(functions ?? [])].filter((id) => id !== PLACEHOLDER);
  if (ids.length === 0) return { kind: 'inactive', purpose: GENERIC_PURPOSE };

  const active = ids.filter((id) => ACTIVE_FUNCTIONS.has(id));
  const supporting = ids.filter((id) => !ACTIVE_FUNCTIONS.has(id));
  const text = [...active, ...supporting].slice(0, MAX_NAMED_FUNCTIONS).map(inPlainWords).join(', ');

  return {
    kind: active.length > 0 ? 'active' : 'inactive',
    purpose: text.charAt(0).toUpperCase() + text.slice(1),
  };
}
