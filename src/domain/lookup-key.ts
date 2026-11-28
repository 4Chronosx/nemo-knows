/**
 * The cache key for an ingredient name: lowercase, trimmed, single-spaced.
 * The Edge Function (supabase/functions/_shared/lookup-key.ts) must produce the
 * same key; lookup-key.test.ts checks the two agree.
 */
export function lookupKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}
