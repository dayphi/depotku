import { NavLink, Route, Routes } from "react-router-dom";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  HomeIcon,
  HistoryIcon,
  ReportIcon,
  SettingsIcon,
  PlusIcon,
  SunIcon,
  MoonIcon,
  SunsetIcon,
} from "@/components/Icons";
import { useSettingsStore } from "@/stores/settingsStore";
import { ToastViewport } from "@/components/Toast";
import { QuickActionSheet } from "@/components/QuickActionSheet";

const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const ProductionPage = lazy(() => import("@/pages/ProductionPage"));
const SalePage = lazy(() => import("@/pages/SalePage"));
const HistoryPage = lazy(() => import("@/pages/HistoryPage"));
const ReportPage = lazy(() => import("@/pages/ReportPage"));
const TankSupplyPage = lazy(() => import("@/pages/TankSupplyPage"));
const SettingsPage = lazy(() => import("@/pages/SettingsPage"));

export default function App() {
  const loadSettings = useSettingsStore((s) => s.load);
  const settings = useSettingsStore((s) => s.settings);
  const [quickOpen, setQuickOpen] = useState(false);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  return (
    <div className="min-h-full flex flex-col bg-slate-50 font-sans">
      <header className="bg-white/80 backdrop-blur-xl text-slate-900 px-4 pt-5 pb-4 border-b border-slate-200/60 sticky top-0 z-20">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center text-3xl">
              💧
            </div>
            <h1 className="text-base font-bold tracking-tight text-slate-900">
              {settings?.depot_name || "DepotKu"}
            </h1>
          </div>
          <GreetingInfo />
        </div>
      </header>

      <main className="flex-1 px-4 py-4 pb-28 max-w-2xl w-full mx-auto">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/produksi" element={<ProductionPage />} />
            <Route path="/penjualan" element={<SalePage />} />
            <Route path="/pasokan" element={<TankSupplyPage />} />
            <Route path="/riwayat" element={<HistoryPage />} />
            <Route path="/laporan" element={<ReportPage />} />
            <Route path="/pengaturan" element={<SettingsPage />} />
          </Routes>
        </Suspense>
      </main>

      <BottomNav onFabClick={() => setQuickOpen(true)} />
      <QuickActionSheet open={quickOpen} onClose={() => setQuickOpen(false)} />
      <ToastViewport />
    </div>
  );
}

function GreetingInfo() {
  const h = new Date().getHours();
  let text = "Selamat malam";
  let Icon = MoonIcon;

  if (h < 11) {
    text = "Selamat pagi";
    Icon = SunIcon;
  } else if (h < 15) {
    text = "Selamat siang";
    Icon = SunIcon;
  } else if (h < 18) {
    text = "Selamat sore";
    Icon = SunsetIcon;
  }

  return (
    <div className="flex items-center gap-1.5 text-slate-400">
      <span className="text-[10px] font-bold uppercase tracking-widest">
        {text}
      </span>
      <Icon className="w-[14px] h-[14px]" />
    </div>
  );
}

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-16 text-slate-400">
      <div className="animate-pulse">Memuat...</div>
    </div>
  );
}

interface BottomNavProps {
  onFabClick: () => void;
}

function BottomNav({ onFabClick }: BottomNavProps) {
  const leftItems = [
    { to: "/", label: "Beranda", Icon: HomeIcon, end: true },
    { to: "/riwayat", label: "Riwayat", Icon: HistoryIcon },
  ];
  const rightItems = [
    { to: "/laporan", label: "Laporan", Icon: ReportIcon },
    { to: "/pengaturan", label: "Atur", Icon: SettingsIcon },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(0,0,0,0.04)] z-30">
      <div className="max-w-2xl mx-auto flex items-stretch relative">
        {leftItems.map((item) => (
          <NavItem key={item.to} {...item} />
        ))}

        {/* FAB notch placeholder */}
        <div className="flex-1 flex justify-center items-start relative">
          <button
            type="button"
            onClick={onFabClick}
            className="absolute -top-7 w-14 h-14 rounded-full bg-slate-900 text-white shadow-lg shadow-slate-900/20 flex items-center justify-center transition active:scale-95 ring-[6px] ring-white"
            aria-label="Catat cepat"
          >
            <PlusIcon className="w-6 h-6" />
          </button>
          <span className="text-[10px] font-medium text-slate-500 pt-9 pb-2">
            Catat
          </span>
        </div>

        {rightItems.map((item) => (
          <NavItem key={item.to} {...item} />
        ))}
      </div>
    </nav>
  );
}

function NavItem({
  to,
  label,
  Icon,
  end,
}: {
  to: string;
  label: string;
  Icon: typeof HomeIcon;
  end?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center py-2 px-1 flex-1 min-w-0 text-[10px] font-medium transition ${
          isActive ? "text-brand-600" : "text-slate-500 hover:text-brand-500"
        }`
      }
    >
      <Icon className="w-[22px] h-[22px] mb-1" />
      {label}
    </NavLink>
  );
}
