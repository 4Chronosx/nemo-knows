/**
 * The cache key for an ingredient name: lowercase, trimmed, single-spaced.
 * Keep identical to src/domain/lookup-key.ts. Edge Functions can't import from
 * the app's src/, so the code is duplicated and src/domain/lookup-key.test.ts
 * fails if the two ever disagree.
 */
export function lookupKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}
