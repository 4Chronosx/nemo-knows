import { INGREDIENTS } from './ingredients-db';
import type { Ingredient } from './types';

const SHORT_ALIAS_MAX = 4;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function aliasMatches(text: string, alias: string): boolean {
  if (alias.length > SHORT_ALIAS_MAX) return text.includes(alias);
  // Short aliases like "sls" or "bht" must be whole words, or they hit inside longer names.
  return new RegExp(`(^|[^a-z])${escapeRegExp(alias)}([^a-z]|$)`).test(text);
}

/**
 * Finds the database entry for an ingredient name, or undefined.
 * Entries are tried in order and the first match wins.
 */
export function matchIngredient(
  name: string,
  db: readonly Ingredient[] = INGREDIENTS,
): Ingredient | undefined {
  const text = name.toLowerCase().trim();
  if (!text) return undefined;

  for (const entry of db) {
    if (entry.excludes?.some((fragment) => text.includes(fragment))) continue;
    if (entry.aliases.some((alias) => aliasMatches(text, alias))) return entry;
  }
  return undefined;
}
