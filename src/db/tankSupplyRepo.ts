/**
 * Repository: tank_supplies (pasokan air dari mobil tanki).
 */

import { runQuery, selectQuery } from './database';
import type { TankSupply } from '@/types/domain';

export interface CreateTankSupplyInput {
  liters: number;
  cost?: number;
  supplier?: string | null;
  vehicleNo?: string | null;
  notes?: string | null;
}

export interface UpdateTankSupplyInput {
  liters: number;
  cost?: number;
  supplier?: string | null;
  vehicleNo?: string | null;
  notes?: string | null;
}

export const tankSupplyRepo = {
  async create(input: CreateTankSupplyInput): Promise<TankSupply> {
    const { liters, cost = 0, supplier = null, vehicleNo = null, notes = null } = input;
    if (!Number.isFinite(liters) || liters <= 0) {
      throw new Error('Jumlah liter harus lebih dari 0');
    }
    const result = await runQuery(
      `INSERT INTO tank_supplies (liters, cost, supplier, vehicle_no, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [liters, cost, supplier, vehicleNo, notes, new Date().toISOString()],
    );
    const rows = await selectQuery<TankSupply>(
      `SELECT * FROM tank_supplies WHERE id = ?`,
      [result.lastId],
    );
    return rows[0]!;
  },

  async list(limit = 200): Promise<TankSupply[]> {
    return selectQuery<TankSupply>(
      `SELECT * FROM tank_supplies ORDER BY created_at DESC LIMIT ?`,
      [limit],
    );
  },

  async listBetween(from: Date, to: Date): Promise<TankSupply[]> {
    return selectQuery<TankSupply>(
      `SELECT * FROM tank_supplies
         WHERE created_at BETWEEN ? AND ?
       ORDER BY created_at DESC`,
      [toIso(from), toIso(to)],
    );
  },

  async sumLitersBetween(from: Date, to: Date): Promise<number> {
    const rows = await selectQuery<{ total: number | null }>(
      `SELECT COALESCE(SUM(liters), 0) AS total
         FROM tank_supplies
        WHERE created_at BETWEEN ? AND ?`,
      [toIso(from), toIso(to)],
    );
    return rows[0]?.total ?? 0;
  },

  async sumCostBetween(from: Date, to: Date): Promise<number> {
    const rows = await selectQuery<{ total: number | null }>(
      `SELECT COALESCE(SUM(cost), 0) AS total
         FROM tank_supplies
        WHERE created_at BETWEEN ? AND ?`,
      [toIso(from), toIso(to)],
    );
    return rows[0]?.total ?? 0;
  },

  async update(id: number, input: UpdateTankSupplyInput): Promise<TankSupply> {
    const { liters, cost = 0, supplier = null, vehicleNo = null, notes = null } = input;
    if (!Number.isFinite(liters) || liters <= 0) {
      throw new Error('Jumlah liter harus lebih dari 0');
    }
    await runQuery(
      `UPDATE tank_supplies SET liters = ?, cost = ?, supplier = ?, vehicle_no = ?, notes = ?
       WHERE id = ?`,
      [liters, cost, supplier, vehicleNo, notes, id],
    );
    const rows = await selectQuery<TankSupply>(
      `SELECT * FROM tank_supplies WHERE id = ?`,
      [id],
    );
    if (!rows[0]) throw new Error('Pasokan tidak ditemukan');
    return rows[0];
  },

  async remove(id: number): Promise<void> {
    await runQuery(`DELETE FROM tank_supplies WHERE id = ?`, [id]);
  },
};

function toIso(d: Date) {
  return d.toISOString();
}
