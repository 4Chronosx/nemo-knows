import {
  isCauseId,
  type ImpactEntry,
  LOG_LIMIT,
  type Progress,
  SCORE_WINDOW,
} from '@/domain/progress';

/**
 * What the progress record looks like on disk, and how to read it back safely, in the
 * same spirit as scan-record.ts: anything it can't fully trust is skipped, not half loaded.
 */

/** Bump when the stored shape changes. A record of any other version is ignored. */
const VERSION = 1;

export function serializeProgress(progress: Progress): string {
  return JSON.stringify({ v: VERSION, progress });
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

function parseEntry(value: unknown): ImpactEntry | null {
  if (!isRecord(value)) return null;
  const { cause, label, at } = value;
  if (!isCauseId(cause) || typeof label !== 'string' || typeof at !== 'string') return null;
  return { cause, label, at };
}

/** Reads a stored record back, or returns null for corrupt text, another version or a bad field. */
export function parseProgress(json: string): Progress | null {
  let record: unknown;
  try {
    record = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(record) || record.v !== VERSION || !isRecord(record.progress)) return null;
  const p = record.progress;

  const { day, scansToday, fundedActions, cause } = p;
  if (typeof day !== 'string' || !isCount(scansToday) || !isCount(fundedActions)) return null;
  if (!isCauseId(cause)) return null;
  if (!Array.isArray(p.scores) || !Array.isArray(p.log)) return null;

  const scores: number[] = [];
  for (const score of p.scores) {
    if (!isCount(score) || score > 100) return null;
    scores.push(score);
  }
  const log: ImpactEntry[] = [];
  for (const item of p.log) {
    const entry = parseEntry(item);
    if (!entry) return null;
    log.push(entry);
  }

  return {
    day,
    scansToday,
    fundedActions,
    log: log.slice(0, LOG_LIMIT),
    cause,
    scores: scores.slice(0, SCORE_WINDOW),
  };
}
