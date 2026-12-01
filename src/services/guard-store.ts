import { cleanGuardKeys } from '@/domain/guard';

// The guard list lives in a SQLite database on the phone and nowhere else, like the scan history.
// expo-sqlite has native code, so it is loaded on first use. A build without it turns into an
// "unavailable" outcome and not a crashed screen. Entries are lookup keys (see lookup-key.ts).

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
    const db = await sqlite.openDatabaseAsync('guard.db');
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS guard_entries (
        key TEXT PRIMARY KEY NOT NULL,
        position INTEGER NOT NULL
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

export type GuardOutcome =
  | { status: 'ok'; keys: string[] }
  /** The guard list can't be opened on this phone right now. */
  | { status: 'unavailable' };

/** The saved guard list, as lookup keys in the order they were added. */
export async function loadGuardKeys(): Promise<GuardOutcome> {
  const db = await database();
  if (!db) return { status: 'unavailable' };
  try {
    const rows = await db.getAllAsync<{ key: string }>(
      'SELECT key FROM guard_entries ORDER BY position ASC',
    );
    return { status: 'ok', keys: cleanGuardKeys(rows.map((row) => row.key)) };
  } catch {
    return { status: 'unavailable' };
  }
}

/** Replaces the saved guard list. Returns whether it worked. */
export async function saveGuardKeys(keys: readonly string[]): Promise<boolean> {
  const db = await database();
  if (!db) return false;
  const clean = cleanGuardKeys(keys);
  try {
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM guard_entries');
      for (const [position, key] of clean.entries()) {
        await db.runAsync('INSERT INTO guard_entries (key, position) VALUES (?, ?)', [key, position]);
      }
    });
    return true;
  } catch {
    return false;
  }
}
