import { useEffect, useState } from 'react';
import { SectionTitle } from '@/components/SectionTitle';
import { useProductionsStore } from '@/stores/productionsStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useDashboardStore } from '@/stores/dashboardStore';
import { showToast } from '@/components/Toast';
import { CheckIcon } from '@/components/Icons';
import { formatNumber } from '@/utils/format';

const QUICK_PICKS = [10, 20, 50, 100];

export default function ProductionPage() {
  const create = useProductionsStore((s) => s.create);
  const settings = useSettingsStore((s) => s.settings);
  const refreshDashboard = useDashboardStore((s) => s.refresh);

  const [qty, setQty] = useState('');
  const [liters, setLiters] = useState('');
  const [litersAuto, setLitersAuto] = useState(true);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const lpg = settings?.liters_per_gallon ?? 19;

  // Auto-fill liter ketika qty berubah (sampai user manual edit liter)
  useEffect(() => {
    if (!litersAuto) return;
    const q = Number(qty);
    if (Number.isFinite(q) && q > 0) {
      setLiters(String(q * lpg));
    } else {
      setLiters('');
    }
  }, [qty, lpg, litersAuto]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    const qtyNum = Number(qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      showToast('Isi jumlah galon dengan angka > 0', 'error');
      return;
    }
    setSaving(true);
    try {
      await create({
        qty: qtyNum,
        liters: liters ? Number(liters) : null,
        notes: notes.trim() || null,
      });
      showToast('Produksi tersimpan ✅', 'success');
      setQty('');
      setLiters('');
      setLitersAuto(true);
      setNotes('');
      refreshDashboard();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <SectionTitle title="Catat Produksi" subtitle="Galon yang berhasil diisi air dari tanki" />
      <form onSubmit={onSave} className="card space-y-4">
        <div>
          <label className="label" htmlFor="qty">
            Jumlah Galon
          </label>
          <input
            id="qty"
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="Mis. 50"
            className="input text-lg"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            autoFocus
          />
          <div className="flex gap-2 mt-2">
            {QUICK_PICKS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setQty(String(n))}
                className="btn !py-1.5 !px-3 text-xs bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                +{n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="label !mb-0" htmlFor="liters">
              Total Liter Air Dipakai
            </label>
            <button
              type="button"
              onClick={() => setLitersAuto(!litersAuto)}
              className={`text-xs px-2 py-0.5 rounded-md font-medium transition ${
                litersAuto ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {litersAuto ? `Auto (${lpg}L/galon)` : 'Manual'}
            </button>
          </div>
          <input
            id="liters"
            type="number"
            inputMode="numeric"
            min={0}
            placeholder={`Mis. ${50 * lpg}`}
            className="input"
            value={liters}
            onChange={(e) => {
              setLiters(e.target.value);
              setLitersAuto(false);
            }}
            disabled={litersAuto && !qty}
          />
          {qty && (
            <p className="text-xs text-slate-500 mt-1">
              Estimasi {formatNumber(Number(qty) * lpg)} liter (atur konversi di Pengaturan)
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="notes">
            Catatan (opsional)
          </label>
          <textarea
            id="notes"
            className="input min-h-[60px]"
            placeholder="Mis: produksi sore"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={saving}>
          {saving ? (
            'Menyimpan...'
          ) : (
            <>
              <CheckIcon className="w-5 h-5" /> Simpan Produksi
            </>
          )}
        </button>
      </form>

      <p className="text-xs text-slate-500 text-center mt-4">
        Tip: jumlah produksi menambah Stok Galon Penuh & mengurangi Stok Air Tanki.
      </p>
    </div>
  );
}
