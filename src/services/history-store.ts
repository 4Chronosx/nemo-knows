import { parseAnalysis, type SavedScan, type ScanSummary, serializeAnalysis } from './scan-record';

// The scan history lives in a SQLite database on the phone and nowhere else: no account, no
// sync, nothing uploaded. expo-sqlite has native code, so it is loaded on first use. A build
// without it turns into "unavailable" outcomes and not a crashed screen.

/** How many scans are kept. Saving past this drops the oldest. */
export const HISTORY_LIMIT = 100;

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
    const db = await sqlite.openDatabaseAsync('history.db');
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS scans (
        id TEXT PRIMARY KEY NOT NULL,
        scanned_at TEXT NOT NULL,
        product_name TEXT,
        score INTEGER NOT NULL,
        tier TEXT NOT NULL,
        source TEXT,
        payload TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS scans_by_date ON scans (scanned_at DESC);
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

interface SummaryRow {
  id: string;
  scanned_at: string;
  product_name: string | null;
  score: number;
  tier: string;
  source: string | null;
}

function toSummary(row: SummaryRow): ScanSummary | null {
  const { tier, source } = row;
  if (tier !== 'good' && tier !== 'worried' && tier !== 'upset') return null;
  return {
    id: row.id,
    scannedAt: row.scanned_at,
    ...(row.product_name !== null && { productName: row.product_name }),
    score: row.score,
    tier,
    ...((source === 'barcode' || source === 'label') && { source }),
  };
}

const SUMMARY_COLUMNS = 'id, scanned_at, product_name, score, tier, source';

/**
 * Saves a finished scan, replacing any earlier save with the same id, so saving twice is
 * harmless. Returns whether it worked. A failure is not an error the person can act on,
 * so the caller just carries on.
 */
export async function saveScan(scan: SavedScan): Promise<boolean> {
  const db = await database();
  if (!db) return false;
  try {
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT OR REPLACE INTO scans (${SUMMARY_COLUMNS}, payload) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          scan.id,
          scan.scannedAt,
          scan.productName ?? null,
          scan.score,
          scan.tier,
          scan.source ?? null,
          serializeAnalysis(scan.analysis),
        ],
      );
      await db.runAsync(
        'DELETE FROM scans WHERE id NOT IN (SELECT id FROM scans ORDER BY scanned_at DESC LIMIT ?)',
        [HISTORY_LIMIT],
      );
    });
    return true;
  } catch {
    return false;
  }
}

export type ListOutcome =
  | { status: 'ok'; scans: ScanSummary[] }
  /** The history can't be opened on this phone right now. */
  | { status: 'unavailable' };

/** The saved scans, newest first. Reads only the light columns, never the ingredient data. */
export async function listScans(): Promise<ListOutcome> {
  const db = await database();
  if (!db) return { status: 'unavailable' };
  try {
    const rows = await db.getAllAsync<SummaryRow>(
      `SELECT ${SUMMARY_COLUMNS} FROM scans ORDER BY scanned_at DESC LIMIT ?`,
      [HISTORY_LIMIT],
    );
    return {
      status: 'ok',
      scans: rows.map(toSummary).filter((scan): scan is ScanSummary => scan !== null),
    };
  } catch {
    return { status: 'unavailable' };
  }
}

export type GetOutcome =
  | { status: 'found'; scan: SavedScan }
  /** No scan with that id, or its saved data can't be read any more. */
  | { status: 'missing' }
  | { status: 'unavailable' };

export async function getScan(id: string): Promise<GetOutcome> {
  const db = await database();
  if (!db) return { status: 'unavailable' };
  try {
    const row = await db.getFirstAsync<SummaryRow & { payload: string }>(
      `SELECT ${SUMMARY_COLUMNS}, payload FROM scans WHERE id = ?`,
      [id],
    );
    if (!row) return { status: 'missing' };
    const summary = toSummary(row);
    const analysis = parseAnalysis(row.payload);
    if (!summary || !analysis) return { status: 'missing' };
    return { status: 'found', scan: { ...summary, analysis } };
  } catch {
    return { status: 'unavailable' };
  }
}
