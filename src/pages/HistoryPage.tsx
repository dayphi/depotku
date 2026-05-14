import { useCallback, useEffect, useMemo, useState } from 'react';
import { startOfDay, endOfDay } from 'date-fns';
import { SectionTitle } from '@/components/SectionTitle';
import { EmptyState } from '@/components/EmptyState';
import { ConfirmModal } from '@/components/ConfirmModal';
import { EditTransactionSheet } from '@/components/EditTransactionSheet';
import { useProductionsStore } from '@/stores/productionsStore';
import { useSalesStore } from '@/stores/salesStore';
import { useTankSuppliesStore } from '@/stores/tankSuppliesStore';
import { useDashboardStore } from '@/stores/dashboardStore';
import { showToast } from '@/components/Toast';
import { TrashIcon, EditIcon, SearchIcon } from '@/components/Icons';
import { formatRupiah, formatTime, formatDate, formatNumber } from '@/utils/format';
import type { HistoryItem } from '@/types/domain';

type Filter = 'ALL' | 'PRODUKSI' | 'PENJUALAN' | 'PASOKAN';

const FILTER_LABELS: Record<Filter, string> = {
  ALL: 'Semua',
  PRODUKSI: 'Produksi',
  PENJUALAN: 'Penjualan',
  PASOKAN: 'Pasokan',
};

export default function HistoryPage() {
  const productions = useProductionsStore();
  const sales = useSalesStore();
  const tankSupplies = useTankSuppliesStore();
  const refreshDashboard = useDashboardStore((s) => s.refresh);

  const [filter, setFilter] = useState<Filter>('ALL');
  const [date, setDate] = useState<string>('');
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<HistoryItem | null>(null);
  const [editTarget, setEditTarget] = useState<HistoryItem | null>(null);

  useEffect(() => {
    productions.refresh();
    sales.refresh();
    tankSupplies.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = useMemo<HistoryItem[]>(() => {
    const all: HistoryItem[] = [
      ...productions.list.map((p) => ({ type: 'PRODUKSI' as const, ...p })),
      ...sales.list.map((s) => ({ type: 'PENJUALAN' as const, ...s })),
      ...tankSupplies.list.map((t) => ({ type: 'PASOKAN' as const, ...t })),
    ];

    let filtered = all;
    if (filter !== 'ALL') filtered = filtered.filter((i) => i.type === filter);
    if (date) {
      const [y, m, d] = date.split('-').map(Number);
      const fromMs = startOfDay(new Date(y, (m ?? 1) - 1, d ?? 1)).getTime();
      const toMs = endOfDay(new Date(y, (m ?? 1) - 1, d ?? 1)).getTime();
      filtered = filtered.filter((i) => {
        const t = new Date(i.created_at).getTime();
        return t >= fromMs && t <= toMs;
      });
    }
    const q = search.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter((i) => searchableText(i).includes(q));
    }
    filtered.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return filtered;
  }, [productions.list, sales.list, tankSupplies.list, filter, date, search]);

  const confirmDelete = useCallback(async () => {
    const item = deleteTarget;
    if (!item) return;
    setDeleteTarget(null);
    try {
      if (item.type === 'PRODUKSI') {
        await productions.remove(item.id);
      } else if (item.type === 'PENJUALAN') {
        await sales.remove(item.id);
      } else {
        await tankSupplies.remove(item.id);
      }
      refreshDashboard();
      showToast('Dihapus', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deleteTarget]);

  function deleteLabel(item: HistoryItem): string {
    if (item.type === 'PRODUKSI') return 'produksi ini';
    if (item.type === 'PENJUALAN') return `penjualan ${item.trx_no}`;
    return 'pasokan air ini';
  }

  return (
    <div className="space-y-3">
      <SectionTitle title="Riwayat Transaksi" subtitle="Semua produksi, penjualan & pasokan" />

      <div className="card flex flex-col gap-3">
        <div className="relative">
          <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Cari nama pelanggan, supplier, no. polisi..."
            className="input !py-2 !text-sm !pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {(['ALL', 'PRODUKSI', 'PENJUALAN', 'PASOKAN'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`btn !py-2 !px-3 text-sm ${
                filter === f
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {FILTER_LABELS[f]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="filter-date" className="text-sm text-slate-600">
            Tanggal:
          </label>
          <input
            id="filter-date"
            type="date"
            className="input !py-2 !text-sm"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          {date && (
            <button
              type="button"
              onClick={() => setDate('')}
              className="btn-ghost !p-2 text-sm"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={search ? 'Tidak ditemukan' : 'Belum ada transaksi'}
          hint={search ? `Coba kata kunci lain.` : 'Catat produksi, penjualan, atau pasokan dulu yuk.'}
          emoji={search ? '🔍' : '💧'}
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <HistoryRow
              key={`${item.type}-${item.id}`}
              item={item}
              onEdit={() => setEditTarget(item)}
              onDelete={() => setDeleteTarget(item)}
            />
          ))}
        </ul>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        title="Hapus Transaksi"
        message={deleteTarget ? `Hapus ${deleteLabel(deleteTarget)}? Aksi ini tidak bisa dibatalkan.` : ''}
        confirmLabel="Hapus"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
      <EditTransactionSheet item={editTarget} onClose={() => setEditTarget(null)} />
    </div>
  );
}

function searchableText(item: HistoryItem): string {
  const parts: string[] = [item.notes ?? ''];
  if (item.type === 'PENJUALAN') {
    parts.push(item.customer_name ?? '', item.trx_no, item.payment);
  }
  if (item.type === 'PASOKAN') {
    parts.push(item.supplier ?? '', item.vehicle_no ?? '');
  }
  return parts.join(' ').toLowerCase();
}

function HistoryRow({
  item,
  onEdit,
  onDelete,
}: {
  item: HistoryItem;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const isProd = item.type === 'PRODUKSI';
  const isSale = item.type === 'PENJUALAN';
  const isTank = item.type === 'PASOKAN';

  const tone = isProd
    ? 'bg-emerald-50 border-emerald-200'
    : isSale
      ? 'bg-amber-50 border-amber-200'
      : 'bg-sky-50 border-sky-200';
  const badgeColor = isProd
    ? 'bg-emerald-600'
    : isSale
      ? 'bg-amber-600'
      : 'bg-sky-600';
  const badgeLabel = isProd ? 'Masuk' : isSale ? 'Keluar' : 'Air';

  return (
    <li className={`card border ${tone} p-3 flex items-start gap-3`}>
      <div
        className={`text-white text-[10px] font-semibold uppercase rounded-md px-2 py-1 mt-0.5 ${badgeColor}`}
      >
        {badgeLabel}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <div className="font-semibold text-slate-800 truncate">
            {isProd && `+${item.qty} galon`}
            {isSale && `−${item.qty} galon`}
            {isTank && `+${formatNumber(item.liters)} liter`}
            {isSale && (
              <span className="text-slate-500 font-normal text-sm ml-2">
                {formatRupiah(item.total)}
              </span>
            )}
            {isTank && item.cost > 0 && (
              <span className="text-slate-500 font-normal text-sm ml-2">
                {formatRupiah(item.cost)}
              </span>
            )}
          </div>
          <div className="text-xs text-slate-500 shrink-0">
            {formatDate(item.created_at)} · {formatTime(item.created_at)}
          </div>
        </div>
        <div className="text-xs text-slate-500 mt-0.5">
          {isProd && (item.notes ?? 'Tanpa catatan')}
          {isSale && (
            <span>
              {item.trx_no}
              {item.customer_name ? ` · ${item.customer_name}` : ''} · {item.payment}
            </span>
          )}
          {isTank && (
            <span>
              {item.supplier ? `${item.supplier}` : 'Tanpa supplier'}
              {item.vehicle_no ? ` · ${item.vehicle_no}` : ''}
              {item.notes ? ` · ${item.notes}` : ''}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={onEdit}
          className="btn-ghost !p-2 text-slate-400 hover:text-brand-600"
          aria-label="Edit"
        >
          <EditIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="btn-ghost !p-2 text-slate-400 hover:text-red-500"
          aria-label="Hapus"
        >
          <TrashIcon className="w-4 h-4" />
        </button>
      </div>
    </li>
  );
}
