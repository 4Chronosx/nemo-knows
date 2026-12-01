import { localDayKey } from './scan-day';

/** Scans in a day that earn one restoration action. */
export const SCANS_PER_ACTION = 5;
/** How many recent scores the home health is averaged over. */
export const SCORE_WINDOW = 10;
/** How many impact-log entries are kept. */
export const LOG_LIMIT = 20;

export type CauseId = 'coral' | 'turtle' | 'mangrove' | 'cleanup';

export interface Cause {
  id: CauseId;
  name: string;
  /** What one action is. These are simulated in the prototype, never real. */
  outcome: string;
}

export const CAUSES: readonly Cause[] = [
  { id: 'coral', name: 'Coral gardening', outcome: 'Coral fragment planted' },
  { id: 'turtle', name: 'Turtle nest protection', outcome: 'Turtle nest protected' },
  { id: 'mangrove', name: 'Mangrove and seagrass planting', outcome: '3 seedlings planted' },
  { id: 'cleanup', name: 'Coastal cleanups', outcome: '10 kg of trash removed' },
];

export const isCauseId = (value: unknown): value is CauseId =>
  CAUSES.some((cause) => cause.id === value);

export const causeOf = (id: CauseId): Cause => CAUSES.find((cause) => cause.id === id) ?? CAUSES[0]!;

/** One earned action in the impact log. */
export interface ImpactEntry {
  cause: CauseId;
  /** What the action was, as worded when it was earned. */
  label: string;
  /** ISO 8601. */
  at: string;
}

/**
 * Everything the Home tab shows, kept apart from the scan history so clearing History
 * never touches it.
 */
export interface Progress {
  /** The local calendar day `scansToday` belongs to, or '' before the first scan. */
  day: string;
  scansToday: number;
  /** Actions earned over all days. */
  fundedActions: number;
  /** Newest first. */
  log: ImpactEntry[];
  cause: CauseId;
  /** The last scores, newest first. */
  scores: number[];
}

export function emptyProgress(): Progress {
  return { day: '', scansToday: 0, fundedActions: 0, log: [], cause: 'coral', scores: [] };
}

/** Scans made today. A count from an earlier day no longer applies, so it reads as 0. */
export function scansToday(progress: Progress, now: Date): number {
  return progress.day === localDayKey(now) ? progress.scansToday : 0;
}

/** How many of the 5 slots to fill, 0 to 5. The 6th scan starts the next round at 1. */
export function filledSlots(progress: Progress, now: Date): number {
  const count = scansToday(progress, now);
  return count === 0 ? 0 : ((count - 1) % SCANS_PER_ACTION) + 1;
}

/**
 * Adds one finished new scan. It counts toward today (starting a fresh day at local
 * midnight), keeps the score for the home health, and on every 5th scan of the day earns
 * an action for the chosen cause and writes it to the impact log.
 */
export function recordScan(progress: Progress, score: number, now: Date): Progress {
  const count = scansToday(progress, now) + 1;
  const next: Progress = {
    ...progress,
    day: localDayKey(now),
    scansToday: count,
    scores: [score, ...progress.scores].slice(0, SCORE_WINDOW),
  };
  if (count % SCANS_PER_ACTION !== 0) return next;

  const entry: ImpactEntry = {
    cause: progress.cause,
    label: causeOf(progress.cause).outcome,
    at: now.toISOString(),
  };
  return {
    ...next,
    fundedActions: progress.fundedActions + 1,
    log: [entry, ...progress.log].slice(0, LOG_LIMIT),
  };
}

export function chooseCause(progress: Progress, cause: CauseId): Progress {
  return { ...progress, cause };
}
