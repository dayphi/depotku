import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProductionIcon, SaleIcon, TankIcon, CloseIcon } from '@/components/Icons';

interface Action {
  to: string;
  label: string;
  description: string;
  Icon: typeof ProductionIcon;
  bg: string;
  text: string;
}

const ACTIONS: Action[] = [
  {
    to: '/penjualan',
    label: 'Catat Penjualan',
    description: 'Galon keluar untuk pelanggan',
    Icon: SaleIcon,
    bg: 'bg-amber-100',
    text: 'text-amber-700',
  },
  {
    to: '/produksi',
    label: 'Catat Produksi',
    description: 'Galon hasil isi air',
    Icon: ProductionIcon,
    bg: 'bg-emerald-100',
    text: 'text-emerald-700',
  },
  {
    to: '/pasokan',
    label: 'Catat Pasokan Air',
    description: 'Air masuk dari mobil tanki',
    Icon: TankIcon,
    bg: 'bg-sky-100',
    text: 'text-sky-700',
  },
];

interface QuickActionSheetProps {
  open: boolean;
  onClose: () => void;
}

export function QuickActionSheet({ open, onClose }: QuickActionSheetProps) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  function handle(action: Action) {
    navigate(action.to);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center">
      <div
        className="absolute inset-0 bg-black/50 animate-[fadeInBg_0.2s_ease-out]"
        onClick={onClose}
      />
      <div className="relative bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 pb-8 animate-[slideUp_0.25s_ease-out]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Catat Cepat</h3>
            <p className="text-sm text-slate-500">Pilih jenis transaksi</p>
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

        <div className="flex flex-col gap-2">
          {ACTIONS.map((action) => (
            <button
              key={action.to}
              type="button"
              onClick={() => handle(action)}
              className="w-full flex items-center gap-3 p-3 rounded-2xl border border-slate-200 hover:border-brand-300 hover:bg-brand-50 transition text-left"
            >
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${action.bg} ${action.text}`}>
                <action.Icon className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-slate-900">{action.label}</div>
                <div className="text-xs text-slate-500">{action.description}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
