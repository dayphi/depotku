/**
 * Template struk thermal DepotKu.
 *
 * Input: data sale + meta depot.
 * Output: Uint8Array (perintah ESC/POS) siap kirim ke printer.
 *
 * Lebar kolom otomatis menyesuaikan paperWidth (58/80).
 */

import { format } from 'date-fns';
import type { Sale, AppSettings } from '@/types/domain';
import { EscPosBuilder } from './escpos';
import { formatRupiah } from '@/utils/format';

export interface ReceiptInput {
  sale: Sale;
  settings: AppSettings;
}

export function buildSaleReceipt({ sale, settings }: ReceiptInput): Uint8Array {
  const cols = EscPosBuilder.columnsFor(settings.paper_width);
  const builder = new EscPosBuilder();

  builder
    .init()
    .codepage()
    // Header
    .align('center')
    .bold(true)
    .doubleSize(true)
    .line(safe(settings.depot_name || 'DepotKu', Math.floor(cols / 2)))
    .doubleSize(false)
    .bold(false);

  if (settings.depot_phone) {
    builder.line(`Telp ${safe(settings.depot_phone, cols - 5)}`);
  }

  builder
    .separator('=', cols)
    // Meta transaksi
    .align('left')
    .twoColumn('No', sale.trx_no, cols)
    .twoColumn('Tanggal', format(new Date(sale.created_at), 'dd/MM/yy HH:mm'), cols);

  if (sale.customer_name) {
    // Wrap nama panjang ke baris baru kalau perlu
    const labelLen = 'Pelanggan'.length + 1;
    const remaining = cols - labelLen;
    if (sale.customer_name.length <= remaining) {
      builder.twoColumn('Pelanggan', sale.customer_name, cols);
    } else {
      builder.line('Pelanggan:').line(`  ${truncate(sale.customer_name, cols - 2)}`);
    }
  }

  builder
    .separator('-', cols)
    // Item line
    .line(`Galon Air Isi Ulang`)
    .twoColumn(
      `${sale.qty} x ${formatRupiah(sale.price_per_unit)}`,
      formatRupiah(sale.total),
      cols,
    )
    .separator('-', cols)
    // Total - tebal dan double-size untuk emphasis
    .bold(true)
    .twoColumn('TOTAL', formatRupiah(sale.total), cols)
    .bold(false)
    .twoColumn(
      'Pembayaran',
      sale.payment === 'TUNAI' ? 'TUNAI' : 'HUTANG',
      cols,
    );

  if (sale.notes) {
    builder.line('').line(`Catatan:`).line(`  ${truncate(sale.notes, cols - 2)}`);
  }

  // Footer
  builder
    .newline()
    .align('center')
    .bold(true)
    .line('Terima Kasih')
    .bold(false)
    .line('Selamat Berjualan')
    .newline()
    .line('-- DepotKu --')
    .feedAndCut(4);

  return builder.build();
}

function safe(s: string, max: number) {
  return truncate(s, Math.max(8, max));
}

function truncate(s: string, max: number) {
  if (!s) return '';
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/**
 * Render struk sebagai plain text (mirror dari buildSaleReceipt, tapi tanpa
 * ESC/POS bytes). Dipakai untuk preview di browser tanpa printer fisik.
 *
 * Output line-padded sesuai paperWidth (32 kolom untuk 58mm, 48 untuk 80mm).
 */
export function renderReceiptText({ sale, settings }: ReceiptInput): string {
  const cols = EscPosBuilder.columnsFor(settings.paper_width);
  const lines: string[] = [];

  const center = (s: string) => {
    const t = truncate(s, cols);
    const pad = Math.max(0, Math.floor((cols - t.length) / 2));
    return ' '.repeat(pad) + t;
  };

  const twoCol = (left: string, right: string) => {
    if (left.length + right.length >= cols) {
      lines.push(left);
      lines.push(right.padStart(cols));
      return;
    }
    const space = cols - left.length - right.length;
    lines.push(`${left}${' '.repeat(space)}${right}`);
  };

  // Header
  lines.push(center(safe(settings.depot_name || 'DepotKu', Math.floor(cols / 2))));
  if (settings.depot_phone) {
    lines.push(center(`Telp ${safe(settings.depot_phone, cols - 5)}`));
  }
  lines.push('='.repeat(cols));

  // Meta
  twoCol('No', sale.trx_no);
  twoCol('Tanggal', format(new Date(sale.created_at), 'dd/MM/yy HH:mm'));
  if (sale.customer_name) {
    const labelLen = 'Pelanggan'.length + 1;
    if (sale.customer_name.length <= cols - labelLen) {
      twoCol('Pelanggan', sale.customer_name);
    } else {
      lines.push('Pelanggan:');
      lines.push(`  ${truncate(sale.customer_name, cols - 2)}`);
    }
  }
  lines.push('-'.repeat(cols));

  // Item
  lines.push('Galon Air Isi Ulang');
  twoCol(`${sale.qty} x ${formatRupiah(sale.price_per_unit)}`, formatRupiah(sale.total));
  lines.push('-'.repeat(cols));

  // Total
  twoCol('TOTAL', formatRupiah(sale.total));
  twoCol('Pembayaran', sale.payment === 'TUNAI' ? 'TUNAI' : 'HUTANG');

  if (sale.notes) {
    lines.push('');
    lines.push('Catatan:');
    lines.push(`  ${truncate(sale.notes, cols - 2)}`);
  }

  // Footer
  lines.push('');
  lines.push(center('Terima Kasih'));
  lines.push(center('Selamat Berjualan'));
  lines.push('');
  lines.push(center('-- DepotKu --'));

  return lines.join('\n');
}
