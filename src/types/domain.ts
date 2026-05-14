// Tipe-tipe domain inti DepotKu.
// Dijaga simple supaya gampang di-share antara DB layer, store, dan UI.

export type TransactionType = 'PRODUKSI' | 'PENJUALAN' | 'PASOKAN';
export type PaymentMethod = 'TUNAI' | 'HUTANG';

/** Baris di tabel `productions` (galon masuk hasil isi tanki). */
export interface Production {
  id: number;
  /** Jumlah galon yang diisi (hasil produksi). */
  qty: number;
  /** Total liter (opsional, untuk depot yang track liter). */
  liters: number | null;
  notes: string | null;
  /** ISO datetime, mis. 2026-05-14T08:30:00.000Z */
  created_at: string;
}

/** Baris di tabel `sales` (galon keluar / penjualan). */
export interface Sale {
  id: number;
  /** Nomor transaksi human-friendly, mis. TRX-260514-001 */
  trx_no: string;
  qty: number;
  price_per_unit: number;
  total: number;
  payment: PaymentMethod;
  customer_name: string | null;
  notes: string | null;
  created_at: string;
}

/** Pengaturan depot (single row, id=1). */
export interface AppSettings {
  id: number;
  depot_name: string;
  depot_phone: string;
  default_price: number;
  /** Saldo stok awal (manual override jika diperlukan, default 0). */
  opening_stock: number;
  /** MAC address printer Bluetooth terakhir yang dipakai. */
  printer_address: string | null;
  /** Nama printer terakhir (untuk display). */
  printer_name: string | null;
  /** Lebar kertas struk: 58 atau 80. */
  paper_width: 58 | 80;
  /** Cetak struk otomatis setelah simpan penjualan? */
  auto_print: 0 | 1;
  /** Konversi galon → liter untuk auto-fill produksi & estimasi stok air. */
  liters_per_gallon: number;
  /** Kapasitas tanki air dalam liter. 0 = tidak track. */
  tank_capacity_liters: number;
}

/** Baris di tabel `tank_supplies` (air masuk dari mobil tanki). */
export interface TankSupply {
  id: number;
  /** Jumlah liter air yang diisikan ke tanki depot. */
  liters: number;
  /** Biaya pembelian air (opsional). */
  cost: number;
  /** Nama supplier / sopir (opsional). */
  supplier: string | null;
  /** Nomor polisi kendaraan tanki (opsional). */
  vehicle_no: string | null;
  notes: string | null;
  created_at: string;
}

/** Item gabungan untuk halaman Riwayat. */
export type HistoryItem =
  | ({ type: 'PRODUKSI' } & Production)
  | ({ type: 'PENJUALAN' } & Sale)
  | ({ type: 'PASOKAN' } & TankSupply);

/** Ringkasan untuk dashboard / laporan. */
export interface SummaryStats {
  totalProduksi: number;
  totalPenjualan: number;
  selisih: number;
  pendapatanTunai: number;
  pendapatanHutang: number;
}
