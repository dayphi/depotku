/**
 * Backup & Restore service.
 *
 * Strategi:
 *  - Backup: export semua tabel ke JSON, simpan ke Filesystem.Documents
 *    di Android (atau download di browser).
 *  - Restore: pengguna paste/pilih file, lalu kita parse & insert kembali.
 *    Untuk simplicity & safety, restore meng-overwrite seluruh tabel.
 */

import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { runQuery, selectQuery, withTransaction } from '@/db/database';
import type { Production, Sale, TankSupply, AppSettings } from '@/types/domain';

interface BackupPayload {
  version: 1;
  createdAt: string;
  productions: Production[];
  sales: Sale[];
  tankSupplies?: TankSupply[];
  settings: AppSettings | null;
}

export const backupService = {
  /**
   * Bangun payload backup dari DB. Tidak menulis file di sini supaya bisa
   * dipakai untuk preview / share / save.
   */
  async exportPayload(): Promise<BackupPayload> {
    const [productions, sales, tankSupplies, settings] = await Promise.all([
      selectQuery<Production>('SELECT * FROM productions ORDER BY id'),
      selectQuery<Sale>('SELECT * FROM sales ORDER BY id'),
      selectQuery<TankSupply>('SELECT * FROM tank_supplies ORDER BY id'),
      selectQuery<AppSettings>('SELECT * FROM settings WHERE id = 1'),
    ]);
    return {
      version: 1,
      createdAt: new Date().toISOString(),
      productions,
      sales,
      tankSupplies,
      settings: settings[0] ?? null,
    };
  },

  /**
   * Tulis backup ke storage. Di Android: Documents/depotku-backup-<ts>.json,
   * lalu offer share. Di web: trigger download.
   */
  async backupToFile(): Promise<string> {
    const payload = await this.exportPayload();
    const json = JSON.stringify(payload, null, 2);
    const fileName = `depotku-backup-${stamp()}.json`;

    if (Capacitor.isNativePlatform()) {
      const result = await Filesystem.writeFile({
        path: fileName,
        data: json,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      try {
        await Share.share({
          title: 'Backup DepotKu',
          text: 'Cadangan database DepotKu',
          url: result.uri,
          dialogTitle: 'Bagikan backup',
        });
      } catch {
        // user cancel share
      }
      return result.uri;
    }

    // Web fallback (dev)
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return fileName;
  },

  /**
   * Restore dari JSON string. Akan menghapus seluruh data lama dulu.
   * Seluruh operasi dijalankan dalam transaction supaya kalau gagal di tengah
   * data lama tetap aman (rollback otomatis).
   */
  async restoreFromJson(rawJson: string): Promise<void> {
    let parsed: BackupPayload;
    try {
      parsed = JSON.parse(rawJson) as BackupPayload;
    } catch {
      throw new Error('File backup tidak valid (bukan JSON)');
    }
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.productions) || !Array.isArray(parsed.sales)) {
      throw new Error('Struktur backup tidak dikenali');
    }

    // Validasi field utama supaya gak insert data corrupt.
    for (const p of parsed.productions) {
      if (!Number.isInteger(p.id) || !Number.isFinite(p.qty) || typeof p.created_at !== 'string') {
        throw new Error('Data produksi corrupt di file backup');
      }
    }
    for (const s of parsed.sales) {
      if (!Number.isInteger(s.id) || typeof s.trx_no !== 'string' || typeof s.created_at !== 'string') {
        throw new Error('Data penjualan corrupt di file backup');
      }
    }

    const tankSupplies = parsed.tankSupplies ?? [];
    for (const t of tankSupplies) {
      if (!Number.isInteger(t.id) || !Number.isFinite(t.liters) || typeof t.created_at !== 'string') {
        throw new Error('Data pasokan air corrupt di file backup');
      }
    }

    await withTransaction(async () => {
      await runQuery('DELETE FROM productions');
      await runQuery('DELETE FROM sales');
      await runQuery('DELETE FROM tank_supplies');

      for (const p of parsed.productions) {
        await runQuery(
          `INSERT INTO productions (id, qty, liters, notes, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          [p.id, p.qty, p.liters, p.notes, p.created_at],
        );
      }
      for (const s of parsed.sales) {
        await runQuery(
          `INSERT INTO sales (id, trx_no, qty, price_per_unit, total, payment, customer_name, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            s.id,
            s.trx_no,
            s.qty,
            s.price_per_unit,
            s.total,
            s.payment,
            s.customer_name,
            s.notes,
            s.created_at,
          ],
        );
      }
      for (const t of tankSupplies) {
        await runQuery(
          `INSERT INTO tank_supplies (id, liters, cost, supplier, vehicle_no, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [t.id, t.liters, t.cost, t.supplier, t.vehicle_no, t.notes, t.created_at],
        );
      }
      if (parsed.settings) {
        const st = parsed.settings;
        await runQuery(
          `UPDATE settings SET
              depot_name=?, depot_phone=?, default_price=?, opening_stock=?,
              printer_address=?, printer_name=?, paper_width=?, auto_print=?
            WHERE id=1`,
          [
            st.depot_name,
            st.depot_phone,
            st.default_price,
            st.opening_stock,
            st.printer_address,
            st.printer_name,
            st.paper_width,
            st.auto_print,
          ],
        );
      }
    });
  },
};

function stamp() {
  return new Date()
    .toISOString()
    .replace(/-|:|T/g, '')
    .replace(/\..+/, '');
}
