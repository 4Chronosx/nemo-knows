export const SEA_GROUP_IDS = [
  'coral',
  'fish',
  'algae',
  'shellfish',
  'urchin',
  'mammal',
  'people',
] as const;
export const CONCERNS = ['high', 'moderate', 'low'] as const;
export const KINDS = ['active', 'inactive'] as const;

/** Stored in `sources` for every model-written rating. */
export const ESTIMATE_SOURCE = 'llm-estimate';

export const MAX_NAME = 80;
export const MAX_PURPOSE = 120;
export const MAX_NOTE = 300;

/** One row of the `ingredients` table. */
export interface IngredientRow {
  id: string;
  name: string;
  lookup_key: string;
  aliases: string[];
  excludes: string[];
  kind: (typeof KINDS)[number];
  purpose: string;
  concern: (typeof CONCERNS)[number];
  sea_groups: string[];
  note: string;
  sources: string[];
  rating_origin: 'seed' | 'rules' | 'llm_estimate';
}

export type EstimateResult =
  | { ok: true; row: IngredientRow }
  | { ok: false; reason: 'not_an_ingredient' | 'invalid' };

export const clamp = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max).trim() : '';

const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** A short stable hash (djb2, base 36) so keys that slugify alike still get different ids. */
function shortHash(text: string): string {
  let hash = 5381;
  for (const char of text) hash = ((hash * 33) ^ char.codePointAt(0)!) >>> 0;
  return hash.toString(36);
}

/**
 * The id of a cached row, built from its cache key and a prefix that says where the
 * rating came from ("est", "rules"), so it can never collide with a seed id such as
 * "water" or with another kind of row. Empty when the key has nothing to build from.
 */
export function cacheId(prefix: string, key: string): string {
  const slug = slugify(key).slice(0, 60);
  return slug ? `${prefix}-${slug}-${shortHash(key)}` : '';
}

export function oneOf<T extends string>(allowed: readonly T[], value: unknown): T | undefined {
  return allowed.find((option) => option === value);
}

/**
 * Checks what the model said about an unknown ingredient and turns it into a
 * row to cache. The model's output is untrusted: only the fields we ask for are
 * read, text is length-limited, and the origin and sources are always set here,
 * never taken from the model, so an estimate can't pass itself off as data.
 */
export function toEstimateRow(raw: unknown, key: string): EstimateResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: 'invalid' };
  }
  const answer = raw as Record<string, unknown>;
  if (answer.is_ingredient === false) return { ok: false, reason: 'not_an_ingredient' };
  if (answer.is_ingredient !== true) return { ok: false, reason: 'invalid' };

  const kind = oneOf(KINDS, answer.kind);
  const concern = oneOf(CONCERNS, answer.concern);
  const purpose = clamp(answer.purpose, MAX_PURPOSE);
  const note = clamp(answer.note, MAX_NOTE);
  const claimedName = clamp(answer.name, MAX_NAME);
  const name = slugify(claimedName) ? claimedName : key;
  // The id comes from the cache key, never from the model's wording, and the "est-"
  // prefix keeps it from ever colliding with a seed id such as "water".
  const id = cacheId('est', key);
  const claimedGroups: unknown = answer.sea_groups;
  if (!kind || !concern || !purpose || !note || !id || !Array.isArray(claimedGroups)) {
    return { ok: false, reason: 'invalid' };
  }

  const seaGroups = SEA_GROUP_IDS.filter((group) => claimedGroups.includes(group));

  return {
    ok: true,
    row: {
      id,
      name,
      lookup_key: key,
      aliases: [key],
      excludes: [],
      kind,
      purpose,
      concern,
      sea_groups: seaGroups,
      note,
      sources: [ESTIMATE_SOURCE],
      rating_origin: 'llm_estimate',
    },
  };
}
