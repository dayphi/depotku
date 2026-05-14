/**
 * Sales store - tambah penjualan + load list/stats.
 */

import { create } from 'zustand';
import type { Sale } from '@/types/domain';
import { saleRepo, type CreateSaleInput, type UpdateSaleInput } from '@/db/saleRepo';

interface State {
  list: Sale[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  create: (input: CreateSaleInput) => Promise<Sale>;
  update: (id: number, input: UpdateSaleInput) => Promise<Sale>;
  remove: (id: number) => Promise<void>;
}

export const useSalesStore = create<State>((set, get) => ({
  list: [],
  loading: false,
  error: null,

  async refresh() {
    set({ loading: true, error: null });
    try {
      const list = await saleRepo.list();
      set({ list, loading: false });
    } catch (err) {
      set({ loading: false, error: (err as Error).message });
    }
  },

  async create(input) {
    const created = await saleRepo.create(input);
    set({ list: [created, ...get().list] });
    return created;
  },

  async update(id, input) {
    const updated = await saleRepo.update(id, input);
    set({ list: get().list.map((p) => (p.id === id ? updated : p)) });
    return updated;
  },

  async remove(id) {
    await saleRepo.remove(id);
    set({ list: get().list.filter((p) => p.id !== id) });
  },
}));
