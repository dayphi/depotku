/**
 * Repository: sales.
 */

import { format } from 'date-fns';
import { runQuery, selectQuery, withTransaction } from './database';
import type { PaymentMethod, Sale } from '@/types/domain';

export interface CreateSaleInput {
  qty: number;
  pricePerUnit: number;
  payment: PaymentMethod;
  customerName?: string | null;
  notes?: string | null;
}

export interface UpdateSaleInput {
  qty: number;
  pricePerUnit: number;
  payment: PaymentMethod;
  customerName?: string | null;
  notes?: string | null;
}

export const saleRepo = {
  async create(input: CreateSaleInput): Promise<Sale> {
    const { qty, pricePerUnit, payment } = input;
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Jumlah galon harus lebih dari 0');
    }
    if (!Number.isFinite(pricePerUnit) || pricePerUnit < 0) {
      throw new Error('Harga tidak valid');
    }
    const total = qty * pricePerUnit;

    // Generate trx_no + insert dalam satu transaksi supaya nomor sequence
    // tidak collision saat ada concurrent insert. Kalau UNIQUE conflict tetap
    // terjadi (mis. multi-instance), kita retry sekali dengan suffix bertambah.
    const sale = await withTransaction(async () => {
      let attempt = 0;
      while (attempt < 3) {
        const trxNo = await nextTrxNo(attempt);
        try {
          const result = await runQuery(
            `INSERT INTO sales
               (trx_no, qty, price_per_unit, total, payment, customer_name, notes, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              trxNo,
              qty,
              pricePerUnit,
              total,
              payment,
              input.customerName?.trim() || null,
              input.notes?.trim() || null,
              new Date().toISOString(),
            ],
          );
          const rows = await selectQuery<Sale>(`SELECT * FROM sales WHERE id = ?`, [result.lastId]);
          return rows[0]!;
        } catch (err) {
          const msg = (err as Error).message ?? '';
          if (/UNIQUE|constraint|unique/i.test(msg) && attempt < 2) {
            attempt += 1;
            continue;
          }
          throw err;
        }
      }
      throw new Error('Gagal membuat nomor transaksi (race condition).');
    });

    return sale;
  },

  async list(limit = 200): Promise<Sale[]> {
    return selectQuery<Sale>(
      `SELECT * FROM sales ORDER BY created_at DESC LIMIT ?`,
      [limit],
    );
  },

  async listBetween(from: Date, to: Date): Promise<Sale[]> {
    return selectQuery<Sale>(
      `SELECT * FROM sales
        WHERE created_at BETWEEN ? AND ?
        ORDER BY created_at DESC`,
      [toIso(from), toIso(to)],
    );
  },

  async stats(from: Date, to: Date) {
    const rows = await selectQuery<{
      qty: number | null;
      tunai: number | null;
      hutang: number | null;
    }>(
      `SELECT COALESCE(SUM(qty), 0) AS qty,
              COALESCE(SUM(CASE WHEN payment='TUNAI'  THEN total ELSE 0 END), 0) AS tunai,
              COALESCE(SUM(CASE WHEN payment='HUTANG' THEN total ELSE 0 END), 0) AS hutang
         FROM sales
        WHERE created_at BETWEEN ? AND ?`,
      [toIso(from), toIso(to)],
    );
    const r = rows[0] ?? { qty: 0, tunai: 0, hutang: 0 };
    return { qty: r.qty ?? 0, tunai: r.tunai ?? 0, hutang: r.hutang ?? 0 };
  },

  async update(id: number, input: UpdateSaleInput): Promise<Sale> {
    const { qty, pricePerUnit, payment } = input;
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Jumlah galon harus lebih dari 0');
    }
    if (!Number.isFinite(pricePerUnit) || pricePerUnit < 0) {
      throw new Error('Harga tidak valid');
    }
    const total = qty * pricePerUnit;
    await runQuery(
      `UPDATE sales SET
         qty = ?, price_per_unit = ?, total = ?, payment = ?,
         customer_name = ?, notes = ?
       WHERE id = ?`,
      [
        qty,
        pricePerUnit,
        total,
        payment,
        input.customerName?.trim() || null,
        input.notes?.trim() || null,
        id,
      ],
    );
    const rows = await selectQuery<Sale>(`SELECT * FROM sales WHERE id = ?`, [id]);
    if (!rows[0]) throw new Error('Penjualan tidak ditemukan');
    return rows[0];
  },

  async remove(id: number): Promise<void> {
    await runQuery(`DELETE FROM sales WHERE id = ?`, [id]);
  },
};

/**
 * TRX-YYMMDD-### (sequence harian, di-pad 3 digit).
 * Kita pakai MAX(trx_no) bukan COUNT(*) supaya tahan terhadap data yang dihapus.
 * `bump` dipakai untuk retry: kalau attempt kedua, sequence di-add bump.
 */
async function nextTrxNo(bump = 0): Promise<string> {
  const today = new Date();
  const stamp = format(today, 'yyMMdd');
  const prefix = `TRX-${stamp}-`;
  const rows = await selectQuery<{ trx_no: string | null }>(
    `SELECT MAX(trx_no) AS trx_no FROM sales WHERE trx_no LIKE ?`,
    [`${prefix}%`],
  );
  const lastSeq = parseSeq(rows[0]?.trx_no, prefix);
  const seq = lastSeq + 1 + bump;
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

function parseSeq(value: string | null | undefined, prefix: string) {
  if (!value) return 0;
  const tail = value.slice(prefix.length);
  const n = parseInt(tail, 10);
  return Number.isFinite(n) ? n : 0;
}

function toIso(d: Date) {
  // Selalu UTC (Z) supaya cocok dengan format created_at yang di-insert.
  return d.toISOString();
}
