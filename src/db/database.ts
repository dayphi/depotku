/**
 * Database layer DepotKu - wrapper tipis di atas @capacitor-community/sqlite.
 *
 * Tujuan utama:
 *   - Inisialisasi koneksi SQLite saat app start (lihat main.tsx).
 *   - Migrasi schema idempotent (CREATE TABLE IF NOT EXISTS).
 *   - Fallback ke implementasi in-memory saat dijalankan di browser/dev mode
 *     supaya developer bisa mock UI tanpa device Android.
 *
 * Semua repository (productionRepo, saleRepo, dll) lewat helper `runQuery` /
 * `selectQuery` di sini — jangan akses CapacitorSQLite langsung dari komponen.
 */

import { Capacitor } from '@capacitor/core';
import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection,
} from '@capacitor-community/sqlite';
import { createMemoryAdapter, type DbAdapter } from './memoryAdapter';

const DB_NAME = 'depotku';
const DB_VERSION = 1;

let adapter: DbAdapter | null = null;

/** Apakah platform native (Android) atau web/dev. */
const isNative = Capacitor.isNativePlatform();

/**
 * Build adapter Capacitor SQLite. Dipakai saat platform = Android.
 */
async function buildSqliteAdapter(): Promise<DbAdapter> {
  const sqlite = new SQLiteConnection(CapacitorSQLite);

  // Cek dan retake koneksi kalau sebelumnya pernah terbuka (mis. hot reload).
  const retCC = await sqlite.checkConnectionsConsistency();
  const isConn = (await sqlite.isConnection(DB_NAME, false)).result;

  let db: SQLiteDBConnection;
  if (retCC.result && isConn) {
    db = await sqlite.retrieveConnection(DB_NAME, false);
  } else {
    db = await sqlite.createConnection(DB_NAME, false, 'no-encryption', DB_VERSION, false);
  }
  await db.open();

  return {
    async run(sql, params = []) {
      const r = await db.run(sql, params);
      return { changes: r.changes?.changes ?? 0, lastId: r.changes?.lastId ?? 0 };
    },
    async select<T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> {
      const r = await db.query(sql, params as never);
      return (r.values ?? []) as T[];
    },
    async transaction(work) {
      // Capacitor SQLite punya `executeTransaction`/`executeSet`, tapi untuk
      // simplicity kita pakai raw BEGIN/COMMIT yang generic.
      await db.execute('BEGIN IMMEDIATE TRANSACTION');
      try {
        const result = await work();
        await db.execute('COMMIT');
        return result;
      } catch (err) {
        try {
          await db.execute('ROLLBACK');
        } catch {
          // ignore
        }
        throw err;
      }
    },
    async exportDatabase() {
      // Sejak v6, exportToJson dipanggil dari instance db, bukan SQLiteConnection.
      const r = await db.exportToJson('full');
      return JSON.stringify(r.export ?? {});
    },
    async importDatabase(json) {
      await sqlite.importFromJson(json);
    },
    async close() {
      await sqlite.closeConnection(DB_NAME, false);
    },
  };
}

/**
 * Apakah aplikasi pakai persistent storage (native SQLite) atau memory fallback.
 * UI bisa pakai ini untuk menampilkan banner "Data tidak tersimpan".
 */
export function isPersistentMode() {
  return persistentMode;
}

let persistentMode = false;

/**
 * Inisialisasi DB sekaligus jalankan migrasi idempotent.
 * Aman dipanggil berkali-kali (akan no-op kalau sudah ready).
 */
export async function initDatabase(): Promise<void> {
  if (adapter) return;

  try {
    if (isNative) {
      adapter = await buildSqliteAdapter();
      persistentMode = true;
    } else {
      adapter = createMemoryAdapter();
      persistentMode = false;
    }
  } catch (err) {
    // Fallback ke memory supaya UI tetap jalan (dev/preview).
    console.warn('[DepotKu] gagal init SQLite native, fallback ke memory:', err);
    adapter = createMemoryAdapter();
    persistentMode = false;
  }

  await migrate();
  await ensureSettingsRow();
}

/** Get adapter aktif. Dijamin sudah inisialisasi. */
export function getDb(): DbAdapter {
  if (!adapter) {
    throw new Error('Database belum di-init. Panggil initDatabase() dulu.');
  }
  return adapter;
}

/** Helper run-query (INSERT/UPDATE/DELETE). */
export async function runQuery(sql: string, params: unknown[] = []) {
  return getDb().run(sql, params);
}

/** Helper select-query (SELECT). */
export async function selectQuery<T = unknown>(sql: string, params: unknown[] = []) {
  return getDb().select<T>(sql, params);
}

/**
 * Helper transaction. `work` boleh menjalankan beberapa runQuery/selectQuery.
 * Kalau memory adapter (dev) tidak support transaksi sungguhan, fallback ke
 * eksekusi langsung tanpa rollback.
 */
export async function withTransaction<T>(work: () => Promise<T>): Promise<T> {
  const db = getDb();
  if (db.transaction) return db.transaction(work);
  return work();
}

/* ---------------------------------------------------------------------------
 * Migrations
 * --------------------------------------------------------------------------*/

async function migrate(): Promise<void> {
  const ddl: string[] = [
    // Catatan: created_at disimpan sebagai ISO 8601 string UTC (mis. "2026-05-14T15:24:09.123Z")
    // supaya konsisten dengan filter BETWEEN dan bisa di-sort lexicographically.
    `CREATE TABLE IF NOT EXISTS productions (
       id          INTEGER PRIMARY KEY AUTOINCREMENT,
       qty         INTEGER NOT NULL,
       liters      INTEGER,
       notes       TEXT,
       created_at  TEXT NOT NULL
     )`,
    `CREATE INDEX IF NOT EXISTS idx_productions_created
       ON productions(created_at)`,
    `CREATE TABLE IF NOT EXISTS sales (
       id              INTEGER PRIMARY KEY AUTOINCREMENT,
       trx_no          TEXT NOT NULL UNIQUE,
       qty             INTEGER NOT NULL,
       price_per_unit  INTEGER NOT NULL,
       total           INTEGER NOT NULL,
       payment         TEXT NOT NULL CHECK (payment IN ('TUNAI','HUTANG')),
       customer_name   TEXT,
       notes           TEXT,
       created_at      TEXT NOT NULL
     )`,
    `CREATE INDEX IF NOT EXISTS idx_sales_created
       ON sales(created_at)`,
    `CREATE TABLE IF NOT EXISTS tank_supplies (
       id          INTEGER PRIMARY KEY AUTOINCREMENT,
       liters      INTEGER NOT NULL,
       cost        INTEGER NOT NULL DEFAULT 0,
       supplier    TEXT,
       vehicle_no  TEXT,
       notes       TEXT,
       created_at  TEXT NOT NULL
     )`,
    `CREATE INDEX IF NOT EXISTS idx_tank_supplies_created
       ON tank_supplies(created_at)`,
    `CREATE TABLE IF NOT EXISTS settings (
       id                   INTEGER PRIMARY KEY,
       depot_name           TEXT NOT NULL DEFAULT 'DepotKu',
       depot_phone          TEXT NOT NULL DEFAULT '',
       default_price        INTEGER NOT NULL DEFAULT 5000,
       opening_stock        INTEGER NOT NULL DEFAULT 0,
       printer_address      TEXT,
       printer_name         TEXT,
       paper_width          INTEGER NOT NULL DEFAULT 58 CHECK (paper_width IN (58,80)),
       auto_print           INTEGER NOT NULL DEFAULT 1,
       liters_per_gallon    INTEGER NOT NULL DEFAULT 19,
       tank_capacity_liters INTEGER NOT NULL DEFAULT 0
     )`,
  ];

  for (const sql of ddl) {
    await runQuery(sql);
  }

  // Idempotent ALTER TABLE untuk existing DB. Jika kolom sudah ada, abaikan error.
  await alterAddColumnIfMissing(
    'settings',
    'liters_per_gallon',
    'INTEGER NOT NULL DEFAULT 19',
  );
  await alterAddColumnIfMissing(
    'settings',
    'tank_capacity_liters',
    'INTEGER NOT NULL DEFAULT 0',
  );
}

async function alterAddColumnIfMissing(table: string, column: string, def: string) {
  try {
    await runQuery(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`);
  } catch (err) {
    // SQLite throws error kalau kolom sudah ada. Aman diabaikan.
    if (!/duplicate column|already exists/i.test(String((err as Error).message))) {
      console.warn(`[DepotKu] alter ${table}.${column} skip:`, err);
    }
  }
}

async function ensureSettingsRow() {
  const rows = await selectQuery<{ count: number }>(
    'SELECT COUNT(*) AS count FROM settings WHERE id = 1',
  );
  if ((rows[0]?.count ?? 0) === 0) {
    await runQuery(
      `INSERT INTO settings (id, depot_name, depot_phone, default_price, opening_stock, paper_width, auto_print)
       VALUES (1, 'DepotKu', '', 5000, 0, 58, 1)`,
    );
  }
}
