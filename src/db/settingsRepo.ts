/**
 * Repository: settings (single row id=1).
 */

import { runQuery, selectQuery } from './database';
import type { AppSettings } from '@/types/domain';

export const settingsRepo = {
  async get(): Promise<AppSettings> {
    const rows = await selectQuery<AppSettings>(`SELECT * FROM settings WHERE id = 1`);
    if (rows.length === 0) {
      throw new Error('Pengaturan belum tersedia, init DB gagal?');
    }
    return rows[0]!;
  },

  async update(patch: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings> {
    const keys = Object.keys(patch) as Array<keyof typeof patch>;
    if (keys.length === 0) return this.get();

    const setSql = keys.map((k) => `${k} = ?`).join(', ');
    const values = keys.map((k) => patch[k] as unknown);

    await runQuery(`UPDATE settings SET ${setSql} WHERE id = 1`, values);
    return this.get();
  },
};
