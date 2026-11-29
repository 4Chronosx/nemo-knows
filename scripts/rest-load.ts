import type { ToxicityRow } from './build-ecotox.ts';

/** The reference tables this loader may write to; anything else is refused. */
export const LOADABLE_TABLES = ['ingredient_functions', 'aquatic_toxicity'] as const;
export type LoadableTable = (typeof LOADABLE_TABLES)[number];

export interface RestTarget {
  /** The project URL, e.g. https://<ref>.supabase.co */
  url: string;
  /** The service-role key. Only ever sent as a request header; never put in a message. */
  serviceKey: string;
  /** Replaceable for tests. */
  fetchFn?: typeof fetch;
}

/** Splits a list into batches of `size`, keeping order. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  if (!Number.isInteger(size) || size < 1) throw new Error('Batch size must be a positive whole number');
  const batches: T[][] = [];
  for (let start = 0; start < items.length; start += size) batches.push(items.slice(start, start + size));
  return batches;
}

/** An aquatic-toxicity summary as the columns of public.aquatic_toxicity. */
export function toToxicityDbRow(row: ToxicityRow) {
  return {
    cas: row.cas,
    name: row.name,
    lowest_mg_per_l: row.lowestMgPerL,
    median_mg_per_l: row.medianMgPerL,
    results: row.results,
    sea_groups: row.seaGroups,
  };
}

/**
 * Upserts rows into a reference table through the project's REST API, in batches, so a
 * newer download refreshes rows that already exist. Stops at the first batch that fails.
 * Returns how many rows were sent.
 */
export async function upsertRows(
  target: RestTarget,
  table: LoadableTable,
  rows: readonly object[],
  batchSize = 500,
): Promise<number> {
  if (!LOADABLE_TABLES.includes(table)) throw new Error(`Refusing to load into table "${table}"`);
  if (!target.url.startsWith('https://')) throw new Error('The project URL must be https');
  const endpoint = `${target.url.replace(/\/+$/, '')}/rest/v1/${table}`;
  const send = target.fetchFn ?? fetch;

  let sent = 0;
  for (const batch of chunk(rows, batchSize)) {
    const response = await send(endpoint, {
      method: 'POST',
      headers: {
        apikey: target.serviceKey,
        Authorization: `Bearer ${target.serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(batch),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      throw new Error(`Loading ${table} failed (HTTP ${response.status}): ${detail}`);
    }
    sent += batch.length;
  }
  return sent;
}
