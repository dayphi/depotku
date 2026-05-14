import { useEffect, useMemo, useState } from 'react';
import type { HistoryItem, PaymentMethod } from '@/types/domain';
import { useProductionsStore } from '@/stores/productionsStore';
import { useSalesStore } from '@/stores/salesStore';
import { useTankSuppliesStore } from '@/stores/tankSuppliesStore';
import { useDashboardStore } from '@/stores/dashboardStore';
import { showToast } from '@/components/Toast';
import { CheckIcon, CloseIcon } from '@/components/Icons';
import { formatRupiah } from '@/utils/format';

interface EditTransactionSheetProps {
  item: HistoryItem | null;
  onClose: () => void;
}

export function EditTransactionSheet({ item, onClose }: EditTransactionSheetProps) {
  useEffect(() => {
    if (!item) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div
        className="absolute inset-0 bg-black/50 animate-[fadeInBg_0.2s_ease-out]"
        onClick={onClose}
      />
      <div className="relative bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 pb-8 max-h-[90vh] overflow-y-auto animate-[slideUp_0.25s_ease-out]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Edit Transaksi</h3>
            <p className="text-sm text-slate-500">{titleFor(item)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost !p-2 text-slate-400"
            aria-label="Tutup"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {item.type === 'PRODUKSI' && <ProductionForm item={item} onDone={onClose} />}
        {item.type === 'PENJUALAN' && <SaleForm item={item} onDone={onClose} />}
        {item.type === 'PASOKAN' && <TankSupplyForm item={item} onDone={onClose} />}
      </div>
    </div>
  );
}

function titleFor(item: HistoryItem): string {
  if (item.type === 'PRODUKSI') return 'Produksi galon';
  if (item.type === 'PENJUALAN') return item.trx_no;
  return 'Pasokan air tanki';
}

function ProductionForm({
  item,
  onDone,
}: {
  item: Extract<HistoryItem, { type: 'PRODUKSI' }>;
  onDone: () => void;
}) {
  const update = useProductionsStore((s) => s.update);
  const refreshDashboard = useDashboardStore((s) => s.refresh);

  const [qty, setQty] = useState(String(item.qty));
  const [liters, setLiters] = useState(item.liters !== null ? String(item.liters) : '');
  const [notes, setNotes] = useState(item.notes ?? '');
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const qtyNum = Number(qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      showToast('Jumlah galon harus > 0', 'error');
      return;
    }
    setSaving(true);
    try {
      await update(item.id, {
        qty: qtyNum,
        liters: liters ? Number(liters) : null,
        notes: notes.trim() || null,
      });
      showToast('Produksi diperbarui ✅', 'success');
      refreshDashboard();
      onDone();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="label" htmlFor="ed-qty">Jumlah Galon</label>
        <input
          id="ed-qty"
          type="number"
          inputMode="numeric"
          min={1}
          className="input text-lg"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          autoFocus
        />
      </div>
      <div>
        <label className="label" htmlFor="ed-liters">Total Liter (opsional)</label>
        <input
          id="ed-liters"
          type="number"
          inputMode="numeric"
          min={0}
          className="input"
          value={liters}
          onChange={(e) => setLiters(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="ed-notes">Catatan</label>
        <textarea
          id="ed-notes"
          className="input min-h-[60px]"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <button type="submit" className="btn-primary w-full" disabled={saving}>
        {saving ? 'Menyimpan...' : (<><CheckIcon className="w-5 h-5" /> Simpan Perubahan</>)}
      </button>
    </form>
  );
}

function SaleForm({
  item,
  onDone,
}: {
  item: Extract<HistoryItem, { type: 'PENJUALAN' }>;
  onDone: () => void;
}) {
  const update = useSalesStore((s) => s.update);
  const refreshDashboard = useDashboardStore((s) => s.refresh);

  const [qty, setQty] = useState(String(item.qty));
  const [price, setPrice] = useState(String(item.price_per_unit));
  const [customer, setCustomer] = useState(item.customer_name ?? '');
  const [payment, setPayment] = useState<PaymentMethod>(item.payment);
  const [notes, setNotes] = useState(item.notes ?? '');
  const [saving, setSaving] = useState(false);

  const total = useMemo(() => (Number(qty) || 0) * (Number(price) || 0), [qty, price]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const qtyNum = Number(qty);
    const priceNum = Number(price);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      showToast('Jumlah galon harus > 0', 'error');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      showToast('Harga tidak valid', 'error');
      return;
    }
    setSaving(true);
    try {
      await update(item.id, {
        qty: qtyNum,
        pricePerUnit: priceNum,
        payment,
        customerName: customer.trim() || null,
        notes: notes.trim() || null,
      });
      showToast('Penjualan diperbarui ✅', 'success');
      refreshDashboard();
      onDone();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="ed-sale-qty">Jumlah Galon</label>
          <input
            id="ed-sale-qty"
            type="number"
            inputMode="numeric"
            min={1}
            className="input text-lg"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            autoFocus
          />
        </div>
        <div>
          <label className="label" htmlFor="ed-sale-price">Harga / Galon</label>
          <input
            id="ed-sale-price"
            type="number"
            inputMode="numeric"
            min={0}
            className="input text-lg"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
      </div>

      <div className="rounded-xl bg-brand-50 border border-brand-200 px-4 py-3 flex items-center justify-between">
        <span className="text-sm font-medium text-brand-700">Total</span>
        <span className="text-2xl font-bold text-brand-700">{formatRupiah(total)}</span>
      </div>

      <div>
        <label className="label" htmlFor="ed-sale-customer">Nama Pelanggan</label>
        <input
          id="ed-sale-customer"
          type="text"
          className="input"
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
        />
      </div>

      <div>
        <span className="label">Pembayaran</span>
        <div className="grid grid-cols-2 gap-2">
          {(['TUNAI', 'HUTANG'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPayment(p)}
              className={`btn !py-2 border ${
                payment === p
                  ? p === 'TUNAI'
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-amber-500 text-white border-amber-500'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              {p === 'TUNAI' ? 'Tunai' : 'Hutang'}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="ed-sale-notes">Catatan</label>
        <textarea
          id="ed-sale-notes"
          className="input min-h-[60px]"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <button type="submit" className="btn-primary w-full" disabled={saving}>
        {saving ? 'Menyimpan...' : (<><CheckIcon className="w-5 h-5" /> Simpan Perubahan</>)}
      </button>
    </form>
  );
}

function TankSupplyForm({
  item,
  onDone,
}: {
  item: Extract<HistoryItem, { type: 'PASOKAN' }>;
  onDone: () => void;
}) {
  const update = useTankSuppliesStore((s) => s.update);
  const refreshDashboard = useDashboardStore((s) => s.refresh);

  const [liters, setLiters] = useState(String(item.liters));
  const [cost, setCost] = useState(String(item.cost));
  const [supplier, setSupplier] = useState(item.supplier ?? '');
  const [vehicleNo, setVehicleNo] = useState(item.vehicle_no ?? '');
  const [notes, setNotes] = useState(item.notes ?? '');
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const litersNum = Number(liters);
    if (!Number.isFinite(litersNum) || litersNum <= 0) {
      showToast('Jumlah liter harus > 0', 'error');
      return;
    }
    setSaving(true);
    try {
      await update(item.id, {
        liters: litersNum,
        cost: Number(cost) || 0,
        supplier: supplier.trim() || null,
        vehicleNo: vehicleNo.trim() || null,
        notes: notes.trim() || null,
      });
      showToast('Pasokan diperbarui ✅', 'success');
      refreshDashboard();
      onDone();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="ed-ts-liters">Jumlah Liter</label>
          <input
            id="ed-ts-liters"
            type="number"
            inputMode="numeric"
            min={1}
            className="input text-lg"
            value={liters}
            onChange={(e) => setLiters(e.target.value)}
            autoFocus
          />
        </div>
        <div>
          <label className="label" htmlFor="ed-ts-cost">Biaya (Rp)</label>
          <input
            id="ed-ts-cost"
            type="number"
            inputMode="numeric"
            min={0}
            className="input text-lg"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="ed-ts-supplier">Supplier</label>
          <input
            id="ed-ts-supplier"
            type="text"
            className="input"
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="ed-ts-vehicle">No. Polisi</label>
          <input
            id="ed-ts-vehicle"
            type="text"
            className="input"
            value={vehicleNo}
            onChange={(e) => setVehicleNo(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="ed-ts-notes">Catatan</label>
        <textarea
          id="ed-ts-notes"
          className="input min-h-[60px]"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <button type="submit" className="btn-primary w-full" disabled={saving}>
        {saving ? 'Menyimpan...' : (<><CheckIcon className="w-5 h-5" /> Simpan Perubahan</>)}
      </button>
    </form>
  );
}
