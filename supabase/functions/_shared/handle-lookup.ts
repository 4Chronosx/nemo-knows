import { type IngredientRow, toEstimateRow } from './estimate.ts';
import { lookupKey } from './lookup-key.ts';

/** Everything the lookup needs from the outside world, so the flow can be tested without it. */
export interface LookupDeps {
  /** A cached rating for this key, or null. */
  findCached(key: string): Promise<IngredientRow | null>;
  /** Spends one lookup of this caller's quota. False when they're over the limit. */
  consumeQuota(): Promise<boolean>;
  /** The model's raw (untrusted) answer for this ingredient name. */
  askModel(name: string): Promise<unknown>;
  /** Stores the row and returns what is stored, which may be another request's row. */
  save(row: IngredientRow): Promise<IngredientRow>;
}

/** The ingredient in the shape the app uses. */
export interface ClientIngredient {
  id: string;
  name: string;
  aliases: string[];
  kind: IngredientRow['kind'];
  purpose: string;
  concern: IngredientRow['concern'];
  seaGroups: string[];
  note: string;
  estimated: boolean;
}

export interface LookupResponse {
  status: number;
  body: { ingredient: ClientIngredient | null } | { error: string };
}

const MAX_NAME_LENGTH = 100;

const toClient = (row: IngredientRow): ClientIngredient => ({
  id: row.id,
  name: row.name,
  aliases: row.aliases,
  kind: row.kind,
  purpose: row.purpose,
  concern: row.concern,
  seaGroups: row.sea_groups,
  note: row.note,
  estimated: row.rating_origin === 'llm_estimate',
});

const fail = (status: number, error: string): LookupResponse => ({ status, body: { error } });

/**
 * Cache first. Only a cache miss spends quota, calls the model and writes a row,
 * and a failure at any step caches nothing.
 */
export async function handleLookup(input: unknown, deps: LookupDeps): Promise<LookupResponse> {
  const rawName = (input as { name?: unknown } | null | undefined)?.name;
  if (typeof rawName !== 'string') return fail(400, 'invalid_name');
  const name = rawName.trim();
  if (!name || name.length > MAX_NAME_LENGTH) return fail(400, 'invalid_name');
  const key = lookupKey(name);

  let cached: IngredientRow | null;
  let allowed: boolean;
  try {
    cached = await deps.findCached(key);
    if (cached) return { status: 200, body: { ingredient: toClient(cached) } };
    allowed = await deps.consumeQuota();
  } catch {
    return fail(500, 'lookup_failed');
  }
  if (!allowed) return fail(429, 'rate_limited');

  try {
    const estimate = toEstimateRow(await deps.askModel(name), key);
    if (!estimate.ok) {
      return estimate.reason === 'not_an_ingredient'
        ? { status: 200, body: { ingredient: null } }
        : fail(502, 'lookup_failed');
    }
    const stored = await deps.save(estimate.row);
    return { status: 200, body: { ingredient: toClient(stored) } };
  } catch {
    return fail(502, 'lookup_failed');
  }
}
