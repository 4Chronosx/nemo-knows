import type { Analysis, RatedIngredient, Tier } from '@/domain/types';

import { parseIngredient } from './parse-ingredient';

/**
 * What a saved scan looks like on disk, and how to read it back safely.
 *
 * A saved scan is a snapshot of the finished analysis, not the label text to analyse
 * again. That keeps the History list and the reopened result in agreement even after
 * the scoring or the ingredient database changes in an app update.
 */

/** Bump when the stored shape changes. Records of any other version are skipped. */
const VERSION = 1;

export type ScanSource = 'barcode' | 'label';

/** Everything the History list needs, so it never has to read the ingredient data. */
export interface ScanSummary {
  id: string;
  /** ISO 8601. */
  scannedAt: string;
  productName?: string;
  score: number;
  tier: Tier;
  /** Where the ingredients came from. Absent for pasted text. */
  source?: ScanSource;
}

export interface SavedScan extends ScanSummary {
  analysis: Analysis;
}

const isSource = (value: unknown): value is ScanSource => value === 'barcode' || value === 'label';

/**
 * Makes the record to save for a finished analysis, or null when there is nothing worth
 * saving: with no rated ingredient there is no score to show in History.
 */
export function createScan(
  analysis: Analysis,
  meta: { id: string; scannedAt: string; source?: string },
): SavedScan | null {
  if (analysis.score === null || analysis.tier === null) return null;
  return {
    id: meta.id,
    scannedAt: meta.scannedAt,
    ...(analysis.productName !== undefined && { productName: analysis.productName }),
    score: analysis.score,
    tier: analysis.tier,
    ...(isSource(meta.source) && { source: meta.source }),
    analysis,
  };
}

/** What to call a scan in the list: the product name, or where the ingredients came from. */
export function scanTitle({
  productName,
  source,
}: {
  productName?: string | undefined;
  source?: string | undefined;
}): string {
  const name = productName?.trim();
  if (name) return name;
  if (source === 'barcode') return 'Scanned product';
  if (source === 'label') return 'Label photo';
  return 'Pasted ingredients';
}

export function serializeAnalysis(analysis: Analysis): string {
  return JSON.stringify({ v: VERSION, analysis });
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

const isTier = (value: unknown): value is Tier =>
  value === 'good' || value === 'worried' || value === 'upset';

function parseRated(value: unknown): RatedIngredient | null {
  if (!isRecord(value)) return null;
  const ingredient = parseIngredient(value.ingredient);
  if (!ingredient) return null;
  const { kind, position, percent } = value;
  if (kind !== 'active' && kind !== 'inactive') return null;
  if (typeof position !== 'number' || !Number.isFinite(position) || position < 0) return null;
  if (percent !== undefined && (typeof percent !== 'number' || !Number.isFinite(percent))) {
    return null;
  }
  return { ingredient, kind, position, ...(percent !== undefined && { percent }) };
}

/**
 * Reads a stored analysis back. Returns null for anything it can't fully trust (corrupt
 * text, another version, a field of the wrong type) instead of loading part of it, so
 * the app skips that scan and carries on.
 */
export function parseAnalysis(json: string): Analysis | null {
  let record: unknown;
  try {
    record = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(record) || record.v !== VERSION || !isRecord(record.analysis)) return null;
  const a = record.analysis;

  const { score, tier, verdict, productName } = a;
  if (score !== null && !(isCount(score) && score <= 100)) return null;
  if (tier !== null && !isTier(tier)) return null;
  if (typeof verdict !== 'string') return null;
  if (productName !== undefined && typeof productName !== 'string') return null;
  if (typeof a.isEmpty !== 'boolean') return null;

  const { counts, coverage } = a;
  if (!isRecord(counts) || !isCount(counts.high) || !isCount(counts.moderate) || !isCount(counts.low)) {
    return null;
  }
  if (
    !isRecord(coverage) ||
    !isCount(coverage.rated) ||
    !isCount(coverage.total) ||
    !isCount(coverage.estimated)
  ) {
    return null;
  }

  if (!Array.isArray(a.rated) || !Array.isArray(a.unknown)) return null;
  const rated: RatedIngredient[] = [];
  for (const item of a.rated) {
    const parsed = parseRated(item);
    if (!parsed) return null;
    rated.push(parsed);
  }
  const unknown: string[] = [];
  for (const name of a.unknown) {
    if (typeof name !== 'string') return null;
    unknown.push(name);
  }

  return {
    ...(productName !== undefined && { productName }),
    score,
    tier,
    verdict,
    counts: { high: counts.high, moderate: counts.moderate, low: counts.low },
    coverage: { rated: coverage.rated, total: coverage.total, estimated: coverage.estimated },
    rated,
    unknown,
    isEmpty: a.isEmpty,
  };
}
