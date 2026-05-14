/**
 * Toast tipis - dipakai dari komponen tanpa provider full-blown.
 * Implementasi: store kecil + komponen overlay yang dirender di App.
 *
 * UPDATE: untuk simplicity, kita pakai window-based event dispatch.
 */

import { useEffect, useState } from 'react';

type ToastKind = 'info' | 'success' | 'error';
interface ToastMsg {
  id: number;
  kind: ToastKind;
  text: string;
}

let nextId = 1;
const listeners = new Set<(m: ToastMsg) => void>();

export function showToast(text: string, kind: ToastKind = 'info') {
  const msg: ToastMsg = { id: nextId++, kind, text };
  listeners.forEach((l) => l(msg));
}

export function ToastViewport() {
  const [items, setItems] = useState<ToastMsg[]>([]);

  useEffect(() => {
    const onMsg = (m: ToastMsg) => {
      setItems((s) => [...s, m]);
      setTimeout(() => {
        setItems((s) => s.filter((x) => x.id !== m.id));
      }, 2600);
    };
    listeners.add(onMsg);
    return () => {
      listeners.delete(onMsg);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="fixed top-4 inset-x-0 flex flex-col items-center gap-2 z-50 pointer-events-none">
      {items.map((m) => (
        <div
          key={m.id}
          className={`pointer-events-auto px-4 py-2 rounded-xl text-sm shadow-md text-white ${
            m.kind === 'error'
              ? 'bg-red-600'
              : m.kind === 'success'
                ? 'bg-emerald-600'
                : 'bg-slate-800'
          }`}
        >
          {m.text}
        </div>
      ))}
    </div>
  );
}
