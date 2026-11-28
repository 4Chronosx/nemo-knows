import { type IngredientRow, toEstimateRow } from './estimate.ts';
import type { RetrievedFacts } from './fact-retriever.ts';
import type { FactSheet } from './facts.ts';
import { toRulesRow } from './grounded.ts';
import { lookupKey } from './lookup-key.ts';
import { rate } from './rating-rules.ts';

/** Everything the lookup needs from the outside world, so the flow can be tested without it. */
export interface LookupDeps {
  /** A cached rating for this key, or null. */
  findCached(key: string): Promise<IngredientRow | null>;
  /** Spends one lookup of this caller's quota. False when they're over the limit. */
  consumeQuota(): Promise<boolean>;
  /** What the public sources say about this name; sources that fail are reported, not thrown. */
  retrieveFacts(name: string): Promise<RetrievedFacts>;
  /** The model's raw (untrusted) explanation of a rating the rules already decided. */
  explain(
    name: string,
    facts: FactSheet,
    rating: { concern: IngredientRow['concern']; reason: string },
  ): Promise<unknown>;
  /** The model's raw (untrusted) best-guess answer for a name no public data could rate. */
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

/** Retrieval reports its own failures; if it throws anyway, treat every source as failed. */
async function retrieve(name: string, deps: LookupDeps): Promise<RetrievedFacts> {
  try {
    return await deps.retrieveFacts(name);
  } catch {
    return { facts: { sources: [] }, failedSources: ['retrieval'] };
  }
}

/**
 * Cache first. Only a cache miss spends quota and does the work: gather public facts,
 * then either rate by rules (the model only explains) or, when the facts can't rate it,
 * ask the model for a labelled estimate. A failure at any step caches nothing.
 *
 * If a source failed while the facts were gathered, the result is still returned but not
 * cached: the facts are incomplete, and a rating (or guess) made during an outage should
 * not become the permanent answer.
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

  const { facts, failedSources } = await retrieve(name, deps);
  const rating = rate(facts);

  try {
    let row: IngredientRow;
    if (rating.ok) {
      const answer = await deps.explain(name, facts, {
        concern: rating.concern,
        reason: rating.reason,
      });
      const built = toRulesRow({ key, name, facts, rating, answer });
      if (!built.ok) return fail(502, 'lookup_failed');
      row = built.row;
    } else {
      const estimate = toEstimateRow(await deps.askModel(name), key);
      if (!estimate.ok) {
        return estimate.reason === 'not_an_ingredient'
          ? { status: 200, body: { ingredient: null } }
          : fail(502, 'lookup_failed');
      }
      row = estimate.row;
    }
    const result = failedSources.length === 0 ? await deps.save(row) : row;
    return { status: 200, body: { ingredient: toClient(result) } };
  } catch {
    return fail(502, 'lookup_failed');
  }
}
