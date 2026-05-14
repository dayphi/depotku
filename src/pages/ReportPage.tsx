import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { SectionTitle } from '@/components/SectionTitle';
import { ExportIcon } from '@/components/Icons';
import { StatCard } from '@/components/StatCard';
import { dayRange, monthRange } from '@/utils/dates';
import { productionRepo } from '@/db/productionRepo';
import { saleRepo } from '@/db/saleRepo';
import { tankSupplyRepo } from '@/db/tankSupplyRepo';
import { formatNumber, formatRupiah } from '@/utils/format';

type Mode = 'HARIAN' | 'BULANAN';

interface ReportData {
  produksi: number;
  penjualan: number;
  pendapatanTunai: number;
  pendapatanHutang: number;
  pasokanLiter: number;
  biayaAir: number;
}

const ZERO: ReportData = { produksi: 0, penjualan: 0, pendapatanTunai: 0, pendapatanHutang: 0, pasokanLiter: 0, biayaAir: 0 };

export default function ReportPage() {
  const [mode, setMode] = useState<Mode>('HARIAN');
  const [day, setDay] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [month, setMonth] = useState<string>(format(new Date(), 'yyyy-MM'));
  const [data, setData] = useState<ReportData>(ZERO);
  const [loading, setLoading] = useState(false);

  const range = useMemo<[Date, Date]>(() => {
    if (mode === 'HARIAN') {
      const [y, m, d] = day.split('-').map(Number);
      return dayRange(new Date(y, (m ?? 1) - 1, d ?? 1));
    }
    const [y, m] = month.split('-').map(Number);
    return monthRange(new Date(y, (m ?? 1) - 1, 1));
  }, [mode, day, month]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      productionRepo.sumQtyBetween(range[0], range[1]),
      saleRepo.stats(range[0], range[1]),
      tankSupplyRepo.sumLitersBetween(range[0], range[1]),
      tankSupplyRepo.sumCostBetween(range[0], range[1]),
    ])
      .then(([produksi, salesStat, pasokanLiter, biayaAir]) => {
        if (cancelled) return;
        setData({
          produksi,
          penjualan: salesStat.qty,
          pendapatanTunai: salesStat.tunai,
          pendapatanHutang: salesStat.hutang,
          pasokanLiter,
          biayaAir,
        });
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [range]);

  const handleExport = async () => {
    try {
      setLoading(true);
      const fileName = `Laporan_DepotKu_${mode}_${mode === 'HARIAN' ? day : month}.csv`;

      const header = ['Kategori', 'Nilai', 'Keterangan'];
      const rows = [
        ['Total Produksi', data.produksi, 'galon'],
        ['Total Penjualan', data.penjualan, 'galon'],
        ['Selisih', data.produksi - data.penjualan, 'produksi - penjualan'],
        ['Pendapatan Tunai', data.pendapatanTunai, 'Rupiah'],
        ['Pendapatan Hutang', data.pendapatanHutang, 'Rupiah'],
        ['Total Pendapatan', data.pendapatanTunai + data.pendapatanHutang, 'Rupiah'],
      ];

      if (data.pasokanLiter > 0) {
        rows.push(['Pasokan Air', data.pasokanLiter, 'liter']);
        rows.push(['Biaya Air', data.biayaAir, 'Rupiah']);
        rows.push(['Laba Kotor', data.pendapatanTunai - data.biayaAir, 'Rupiah']);
      }

      // Gunakan delimiter titik koma (;) supaya bisa langsung rapi di Excel format Indonesia
      // Tambahkan BOM (\uFEFF) supaya karakter UTF-8 aman saat dibuka di Excel PC.
      const csvContent = '\uFEFF' + [
        header.join(';'),
        ...rows.map(r => r.join(';'))
      ].join('\n');

      if (!Capacitor.isNativePlatform()) {
        // Fallback khusus untuk web browser saat di PC / testing Vite
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        // Untuk HP Android / iOS
        const result = await Filesystem.writeFile({
          path: fileName,
          data: csvContent,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });

        await Share.share({
          title: 'Ekspor Laporan',
          text: `Berikut rekap laporan DepotKu (${mode})`,
          url: result.uri,
          dialogTitle: 'Simpan/Kirim File Excel (CSV)',
        });
      }
    } catch (e) {
      console.error('Export Error:', e);
      alert('Gagal mengekspor laporan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <SectionTitle title="Laporan" subtitle="Rekap harian & bulanan" />
        <button
          type="button"
          onClick={handleExport}
          disabled={loading}
          className="btn bg-emerald-50 text-emerald-700 border-2 border-emerald-100 hover:bg-emerald-100 !py-2 !px-3 text-xs"
        >
          <ExportIcon className="w-4 h-4" />
          Export (Excel)
        </button>
      </div>

      <div className="card space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <ModeButton active={mode === 'HARIAN'} onClick={() => setMode('HARIAN')}>
            Harian
          </ModeButton>
          <ModeButton active={mode === 'BULANAN'} onClick={() => setMode('BULANAN')}>
            Bulanan
          </ModeButton>
        </div>
        {mode === 'HARIAN' ? (
          <div>
            <label className="label" htmlFor="day">
              Pilih Tanggal
            </label>
            <input
              id="day"
              type="date"
              className="input"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </div>
        ) : (
          <div>
            <label className="label" htmlFor="month">
              Pilih Bulan
            </label>
            <input
              id="month"
              type="month"
              className="input"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <StatCard
          tone="positive"
          label="Total Produksi"
          value={formatNumber(data.produksi)}
          hint="galon"
        />
        <StatCard
          tone="positive"
          label="Total Penjualan"
          value={formatNumber(data.penjualan)}
          hint="galon"
        />
        <StatCard
          tone={data.produksi - data.penjualan < 0 ? 'danger' : 'default'}
          label="Selisih"
          value={formatNumber(data.produksi - data.penjualan)}
          hint="produksi - penjualan"
        />
        <StatCard
          tone="brand"
          label="Pendapatan Tunai"
          value={formatRupiah(data.pendapatanTunai)}
          hint={`+ Hutang ${formatRupiah(data.pendapatanHutang)}`}
        />
      </div>

      {data.pasokanLiter > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            tone="default"
            label="Pasokan Air"
            value={formatNumber(data.pasokanLiter)}
            hint="liter"
          />
          <StatCard
            tone="danger"
            label="Biaya Air"
            value={formatRupiah(data.biayaAir)}
            hint="pengeluaran"
          />
        </div>
      )}

      <div className="card space-y-2">
        <div className="stat-label">Ringkasan Keuangan</div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-600">Total Pendapatan</span>
          <span className="font-bold text-emerald-600">{formatRupiah(data.pendapatanTunai + data.pendapatanHutang)}</span>
        </div>
        {data.pendapatanHutang > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">% Hutang</span>
            <span className="font-medium text-amber-600">
              {((data.pendapatanHutang / (data.pendapatanTunai + data.pendapatanHutang || 1)) * 100).toFixed(1)}%
            </span>
          </div>
        )}
        {data.biayaAir > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Laba Kotor (Tunai - Biaya Air)</span>
            <span className={`font-bold ${data.pendapatanTunai - data.biayaAir >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {formatRupiah(data.pendapatanTunai - data.biayaAir)}
            </span>
          </div>
        )}
      </div>

      {loading && <div className="text-center text-sm text-slate-500">Menghitung...</div>}
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`btn !py-2 ${
        active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
      }`}
    >
      {children}
    </button>
  );
}
