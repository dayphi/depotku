/**
 * Repository: productions.
 * Semua akses tabel `productions` melewati modul ini.
 */

import { runQuery, selectQuery } from './database';
import type { Production } from '@/types/domain';

export interface CreateProductionInput {
  qty: number;
  liters?: number | null;
  notes?: string | null;
}

export interface UpdateProductionInput {
  qty: number;
  liters?: number | null;
  notes?: string | null;
}

export const productionRepo = {
  async create(input: CreateProductionInput): Promise<Production> {
    const { qty, liters = null, notes = null } = input;
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Jumlah produksi harus lebih dari 0');
    }
    const result = await runQuery(
      `INSERT INTO productions (qty, liters, notes, created_at) VALUES (?, ?, ?, ?)`,
      [qty, liters, notes, new Date().toISOString()],
    );
    const rows = await selectQuery<Production>(
      `SELECT * FROM productions WHERE id = ?`,
      [result.lastId],
    );
    return rows[0]!;
  },

  /** List terbaru (dipakai di Riwayat). */
  async list(limit = 200): Promise<Production[]> {
    return selectQuery<Production>(
      `SELECT * FROM productions ORDER BY created_at DESC LIMIT ?`,
      [limit],
    );
  },

  /** Range tanggal (untuk laporan). `from` & `to` adalah Date. */
  async listBetween(from: Date, to: Date): Promise<Production[]> {
    return selectQuery<Production>(
      `SELECT * FROM productions
         WHERE created_at BETWEEN ? AND ?
       ORDER BY created_at DESC`,
      [toIso(from), toIso(to)],
    );
  },

  async sumQtyBetween(from: Date, to: Date): Promise<number> {
    const rows = await selectQuery<{ total: number | null }>(
      `SELECT COALESCE(SUM(qty), 0) AS total
         FROM productions
        WHERE created_at BETWEEN ? AND ?`,
      [toIso(from), toIso(to)],
    );
    return rows[0]?.total ?? 0;
  },

  /** Total liter air yang dipakai untuk produksi (kalau kolom liters diisi). */
  async sumLitersBetween(from: Date, to: Date): Promise<number> {
    const rows = await selectQuery<{ total: number | null }>(
      `SELECT COALESCE(SUM(liters), 0) AS total
         FROM productions
        WHERE created_at BETWEEN ? AND ?
          AND liters IS NOT NULL`,
      [toIso(from), toIso(to)],
    );
    return rows[0]?.total ?? 0;
  },

  async update(id: number, input: UpdateProductionInput): Promise<Production> {
    const { qty, liters = null, notes = null } = input;
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Jumlah produksi harus lebih dari 0');
    }
    await runQuery(
      `UPDATE productions SET qty = ?, liters = ?, notes = ? WHERE id = ?`,
      [qty, liters, notes, id],
    );
    const rows = await selectQuery<Production>(
      `SELECT * FROM productions WHERE id = ?`,
      [id],
    );
    if (!rows[0]) throw new Error('Produksi tidak ditemukan');
    return rows[0];
  },

  async remove(id: number): Promise<void> {
    await runQuery(`DELETE FROM productions WHERE id = ?`, [id]);
  },
};

function toIso(d: Date) {
  // Selalu UTC (Z). Konsisten dengan format yang disimpan di kolom created_at.
  return d.toISOString();
}
