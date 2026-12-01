import { INGREDIENTS } from './ingredients-db';
import { lookupKey } from './lookup-key';
import { matchIngredient } from './matcher';
import type { Ingredient } from './types';

// The guard list is the person's own picks: ingredients they want Nemo to watch for. Entries are
// stored as lookup keys, not ids, so a free-text "add your own" can follow later without migrating
// what is saved. A guard match is an alert only. Nothing here touches a score.

/** The key a seed ingredient is stored under in the guard list. */
export function guardKey(ingredient: Ingredient): string {
  return lookupKey(ingredient.name);
}

const seedKey = (id: string): string => {
  const ingredient = INGREDIENTS.find((entry) => entry.id === id);
  return ingredient ? guardKey(ingredient) : id;
};

/** The "Reef-ban basics" preset: the two filters banned in Hawaii and Palau. */
export const REEF_BAN_BASICS: readonly string[] = [seedKey('oxybenzone'), seedKey('octinoxate')];

/** Adds the key if it is not in the list, removes it if it is. */
export function toggleGuardKey(keys: readonly string[], key: string): string[] {
  return keys.includes(key) ? keys.filter((existing) => existing !== key) : [...keys, key];
}

/** Reads saved entries back: lookup keys only, no blanks, no repeats, order kept. */
export function cleanGuardKeys(raw: readonly unknown[]): string[] {
  const seen = new Set<string>();
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const key = lookupKey(entry);
    if (key) seen.add(key);
  }
  return [...seen];
}

/** Letters and digits only, so "Benzophenone 3", "benzophenone-3" and "BP3" compare alike. */
function squash(text: string): string {
  return lookupKey(text).replace(/[^a-z0-9]/g, '');
}

/** Every name an ingredient goes by, squashed. */
function formsOf(ingredient: Ingredient): Set<string> {
  return new Set([ingredient.name, ...ingredient.aliases].map(squash).filter(Boolean));
}

/** True when a guard entry names this ingredient, by its name or any alias. */
export function ingredientIsGuarded(ingredient: Ingredient, guardKeys: readonly string[]): boolean {
  if (guardKeys.length === 0) return false;
  const forms = formsOf(ingredient);
  return guardKeys.some((key) => forms.has(squash(key)));
}

/**
 * True when an ingredient name read off a label is on the guard list. The name is resolved the
 * way a scan resolves it, so aliases and phrases like "Oxybenzone 6%" work, and a spelling that
 * only differs in case, spacing or punctuation still counts. An entry the database doesn't know
 * is compared by its squashed spelling.
 */
export function nameIsGuarded(
  name: string,
  guardKeys: readonly string[],
  db: readonly Ingredient[] = INGREDIENTS,
): boolean {
  if (guardKeys.length === 0) return false;
  const form = squash(name);
  if (!form) return false;
  const entry = matchIngredient(name, db) ?? db.find((candidate) => formsOf(candidate).has(form));
  if (entry) return ingredientIsGuarded(entry, guardKeys);
  return guardKeys.some((key) => squash(key) === form);
}

/** The scanned ingredients that are on the guard list, in the order given. */
export function guardMatches(
  rated: readonly { ingredient: Ingredient }[],
  guardKeys: readonly string[],
): Ingredient[] {
  return rated
    .map((item) => item.ingredient)
    .filter((ingredient) => ingredientIsGuarded(ingredient, guardKeys));
}
