import { lookupKey } from './lookup-key';
import { matchIngredient } from './matcher';
import { parseIngredients } from './parser';
import { scoreIngredients } from './scorer';
import type { Analysis, Concern, Ingredient, RatedIngredient } from './types';

const CONCERN_RANK: Record<Concern, number> = { high: 3, moderate: 2, low: 1 };

/**
 * Reads a pasted ingredient list, matches it against the on-device database
 * and scores it. Pure and synchronous.
 *
 * `resolved` holds ingredients looked up remotely, keyed by lookupKey(name).
 * It is an exact-name map, not extra aliases, so a generic looked-up name can't
 * swallow other ingredients through substring matching. The on-device database
 * always wins. Call again with a bigger map as lookups finish to re-score.
 */
export function analyzeLabel(
  text: string,
  productName?: string,
  resolved?: ReadonlyMap<string, Ingredient>,
): Analysis {
  const parsed = parseIngredients(text);
  const found: RatedIngredient[] = [];
  const unknown: string[] = [];
  const seen = new Set<string>();

  for (const item of parsed) {
    const ingredient = matchIngredient(item.name) ?? resolved?.get(lookupKey(item.name));
    if (!ingredient) {
      unknown.push(item.name);
      continue;
    }
    if (seen.has(ingredient.id)) continue; // two names for one ingredient count once
    seen.add(ingredient.id);
    found.push({
      ingredient,
      kind: item.kind ?? ingredient.kind,
      ...(item.percent !== undefined && { percent: item.percent }),
    });
  }

  // Most concerning first; the index keeps label order within a level on every engine.
  const rated = found
    .map((entry, index) => ({ entry, index }))
    .sort(
      (a, b) =>
        CONCERN_RANK[b.entry.ingredient.concern] - CONCERN_RANK[a.entry.ingredient.concern] ||
        a.index - b.index,
    )
    .map(({ entry }) => entry);

  return {
    productName,
    coverage: {
      rated: rated.length,
      total: rated.length + unknown.length,
      estimated: rated.filter((entry) => entry.ingredient.estimated).length,
    },
    rated,
    unknown,
    isEmpty: parsed.length === 0,
    ...scoreIngredients(rated),
  };
}
