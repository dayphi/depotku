import { useState } from 'react';
import { SectionTitle } from '@/components/SectionTitle';
import { useTankSuppliesStore } from '@/stores/tankSuppliesStore';
import { useDashboardStore } from '@/stores/dashboardStore';
import { showToast } from '@/components/Toast';
import { CheckIcon } from '@/components/Icons';

export default function TankSupplyPage() {
  const create = useTankSuppliesStore((s) => s.create);
  const refreshDashboard = useDashboardStore((s) => s.refresh);

  const [liters, setLiters] = useState('');
  const [cost, setCost] = useState('');
  const [supplier, setSupplier] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    const litersNum = Number(liters);
    if (!Number.isFinite(litersNum) || litersNum <= 0) {
      showToast('Isi jumlah liter dengan angka > 0', 'error');
      return;
    }
    setSaving(true);
    try {
      await create({
        liters: litersNum,
        cost: Number(cost) || 0,
        supplier: supplier.trim() || null,
        vehicleNo: vehicleNo.trim() || null,
        notes: notes.trim() || null,
      });
      showToast('Pasokan air tersimpan ✅', 'success');
      setLiters('');
      setCost('');
      setSupplier('');
      setVehicleNo('');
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
      <SectionTitle title="Catat Pasokan Air" subtitle="Air masuk dari mobil tanki ke depot" />
      <form onSubmit={onSave} className="card space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="liters">
              Jumlah Liter
            </label>
            <input
              id="liters"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="Mis. 5000"
              className="input text-lg"
              value={liters}
              onChange={(e) => setLiters(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className="label" htmlFor="cost">
              Biaya (Rp)
            </label>
            <input
              id="cost"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="Mis. 150000"
              className="input text-lg"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="supplier">
              Supplier / Sopir
            </label>
            <input
              id="supplier"
              type="text"
              className="input"
              placeholder="Mis. Pak Budi"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="vehicle">
              No. Polisi
            </label>
            <input
              id="vehicle"
              type="text"
              className="input"
              placeholder="Mis. B 1234 CD"
              value={vehicleNo}
              onChange={(e) => setVehicleNo(e.target.value)}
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
            placeholder="Misal: isi tanki pagi jam 8"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={saving}>
          {saving ? (
            'Menyimpan...'
          ) : (
            <>
              <CheckIcon className="w-5 h-5" /> Simpan Pasokan
            </>
          )}
        </button>
      </form>

      <p className="text-xs text-slate-500 text-center mt-4">
        Tip: pasokan air yang tercatat membantu Anda melacak berapa liter air masuk ke depot.
      </p>
    </div>
  );
}
