import type { Report } from '@/domain/report';

// Product reports live in a SQLite database on the phone and nowhere else: no Supabase table, no
// network. expo-sqlite has native code, so it is loaded on first use. A build without it turns into
// an "unavailable" outcome and not a crashed screen.

/** How many reports are kept. Saving past this drops the oldest. */
export const REPORT_LIMIT = 100;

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
    const db = await sqlite.openDatabaseAsync('reports.db');
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY NOT NULL,
        created_at TEXT NOT NULL,
        product_name TEXT NOT NULL,
        ingredients TEXT NOT NULL,
        votes INTEGER NOT NULL,
        confirmed INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS reports_by_date ON reports (created_at DESC);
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

interface ReportRow {
  id: string;
  created_at: string;
  product_name: string;
  ingredients: string;
  votes: number;
  confirmed: number;
}

function toReport(row: ReportRow): Report {
  return {
    id: row.id,
    productName: row.product_name,
    ingredients: row.ingredients,
    votes: row.votes,
    confirmed: row.confirmed === 1,
    createdAt: row.created_at,
  };
}

export type ReportsOutcome =
  | { status: 'ok'; reports: Report[] }
  /** The reports can't be opened on this phone right now. */
  | { status: 'unavailable' };

/** The saved reports, newest first. */
export async function listReports(): Promise<ReportsOutcome> {
  const db = await database();
  if (!db) return { status: 'unavailable' };
  try {
    const rows = await db.getAllAsync<ReportRow>(
      'SELECT id, created_at, product_name, ingredients, votes, confirmed FROM reports ORDER BY created_at DESC LIMIT ?',
      [REPORT_LIMIT],
    );
    return { status: 'ok', reports: rows.map(toReport) };
  } catch {
    return { status: 'unavailable' };
  }
}

/** Saves a report, replacing an earlier one with the same id. Returns whether it worked. */
export async function saveReport(report: Report): Promise<boolean> {
  const db = await database();
  if (!db) return false;
  try {
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        'INSERT OR REPLACE INTO reports (id, created_at, product_name, ingredients, votes, confirmed) VALUES (?, ?, ?, ?, ?, ?)',
        [
          report.id,
          report.createdAt,
          report.productName,
          report.ingredients,
          report.votes,
          report.confirmed ? 1 : 0,
        ],
      );
      await db.runAsync(
        'DELETE FROM reports WHERE id NOT IN (SELECT id FROM reports ORDER BY created_at DESC LIMIT ?)',
        [REPORT_LIMIT],
      );
    });
    return true;
  } catch {
    return false;
  }
}
