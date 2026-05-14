/**
 * Tank supplies store - catat pasokan air dari mobil tanki.
 */

import { create } from 'zustand';
import type { TankSupply } from '@/types/domain';
import { tankSupplyRepo, type CreateTankSupplyInput, type UpdateTankSupplyInput } from '@/db/tankSupplyRepo';

interface State {
  list: TankSupply[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  create: (input: CreateTankSupplyInput) => Promise<TankSupply>;
  update: (id: number, input: UpdateTankSupplyInput) => Promise<TankSupply>;
  remove: (id: number) => Promise<void>;
}

export const useTankSuppliesStore = create<State>((set, get) => ({
  list: [],
  loading: false,
  error: null,

  async refresh() {
    set({ loading: true, error: null });
    try {
      const list = await tankSupplyRepo.list();
      set({ list, loading: false });
    } catch (err) {
      set({ loading: false, error: (err as Error).message });
    }
  },

  async create(input) {
    const created = await tankSupplyRepo.create(input);
    set({ list: [created, ...get().list] });
    return created;
  },

  async update(id, input) {
    const updated = await tankSupplyRepo.update(id, input);
    set({ list: get().list.map((p) => (p.id === id ? updated : p)) });
    return updated;
  },

  async remove(id) {
    await tankSupplyRepo.remove(id);
    set({ list: get().list.filter((p) => p.id !== id) });
  },
}));
