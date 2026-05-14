/**
 * Memory adapter - fallback dev-only saat aplikasi dijalankan di browser
 * (capacitor SQLite plugin belum tersedia). Implementasi mini SQL parser
 * tidak masuk akal di sini, jadi adapter ini cuma menyimpan rows in-memory
 * dan mensupport DDL/DML lewat penanganan kasus yang dipakai DepotKu.
 *
 * Tujuannya: developer bisa render UI di browser dengan data dummy tanpa
 * harus build APK setiap kali. Production tetap pakai SQLite native.
 */

export interface DbAdapter {
  run: (sql: string, params?: unknown[]) => Promise<{ changes: number; lastId: number }>;
  select: <T = unknown>(sql: string, params?: unknown[]) => Promise<T[]>;
  /** Optional. Kalau tidak ada, caller akan jalan tanpa transaksi. */
  transaction?: <T>(work: () => Promise<T>) => Promise<T>;
  exportDatabase: () => Promise<string>;
  importDatabase: (json: string) => Promise<void>;
  close: () => Promise<void>;
}

interface ProductionRow {
  id: number;
  qty: number;
  liters: number | null;
  notes: string | null;
  created_at: string;
}

interface SaleRow {
  id: number;
  trx_no: string;
  qty: number;
  price_per_unit: number;
  total: number;
  payment: 'TUNAI' | 'HUTANG';
  customer_name: string | null;
  notes: string | null;
  created_at: string;
}

interface TankSupplyRow {
  id: number;
  liters: number;
  cost: number;
  supplier: string | null;
  vehicle_no: string | null;
  notes: string | null;
  created_at: string;
}

interface SettingsRow {
  id: number;
  depot_name: string;
  depot_phone: string;
  default_price: number;
  opening_stock: number;
  printer_address: string | null;
  printer_name: string | null;
  paper_width: 58 | 80;
  auto_print: 0 | 1;
  liters_per_gallon: number;
  tank_capacity_liters: number;
}

export function createMemoryAdapter(): DbAdapter {
  const state = {
    productions: [] as ProductionRow[],
    sales: [] as SaleRow[],
    tankSupplies: [] as TankSupplyRow[],
    settings: [] as SettingsRow[],
    seq: { productions: 0, sales: 0, tankSupplies: 0 },
  };

  const nowIso = () => new Date().toISOString();

  /** Sangat naif. Hanya cocok untuk SQL yang dipakai aplikasi ini. */
  function execRun(sql: string, params: unknown[]) {
    const s = sql.trim().toLowerCase();

    // Skip DDL
    if (s.startsWith('create table') || s.startsWith('create index')) {
      return { changes: 0, lastId: 0 };
    }

    if (s.startsWith('insert into productions')) {
      // Param: qty, liters, notes, created_at
      const [qty, liters, notes, createdAt] = params as [number, number | null, string | null, string?];
      const id = ++state.seq.productions;
      state.productions.push({ id, qty, liters, notes, created_at: createdAt ?? nowIso() });
      return { changes: 1, lastId: id };
    }
    if (s.startsWith('insert into sales')) {
      const [trx_no, qty, price, total, payment, name, notes, createdAt] = params as [
        string,
        number,
        number,
        number,
        'TUNAI' | 'HUTANG',
        string | null,
        string | null,
        string?,
      ];
      const id = ++state.seq.sales;
      state.sales.push({
        id,
        trx_no,
        qty,
        price_per_unit: price,
        total,
        payment,
        customer_name: name,
        notes,
        created_at: createdAt ?? nowIso(),
      });
      return { changes: 1, lastId: id };
    }
    if (s.startsWith('insert into tank_supplies')) {
      const [liters, cost, supplier, vehicleNo, notes, createdAt] = params as [
        number, number, string | null, string | null, string | null, string?,
      ];
      const id = ++state.seq.tankSupplies;
      state.tankSupplies.push({ id, liters, cost, supplier, vehicle_no: vehicleNo, notes, created_at: createdAt ?? nowIso() });
      return { changes: 1, lastId: id };
    }
    if (s.startsWith('delete from tank_supplies')) {
      const id = Number(params[0]);
      const before = state.tankSupplies.length;
      state.tankSupplies = state.tankSupplies.filter((p) => p.id !== id);
      return { changes: before - state.tankSupplies.length, lastId: 0 };
    }
    if (s.startsWith('insert into settings')) {
      state.settings.push({
        id: 1,
        depot_name: 'DepotKu',
        depot_phone: '',
        default_price: 5000,
        opening_stock: 0,
        printer_address: null,
        printer_name: null,
        paper_width: 58,
        auto_print: 1,
        liters_per_gallon: 19,
        tank_capacity_liters: 0,
      });
      return { changes: 1, lastId: 1 };
    }
    if (s.startsWith('alter table')) {
      // Memory adapter ignore ALTER TABLE: kolom default sudah ada di SettingsRow.
      return { changes: 0, lastId: 0 };
    }
    if (s.startsWith('update productions')) {
      // UPDATE productions SET qty=?, liters=?, notes=? WHERE id=?
      const id = Number(params[params.length - 1]);
      const row = state.productions.find((p) => p.id === id);
      if (row) {
        row.qty = params[0] as number;
        row.liters = params[1] as number | null;
        row.notes = params[2] as string | null;
        return { changes: 1, lastId: id };
      }
      return { changes: 0, lastId: 0 };
    }
    if (s.startsWith('update sales')) {
      // UPDATE sales SET qty=?, price_per_unit=?, total=?, payment=?, customer_name=?, notes=? WHERE id=?
      const id = Number(params[params.length - 1]);
      const row = state.sales.find((p) => p.id === id);
      if (row) {
        row.qty = params[0] as number;
        row.price_per_unit = params[1] as number;
        row.total = params[2] as number;
        row.payment = params[3] as 'TUNAI' | 'HUTANG';
        row.customer_name = params[4] as string | null;
        row.notes = params[5] as string | null;
        return { changes: 1, lastId: id };
      }
      return { changes: 0, lastId: 0 };
    }
    if (s.startsWith('update tank_supplies')) {
      // UPDATE tank_supplies SET liters=?, cost=?, supplier=?, vehicle_no=?, notes=? WHERE id=?
      const id = Number(params[params.length - 1]);
      const row = state.tankSupplies.find((p) => p.id === id);
      if (row) {
        row.liters = params[0] as number;
        row.cost = params[1] as number;
        row.supplier = params[2] as string | null;
        row.vehicle_no = params[3] as string | null;
        row.notes = params[4] as string | null;
        return { changes: 1, lastId: id };
      }
      return { changes: 0, lastId: 0 };
    }
    if (s.startsWith('update settings')) {
      // Disederhanakan: replace seluruh kolom yang dikirim store.
      // Format SQL: UPDATE settings SET col=?, ... WHERE id=1
      const cols = sql
        .replace(/.*set\s+/i, '')
        .replace(/\s+where.*/i, '')
        .split(',')
        .map((p) => p.split('=')[0].trim());
      const row = state.settings[0];
      if (row) {
        cols.forEach((col, idx) => {
          (row as unknown as Record<string, unknown>)[col] = params[idx];
        });
      }
      return { changes: 1, lastId: 1 };
    }
    if (s.startsWith('delete from productions')) {
      const id = Number(params[0]);
      const before = state.productions.length;
      state.productions = state.productions.filter((p) => p.id !== id);
      return { changes: before - state.productions.length, lastId: 0 };
    }
    if (s.startsWith('delete from sales')) {
      const id = Number(params[0]);
      const before = state.sales.length;
      state.sales = state.sales.filter((p) => p.id !== id);
      return { changes: before - state.sales.length, lastId: 0 };
    }
    return { changes: 0, lastId: 0 };
  }

  function execSelect<T>(sql: string, params: unknown[]): T[] {
    const s = sql.trim().toLowerCase().replace(/\s+/g, ' ');

    if (s.includes('count(*)') && s.includes('from settings')) {
      return [{ count: state.settings.length } as unknown as T];
    }

    if (s.includes('from settings')) {
      return state.settings.slice() as unknown as T[];
    }

    // Aggregate stats untuk sales (saleRepo.stats)
    if (s.includes('from sales') && s.includes('sum(') && s.includes('payment=')) {
      const between = parseBetween(s, params);
      let rows = state.sales.slice();
      if (between) {
        rows = rows.filter((r) => r.created_at >= between.from && r.created_at <= between.to);
      }
      const qty = rows.reduce((acc, r) => acc + r.qty, 0);
      const tunai = rows.filter((r) => r.payment === 'TUNAI').reduce((acc, r) => acc + r.total, 0);
      const hutang = rows.filter((r) => r.payment === 'HUTANG').reduce((acc, r) => acc + r.total, 0);
      return [{ qty, tunai, hutang } as unknown as T];
    }

    // COUNT(*) sales (untuk nextTrxNo)
    if (s.includes('count(*)') && s.includes('from sales')) {
      const between = parseBetween(s, params);
      let rows = state.sales.slice();
      if (between) {
        rows = rows.filter((r) => r.created_at >= between.from && r.created_at <= between.to);
      }
      return [{ count: rows.length } as unknown as T];
    }

    // SUM(liters) productions
    if (s.includes('from productions') && s.includes('sum(liters)')) {
      const between = parseBetween(s, params);
      let rows = state.productions.slice();
      if (between) {
        rows = rows.filter((r) => r.created_at >= between.from && r.created_at <= between.to);
      }
      const total = rows.reduce((acc, r) => acc + (r.liters ?? 0), 0);
      return [{ total } as unknown as T];
    }

    // SUM(qty) productions
    if (s.includes('from productions') && s.includes('sum(qty)')) {
      const between = parseBetween(s, params);
      let rows = state.productions.slice();
      if (between) {
        rows = rows.filter((r) => r.created_at >= between.from && r.created_at <= between.to);
      }
      const total = rows.reduce((acc, r) => acc + r.qty, 0);
      return [{ total } as unknown as T];
    }

    // tank_supplies queries
    if (s.includes('from tank_supplies') && s.includes('sum(liters)')) {
      const between = parseBetween(s, params);
      let rows = state.tankSupplies.slice();
      if (between) {
        rows = rows.filter((r) => r.created_at >= between.from && r.created_at <= between.to);
      }
      const total = rows.reduce((acc, r) => acc + r.liters, 0);
      return [{ total } as unknown as T];
    }
    if (s.includes('from tank_supplies') && s.includes('sum(cost)')) {
      const between = parseBetween(s, params);
      let rows = state.tankSupplies.slice();
      if (between) {
        rows = rows.filter((r) => r.created_at >= between.from && r.created_at <= between.to);
      }
      const total = rows.reduce((acc, r) => acc + r.cost, 0);
      return [{ total } as unknown as T];
    }
    if (s.includes('from tank_supplies')) {
      const idFilter = parseWhereId(s, params);
      if (idFilter !== null) {
        return state.tankSupplies.filter((r) => r.id === idFilter) as unknown as T[];
      }
      const between = parseBetween(s, params);
      let rows = state.tankSupplies.slice();
      if (between) {
        rows = rows.filter((r) => r.created_at >= between.from && r.created_at <= between.to);
      }
      const limit = parseLimit(s);
      rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
      if (limit !== null) rows = rows.slice(0, limit);
      return rows as unknown as T[];
    }

    if (s.includes('from productions')) {
      const idFilter = parseWhereId(s, params);
      if (idFilter !== null) {
        return state.productions.filter((r) => r.id === idFilter) as unknown as T[];
      }
      const between = parseBetween(s, params);
      let rows = state.productions.slice();
      if (between) {
        rows = rows.filter((r) => r.created_at >= between.from && r.created_at <= between.to);
      }
      const limit = parseLimit(s);
      rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
      if (limit !== null) rows = rows.slice(0, limit);
      return rows as unknown as T[];
    }

    if (s.includes('from sales')) {
      const idFilter = parseWhereId(s, params);
      if (idFilter !== null) {
        return state.sales.filter((r) => r.id === idFilter) as unknown as T[];
      }
      const between = parseBetween(s, params);
      let rows = state.sales.slice();
      if (between) {
        rows = rows.filter((r) => r.created_at >= between.from && r.created_at <= between.to);
      }
      const limit = parseLimit(s);
      rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
      if (limit !== null) rows = rows.slice(0, limit);
      return rows as unknown as T[];
    }

    return [];
  }

  function parseWhereId(sql: string, params: unknown[]): number | null {
    if (!sql.includes('where') || !sql.includes('id')) return null;
    if (/where\s+id\s*=\s*\?/i.test(sql)) {
      const idx = (sql.slice(0, sql.search(/where\s+id/i)).match(/\?/g)?.length) ?? 0;
      const val = params[idx];
      return typeof val === 'number' ? val : null;
    }
    return null;
  }

  function parseLimit(sql: string): number | null {
    const m = /limit\s+(\d+)/i.exec(sql);
    return m ? Number(m[1]) : null;
  }

  function parseBetween(sql: string, params: unknown[]): { from: string; to: string } | null {
    if (!sql.includes('between')) return null;
    const idx = sql.indexOf('between');
    const sub = sql.slice(idx);
    const before = sql.slice(0, idx).match(/\?/g)?.length ?? 0;
    const fromVal = params[before] as string | undefined;
    const toVal = params[before + 1] as string | undefined;
    if (typeof fromVal === 'string' && typeof toVal === 'string') {
      return { from: fromVal, to: toVal };
    }
    void sub;
    return null;
  }

  return {
    async run(sql, params = []) {
      return execRun(sql, params);
    },
    async select<T>(sql: string, params: unknown[] = []) {
      return execSelect<T>(sql, params);
    },
    async transaction<T>(work: () => Promise<T>) {
      // Memory adapter ga punya transactional semantics; minimal jamin
      // sekuensial supaya satu work selesai dulu sebelum yang lain.
      return work();
    },
    async exportDatabase() {
      return JSON.stringify(state);
    },
    async importDatabase(json) {
      try {
        const parsed = JSON.parse(json);
        Object.assign(state, parsed);
      } catch {
        // ignore
      }
    },
    async close() {
      // no-op
    },
  };
}
