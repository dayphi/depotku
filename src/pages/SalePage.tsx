import { useEffect, useMemo, useState } from 'react';
import { SectionTitle } from '@/components/SectionTitle';
import { showToast } from '@/components/Toast';
import { useSalesStore } from '@/stores/salesStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useDashboardStore } from '@/stores/dashboardStore';
import { usePrinterStore } from '@/stores/printerStore';
import { formatRupiah } from '@/utils/format';
import { CheckIcon, PrinterIcon } from '@/components/Icons';
import { ReceiptPreview } from '@/components/ReceiptPreview';
import type { PaymentMethod, Sale } from '@/types/domain';
import { printerService } from '@/services/printer/printerService';
import { buildSaleReceipt } from '@/services/printer/receipt';

export default function SalePage() {
  const settings = useSettingsStore((s) => s.settings);
  const create = useSalesStore((s) => s.create);
  const refreshDashboard = useDashboardStore((s) => s.refresh);
  const printerConnected = usePrinterStore((s) => s.connectedAddress);

  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('');
  const [customer, setCustomer] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('TUNAI');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Default harga ambil dari settings ketika belum diisi user
  useEffect(() => {
    if (settings && !price) {
      setPrice(String(settings.default_price));
    }
  }, [settings, price]);

  const total = useMemo(() => {
    const q = Number(qty) || 0;
    const p = Number(price) || 0;
    return q * p;
  }, [qty, price]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;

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
      const sale = await create({
        qty: qtyNum,
        pricePerUnit: priceNum,
        payment,
        customerName: customer.trim() || null,
        notes: notes.trim() || null,
      });
      setLastSale(sale);
      showToast(`Penjualan ${sale.trx_no} tersimpan ✅`, 'success');
      refreshDashboard();
      // Reset (simpan harga utk transaksi berikutnya)
      setQty('1');
      setCustomer('');
      setNotes('');
      setPayment('TUNAI');

      // Auto-print kalau diaktifkan dan printer sudah terkonek.
      // Print error TIDAK boleh meng-cancel save flow — data sudah masuk DB.
      if (settings.auto_print && settings.printer_address) {
        tryPrint(sale).catch(() => {
          // sudah ditangani via toast di tryPrint, jangan re-throw.
        });
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function tryPrint(sale: Sale | null) {
    if (!sale || !settings) return;
    if (!settings.printer_address) {
      showToast('Atur printer di menu Pengaturan dulu', 'error');
      return;
    }
    if (!printerService.isNative()) {
      showToast('Print hanya berjalan di Android (build APK)', 'info');
      return;
    }
    setPrinting(true);
    try {
      const bytes = buildSaleReceipt({ sale, settings });
      await printerService.connectAndPrint(settings.printer_address, bytes);
      showToast('Struk dikirim ke printer 🖨️', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setPrinting(false);
    }
  }

  return (
    <div className="space-y-4">
      <SectionTitle
        title="Catat Penjualan"
        subtitle="Galon keluar untuk pelanggan"
        action={
          printerConnected ? (
            <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
              <PrinterIcon className="w-4 h-4" /> Printer siap
            </span>
          ) : (
            <span className="text-xs text-slate-500">Printer belum terhubung</span>
          )
        }
      />

      <form onSubmit={onSave} className="card space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="qty">
              Jumlah Galon
            </label>
            <input
              id="qty"
              type="number"
              inputMode="numeric"
              min={1}
              className="input text-lg"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="label !mb-0" htmlFor="price">
                Harga / Galon
              </label>
              {settings && Number(price) !== settings.default_price && (
                <button
                  type="button"
                  onClick={() => setPrice(String(settings.default_price))}
                  className="text-xs px-2 py-0.5 rounded-md font-medium bg-slate-100 text-slate-500 hover:bg-slate-200"
                >
                  Reset
                </button>
              )}
            </div>
            <input
              id="price"
              type="number"
              inputMode="numeric"
              min={0}
              className="input text-lg"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
        </div>

        <div className="flex gap-2">
          {[1, 2, 5, 10].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setQty(String(n))}
              className={`btn flex-1 !py-2 text-sm ${
                Number(qty) === n
                  ? 'bg-brand-500 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {n} galon
            </button>
          ))}
        </div>

        <div className="rounded-xl bg-brand-50 border border-brand-200 px-4 py-3 flex items-center justify-between">
          <span className="text-sm font-medium text-brand-700">Total</span>
          <span className="text-2xl font-bold text-brand-700">{formatRupiah(total)}</span>
        </div>

        <div>
          <label className="label" htmlFor="customer">
            Nama Pelanggan (opsional)
          </label>
          <input
            id="customer"
            type="text"
            className="input"
            placeholder="Mis. Ibu Susi"
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
          />
        </div>

        <div>
          <span className="label">Pembayaran</span>
          <div className="grid grid-cols-2 gap-3">
            <PaymentToggle
              active={payment === 'TUNAI'}
              label="Tunai"
              onClick={() => setPayment('TUNAI')}
            />
            <PaymentToggle
              active={payment === 'HUTANG'}
              label="Hutang"
              onClick={() => setPayment('HUTANG')}
              tone="warning"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="notes">
            Catatan (opsional)
          </label>
          <textarea
            id="notes"
            className="input min-h-[60px]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <button type="submit" className="btn-primary w-full text-base" disabled={saving}>
          {saving ? (
            'Menyimpan...'
          ) : (
            <>
              <CheckIcon className="w-5 h-5" /> Simpan & {settings?.auto_print ? 'Cetak' : 'Selesai'}
            </>
          )}
        </button>
      </form>

      {lastSale && (
        <div className="card space-y-3">
          <div>
            <div className="text-sm text-slate-500">Transaksi Terakhir</div>
            <div className="font-semibold">{lastSale.trx_no}</div>
            <div className="text-sm">{formatRupiah(lastSale.total)} · {lastSale.payment}</div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-ghost flex-1 border border-slate-200"
              onClick={() => setPreviewOpen(true)}
            >
              Preview
            </button>
            <button
              type="button"
              className="btn-secondary flex-1"
              onClick={() => tryPrint(lastSale)}
              disabled={printing}
            >
              <PrinterIcon className="w-5 h-5" />
              {printing ? 'Cetak...' : 'Cetak Struk'}
            </button>
          </div>
        </div>
      )}

      <ReceiptPreview
        open={previewOpen}
        sale={lastSale}
        settings={settings}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}

function PaymentToggle({
  active,
  label,
  onClick,
  tone = 'brand',
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  tone?: 'brand' | 'warning';
}) {
  const palette = {
    brand: active ? 'bg-brand-600 text-white border-brand-600' : 'border-brand-200 text-brand-700',
    warning: active ? 'bg-amber-500 text-white border-amber-500' : 'border-amber-200 text-amber-700',
  } as const;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`btn !py-3 border ${palette[tone]}${active ? '' : ' bg-white'}`}
    >
      {label}
    </button>
  );
}
