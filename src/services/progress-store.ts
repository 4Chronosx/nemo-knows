import {
  type CauseId,
  chooseCause,
  emptyProgress,
  type Progress,
  recordScan,
} from '@/domain/progress';

import { parseProgress, serializeProgress } from './progress-record';

// The Home tab's progress (today's count, funded actions, the impact log, the chosen cause and
// the recent scores) lives in its own SQLite file on the phone, apart from history.db. Clearing
// the scan history never touches it. Like history-store.ts, expo-sqlite is loaded on first use,
// and a build without it turns into "unavailable" outcomes and not a crashed screen.

type Database = import('expo-sqlite').SQLiteDatabase;

let opening: Promise<Database | null> | null = null;

async function openDatabase(): Promise<Database | null> {
  let sqlite: typeof import('expo-sqlite');
  try {
    sqlite = await import('expo-sqlite');
  } catch {
    return null;
  }
  try {
    const db = await sqlite.openDatabaseAsync('progress.db');
    // One row, always id 1.
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS progress (
        id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
        payload TEXT NOT NULL
      );
    `);
    return db;
  } catch {
    return null;
  }
}

/** One shared connection. A failed open is forgotten, so the next call tries again. */
function database(): Promise<Database | null> {
  opening ??= openDatabase().then((db) => {
    if (!db) opening = null;
    return db;
  });
  return opening;
}

export type ProgressOutcome =
  | { status: 'ok'; progress: Progress }
  /** The progress can't be opened on this phone right now. */
  | { status: 'unavailable' };

async function read(db: Database): Promise<Progress> {
  const row = await db.getFirstAsync<{ payload: string }>('SELECT payload FROM progress WHERE id = 1');
  // Nothing saved yet, or a record that can't be trusted: start from a fresh one.
  return (row && parseProgress(row.payload)) || emptyProgress();
}

/** Changes happen one after another, so two quick scans can't overwrite each other. */
let queue: Promise<unknown> = Promise.resolve();

function update(change: (progress: Progress) => Progress): Promise<ProgressOutcome> {
  const run = async (): Promise<ProgressOutcome> => {
    const db = await database();
    if (!db) return { status: 'unavailable' };
    try {
      const progress = change(await read(db));
      await db.runAsync('INSERT OR REPLACE INTO progress (id, payload) VALUES (1, ?)', [
        serializeProgress(progress),
      ]);
      return { status: 'ok', progress };
    } catch {
      return { status: 'unavailable' };
    }
  };
  const result = queue.then(run, run);
  queue = result;
  return result;
}

export async function loadProgress(): Promise<ProgressOutcome> {
  const db = await database();
  if (!db) return { status: 'unavailable' };
  try {
    return { status: 'ok', progress: await read(db) };
  } catch {
    return { status: 'unavailable' };
  }
}

/** Counts one finished new scan. Never call this for a scan reopened from History. */
export function recordFinishedScan(score: number, now: Date = new Date()): Promise<ProgressOutcome> {
  return update((progress) => recordScan(progress, score, now));
}

export function saveCause(cause: CauseId): Promise<ProgressOutcome> {
  return update((progress) => chooseCause(progress, cause));
}
