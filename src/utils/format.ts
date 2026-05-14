/**
 * Helper formatting (rupiah, tanggal, qty).
 */

import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

export function formatRupiah(value: number): string {
  if (!Number.isFinite(value)) return 'Rp0';
  // toLocaleString di Android WebView aman, tapi kita pastikan format `Rp` di depan.
  return `Rp${Math.round(value).toLocaleString('id-ID')}`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.round(value).toLocaleString('id-ID');
}

export function formatDateTime(isoOrDate: string | Date): string {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  return format(d, 'dd MMM yyyy HH:mm', { locale: localeId });
}

export function formatDate(isoOrDate: string | Date): string {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  return format(d, 'dd MMM yyyy', { locale: localeId });
}

export function formatTime(isoOrDate: string | Date): string {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  return format(d, 'HH:mm');
}
