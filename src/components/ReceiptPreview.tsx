import { useEffect } from 'react';
import { CloseIcon } from '@/components/Icons';
import { renderReceiptText } from '@/services/printer/receipt';
import type { Sale, AppSettings } from '@/types/domain';

interface ReceiptPreviewProps {
  open: boolean;
  sale: Sale | null;
  settings: AppSettings | null;
  onClose: () => void;
}

export function ReceiptPreview({ open, sale, settings, onClose }: ReceiptPreviewProps) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !sale || !settings) return null;

  const text = renderReceiptText({ sale, settings });
  const cols = settings.paper_width === 80 ? 48 : 32;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div
        className="absolute inset-0 bg-black/60 animate-[fadeInBg_0.2s_ease-out]"
        onClick={onClose}
      />
      <div className="relative bg-slate-100 w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 pb-8 max-h-[92vh] overflow-y-auto animate-[slideUp_0.25s_ease-out]">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Preview Struk</h3>
            <p className="text-xs text-slate-500">
              Lebar {settings.paper_width}mm · {cols} kolom
            </p>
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

        {/* Paper-like container — w-fit supaya hug ke lebar 32/48 char, lalu di-center */}
        <div className="flex justify-center">
          <div className="relative bg-white rounded-md shadow-md w-fit max-w-full">
            {/* Top jagged edge */}
            <div
              className="h-2 bg-white"
              style={{
                clipPath:
                  'polygon(0 100%, 5% 0, 10% 100%, 15% 0, 20% 100%, 25% 0, 30% 100%, 35% 0, 40% 100%, 45% 0, 50% 100%, 55% 0, 60% 100%, 65% 0, 70% 100%, 75% 0, 80% 100%, 85% 0, 90% 100%, 95% 0, 100% 100%)',
              }}
            />
            <pre className="font-mono text-[12px] leading-tight text-slate-900 whitespace-pre px-3 py-3 overflow-x-auto">
{text}
            </pre>
            {/* Bottom jagged edge */}
            <div
              className="h-2 bg-white"
              style={{
                clipPath:
                  'polygon(0 0, 5% 100%, 10% 0, 15% 100%, 20% 0, 25% 100%, 30% 0, 35% 100%, 40% 0, 45% 100%, 50% 0, 55% 100%, 60% 0, 65% 100%, 70% 0, 75% 100%, 80% 0, 85% 100%, 90% 0, 95% 100%, 100% 0)',
              }}
            />
          </div>
        </div>

        <p className="text-xs text-center text-slate-500 mt-4">
          Preview ini menggunakan font monospace untuk mensimulasikan hasil cetak thermal printer ESC/POS.
        </p>
      </div>
    </div>
  );
}
