/**
 * Printer store - state Bluetooth scan + connection + last error.
 *
 * Kita tidak memanggil printerService dari komponen langsung supaya
 * status loading/error terpusat di sini.
 */

import { create } from 'zustand';
import { printerService, type PrinterDevice } from '@/services/printer/printerService';

interface State {
  scanning: boolean;
  devices: PrinterDevice[];
  connecting: boolean;
  connectedAddress: string | null;
  error: string | null;
  scan: (timeoutMs?: number) => Promise<void>;
  stopScan: () => Promise<void>;
  connect: (address: string) => Promise<void>;
  disconnect: () => Promise<void>;
  reset: () => void;
}

export const usePrinterStore = create<State>((set, get) => ({
  scanning: false,
  devices: [],
  connecting: false,
  connectedAddress: null,
  error: null,

  async scan(timeoutMs = 10_000) {
    if (get().scanning) return;
    set({ scanning: true, devices: [], error: null });
    try {
      const enabled = await printerService.ensureBluetoothEnabled();
      if (!enabled) throw new Error('Bluetooth tidak aktif. Aktifkan Bluetooth dulu.');

      await printerService.scan((d) => {
        const exists = get().devices.find((x) => x.address === d.address);
        if (!exists) set({ devices: [...get().devices, d] });
      }, timeoutMs);
    } catch (err) {
      set({ error: (err as Error).message });
    } finally {
      set({ scanning: false });
    }
  },

  async stopScan() {
    if (!get().scanning) return;
    await printerService.stopScan();
    set({ scanning: false });
  },

  async connect(address) {
    set({ connecting: true, error: null });
    try {
      await printerService.connect(address);
      set({ connecting: false, connectedAddress: address });
    } catch (err) {
      set({ connecting: false, error: (err as Error).message });
      throw err;
    }
  },

  async disconnect() {
    await printerService.disconnect();
    set({ connectedAddress: null });
  },

  reset() {
    set({ scanning: false, devices: [], error: null });
  },
}));
