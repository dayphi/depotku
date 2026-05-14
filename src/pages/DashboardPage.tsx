import { useEffect } from "react";
import { useDashboardStore } from "@/stores/dashboardStore";
import { formatNumber, formatRupiah } from "@/utils/format";
import {
  RefreshIcon,
  ProductionIcon,
  SaleIcon,
  TankIcon,
  WaterDropIcon,
  WalletIcon,
} from "@/components/Icons";

export default function DashboardPage() {
  const { data, loading, refresh } = useDashboardStore();

  useEffect(() => {
    refresh();
  }, [refresh]);

  const stok = data?.stokGalon ?? 0;
  const stokLow = stok <= 5;
  const stokAir = data?.stokAirTankiLiter ?? 0;
  const tankCapacity = data?.tankCapacityLiters ?? 0;
  const tankPercent =
    tankCapacity > 0 ? Math.min(100, (stokAir / tankCapacity) * 100) : 0;
  const tankLow = tankCapacity > 0 && tankPercent < 20;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">
          Ringkasan Operasional
        </h2>
        <button
          type="button"
          onClick={() => refresh()}
          className="btn-ghost !p-2"
          aria-label="Refresh"
          disabled={loading}
        >
          <RefreshIcon className={`w-5 h-5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Hero stok galon */}
      <div
        className={`rounded-[24px] p-6 border-2 transition-colors ${
          stokLow
            ? "bg-red-50 border-red-200 text-red-900"
            : "bg-slate-900 border-slate-900 text-white shadow-lg shadow-slate-900/20"
        }`}
      >
        <div className="flex items-start justify-between">
          <div>
            <div
              className={`text-[11px] uppercase tracking-widest font-bold mb-1 ${stokLow ? "text-red-700/70" : "text-slate-400"}`}
            >
              Stok Galon Penuh
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-5xl font-extrabold tracking-tighter">
                {formatNumber(stok)}
              </span>
              <span
                className={`text-sm font-bold ${stokLow ? "text-red-700/80" : "text-slate-400"}`}
              >
                GALON
              </span>
            </div>
          </div>
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center ${stokLow ? "bg-red-100 text-red-700" : "bg-slate-800 text-slate-300"}`}
          >
            <ProductionIcon className="w-7 h-7" />
          </div>
        </div>
        <div
          className={`text-xs font-medium mt-4 ${stokLow ? "text-red-700" : "text-slate-400"}`}
        >
          {stokLow
            ? "⚠ Stok rendah! Segera produksi galon."
            : "Siap dijual ke pelanggan"}
        </div>
      </div>

      {/* Tank water level - tampil kalau capacity > 0 atau ada pasokan history */}
      {(tankCapacity > 0 || stokAir > 0) && (
        <div className="card">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center">
              <WaterDropIcon className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="stat-label">Stok Air Tanki</div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900">
                  {formatNumber(stokAir)}
                </span>
                <span className="text-sm text-slate-500">
                  liter
                  {tankCapacity > 0 ? ` / ${formatNumber(tankCapacity)}` : ""}
                </span>
              </div>
            </div>
            {tankCapacity > 0 && (
              <span
                className={`text-sm font-bold ${
                  tankLow ? "text-red-500" : "text-sky-600"
                }`}
              >
                {tankPercent.toFixed(0)}%
              </span>
            )}
          </div>
          {tankCapacity > 0 && (
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  tankLow ? "bg-red-500" : "bg-slate-900"
                }`}
                style={{ width: `${tankPercent}%` }}
              />
            </div>
          )}
          {tankLow && (
            <p className="text-xs text-red-600 mt-2">
              ⚠ Air tanki menipis. Pertimbangkan pesan mobil tanki.
            </p>
          )}
        </div>
      )}

      {/* Hari ini section */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-base font-extrabold tracking-tight text-slate-900">
              Hari Ini
            </div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
              {todayLabel()}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <MiniStat
            Icon={ProductionIcon}
            label="Produksi"
            value={`${formatNumber(data?.totalProduksiHariIni ?? 0)}`}
            tone="emerald"
          />
          <MiniStat
            Icon={SaleIcon}
            label="Penjualan"
            value={`${formatNumber(data?.totalPenjualanHariIni ?? 0)}`}
            tone="amber"
          />
          <MiniStat
            Icon={WalletIcon}
            label="Pendapatan"
            value={formatRupiah(data?.pendapatanTunaiHariIni ?? 0)}
            hint={
              data && data.pendapatanHutangHariIni > 0
                ? `+ Hutang ${formatRupiah(data.pendapatanHutangHariIni)}`
                : undefined
            }
            tone="brand"
          />
        </div>
        {(data?.pasokanLiterHariIni ?? 0) > 0 && (
          <div className="mt-3 bg-sky-50 rounded-xl p-3 flex items-center gap-3 border border-sky-100/50">
            <div className="w-8 h-8 rounded-lg bg-sky-100 flex items-center justify-center text-sky-600 shrink-0">
              <TankIcon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-sky-600 font-bold uppercase tracking-widest">
                Pasokan Air Hari Ini
              </div>
              <div className="text-sm font-extrabold text-slate-900">
                {formatNumber(data?.pasokanLiterHariIni ?? 0)} Liter
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bulan berjalan */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-base font-extrabold tracking-tight text-slate-900">
              Bulan Berjalan
            </div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
              {monthLabel()}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <MonthRow
            label="Produksi"
            value={`${formatNumber(data?.totalProduksiBulanIni ?? 0)}`}
            hint="galon"
          />
          <MonthRow
            label="Penjualan"
            value={`${formatNumber(data?.totalPenjualanBulanIni ?? 0)}`}
            hint="galon"
          />
          <MonthRow
            label="Pendapatan"
            value={formatRupiah(data?.pendapatanTunaiBulanIni ?? 0)}
            valueClass="text-emerald-600"
          />
          <MonthRow
            label="Hutang"
            value={formatRupiah(data?.pendapatanHutangBulanIni ?? 0)}
            valueClass="text-amber-600"
          />
          {(data?.pasokanLiterBulanIni ?? 0) > 0 && (
            <>
              <MonthRow
                label="Pasokan Air"
                value={`${formatNumber(data?.pasokanLiterBulanIni ?? 0)}`}
                hint="Liter"
              />
              <MonthRow
                label="Biaya Air"
                value={formatRupiah(data?.biayaPasokanBulanIni ?? 0)}
                valueClass="text-red-500"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  Icon,
  label,
  value,
  hint,
  tone,
}: {
  Icon: typeof ProductionIcon;
  label: string;
  value: string;
  hint?: string;
  tone: "emerald" | "amber" | "sky" | "brand";
}) {
  const palette = {
    emerald: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
    sky: "bg-sky-100 text-sky-700",
    brand: "bg-brand-100 text-brand-700",
  } as const;
  return (
    <div className="flex flex-col items-center text-center gap-2 bg-slate-50/60 rounded-2xl p-3 border border-slate-100">
      <div
        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${palette[tone]}`}
      >
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0 w-full mt-1">
        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-0.5">
          {label}
        </div>
        <div className="text-[13px] font-extrabold text-slate-900 truncate">
          {value}
        </div>
        {hint && (
          <div className="text-[10px] font-medium text-slate-400 mt-0.5 truncate">
            {hint}
          </div>
        )}
      </div>
    </div>
  );
}

function MonthRow({
  label,
  value,
  hint,
  valueClass = "text-slate-900",
}: {
  label: string;
  value: string;
  hint?: string;
  valueClass?: string;
}) {
  return (
    <div className="bg-slate-50/60 border border-slate-100 rounded-xl p-3 flex flex-col items-center text-center">
      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">
        {label}
      </div>
      <div className={`text-sm font-extrabold truncate w-full ${valueClass}`}>
        {value}
      </div>
      {hint && (
        <div className="text-[10px] font-medium text-slate-400 mt-0.5 truncate w-full">
          {hint}
        </div>
      )}
    </div>
  );
}

function todayLabel(): string {
  return new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function monthLabel(): string {
  return new Date().toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
}
