/**
 * Productions store - tambah produksi + load list.
 *
 * Pakai Zustand karena ringan dan cocok untuk app ukuran ini.
 * Tidak ada normalisasi neko-neko: list adalah snapshot terbaru
 * dari DB, di-refresh setiap kali ada mutasi.
 */

import { create } from 'zustand';
import type { Production } from '@/types/domain';
import { productionRepo, type CreateProductionInput, type UpdateProductionInput } from '@/db/productionRepo';

interface State {
  list: Production[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  create: (input: CreateProductionInput) => Promise<Production>;
  update: (id: number, input: UpdateProductionInput) => Promise<Production>;
  remove: (id: number) => Promise<void>;
}

export const useProductionsStore = create<State>((set, get) => ({
  list: [],
  loading: false,
  error: null,

  async refresh() {
    set({ loading: true, error: null });
    try {
      const list = await productionRepo.list();
      set({ list, loading: false });
    } catch (err) {
      set({ loading: false, error: (err as Error).message });
    }
  },

  async create(input) {
    const created = await productionRepo.create(input);
    // optimistic-ish: prepend lalu refresh nanti.
    set({ list: [created, ...get().list] });
    return created;
  },

  async update(id, input) {
    const updated = await productionRepo.update(id, input);
    set({ list: get().list.map((p) => (p.id === id ? updated : p)) });
    return updated;
  },

  async remove(id) {
    await productionRepo.remove(id);
    set({ list: get().list.filter((p) => p.id !== id) });
  },
}));
