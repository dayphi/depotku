/**
 * Settings store - load + update via settingsRepo.
 */

import { create } from 'zustand';
import type { AppSettings } from '@/types/domain';
import { settingsRepo } from '@/db/settingsRepo';

interface State {
  settings: AppSettings | null;
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  update: (patch: Partial<Omit<AppSettings, 'id'>>) => Promise<void>;
}

export const useSettingsStore = create<State>((set) => ({
  settings: null,
  loading: false,
  error: null,

  async load() {
    set({ loading: true, error: null });
    try {
      const settings = await settingsRepo.get();
      set({ settings, loading: false });
    } catch (err) {
      set({ loading: false, error: (err as Error).message });
    }
  },

  async update(patch) {
    try {
      const settings = await settingsRepo.update(patch);
      set({ settings });
    } catch (err) {
      set({ error: (err as Error).message });
      throw err;
    }
  },
}));
