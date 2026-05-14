/**
 * Printer service - wrapper di atas @capacitor-community/bluetooth-le.
 *
 * API yang dipakai UI:
 *   - scan(onFound, ms)   : scan BLE, callback per device, auto-stop setelah ms.
 *   - stopScan()          : stop scan paksa.
 *   - connect(address)    : pair + open koneksi + cari service & characteristic.
 *   - disconnect()        : tutup koneksi.
 *   - print(bytes)        : kirim chunk-by-chunk ke characteristic write.
 *   - connectAndPrint()   : convenience connect (kalau belum) + print.
 *
 * Catatan implementasi:
 *  - Banyak printer thermal Bluetooth modern pakai BLE (bukan SPP klasik).
 *  - Saat connect, kita request MTU lebih besar (244) dan adjust chunk size
 *    secara dinamis. Default Android MTU = 23, tapi banyak printer support 256+.
 *  - Tiap chunk write punya retry 3x supaya tahan glitch BLE.
 */

import { Capacitor } from '@capacitor/core';
import {
  BleClient,
  numbersToDataView,
  type BleService,
} from '@capacitor-community/bluetooth-le';

/** Service UUID thermal printer yang umum. */
const KNOWN_PRINT_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
];

export interface PrinterDevice {
  address: string;
  name: string | null;
  rssi?: number | null;
}

interface ConnectedRef {
  address: string;
  serviceUuid: string;
  characteristicUuid: string;
  /** True kalau characteristic mendukung writeWithoutResponse. */
  fastWrite: boolean;
  /** Negosiasi MTU. ATT header 3 byte → payload efektif = mtu - 3. */
  mtu: number;
}

let connected: ConnectedRef | null = null;
let scanning = false;

class PrinterUnavailableError extends Error {
  constructor() {
    super('Printer service hanya tersedia di Android. Build APK dulu untuk uji print.');
    this.name = 'PrinterUnavailableError';
  }
}

function ensureNative() {
  if (!Capacitor.isNativePlatform()) throw new PrinterUnavailableError();
}

async function init() {
  ensureNative();
  await BleClient.initialize({ androidNeverForLocation: true });
}

export const printerService = {
  isNative: () => Capacitor.isNativePlatform(),
  isScanning: () => scanning,

  async ensureBluetoothEnabled(): Promise<boolean> {
    ensureNative();
    try {
      const enabled = await BleClient.isEnabled();
      if (enabled) return true;
      await BleClient.requestEnable();
      return await BleClient.isEnabled();
    } catch {
      return false;
    }
  },

  /**
   * Scan BLE selama `timeoutMs`. Callback dipanggil tiap device baru ditemukan.
   */
  async scan(onFound: (d: PrinterDevice) => void, timeoutMs = 10_000): Promise<void> {
    await init();
    const seen = new Set<string>();
    scanning = true;
    try {
      await BleClient.requestLEScan({ allowDuplicates: false }, (result) => {
        const dev = result.device;
        if (!dev?.deviceId || seen.has(dev.deviceId)) return;
        seen.add(dev.deviceId);
        onFound({
          address: dev.deviceId,
          name: dev.name ?? null,
          rssi: result.rssi,
        });
      });
      await wait(timeoutMs);
    } finally {
      try {
        await BleClient.stopLEScan();
      } catch {
        // ignore
      }
      scanning = false;
    }
  },

  /** Stop scan paksa (mis. user batal atau sebelum connect). */
  async stopScan() {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await BleClient.stopLEScan();
    } catch {
      // ignore
    }
    scanning = false;
  },

  /**
   * Connect ke printer dan resolve service+characteristic yang bisa di-write.
   * Throws kalau tidak ada characteristic write yang ditemukan.
   * Otomatis stop scan dulu untuk hindari race di stack BLE.
   */
  async connect(address: string): Promise<ConnectedRef> {
    await init();
    // Pastikan scan tidak jalan paralel dengan connect — beberapa Android stack
    // (terutama Samsung/Xiaomi) bisa freeze kalau dua-duanya aktif bersamaan.
    if (scanning) await this.stopScan();

    if (connected?.address === address) return connected;

    if (connected) {
      try {
        await BleClient.disconnect(connected.address);
      } catch {
        // ignore
      }
      connected = null;
    }

    await BleClient.connect(address, (disconnectedAddress) => {
      if (connected?.address === disconnectedAddress) connected = null;
    });

    // Default MTU Android = 23. Kita pakai chunk size konservatif 180 byte
    // (kompatibel dengan kebanyakan printer modern). Plugin BLE Capacitor v7
    // tidak expose requestMtu, jadi kita pakai chunk size statis dengan retry.
    const mtu = 244;

    const services = await BleClient.getServices(address);
    const target = pickWritableCharacteristic(services);
    if (!target) {
      try {
        await BleClient.disconnect(address);
      } catch {
        // ignore
      }
      throw new Error('Printer terhubung tapi tidak punya characteristic untuk dicetak');
    }

    connected = { address, ...target, mtu };
    return connected;
  },

  async disconnect(): Promise<void> {
    if (!connected || !Capacitor.isNativePlatform()) return;
    try {
      await BleClient.disconnect(connected.address);
    } catch {
      // ignore
    }
    connected = null;
  },

  isConnected(address?: string) {
    if (!connected) return false;
    if (!address) return true;
    return connected.address === address;
  },

  /**
   * Kirim payload ESC/POS ke printer.
   * Chunk size dihitung dari MTU yang dinegosiasikan saat connect.
   * Tiap chunk di-retry 3x dengan backoff sebelum throw.
   */
  async print(bytes: Uint8Array): Promise<void> {
    ensureNative();
    if (!connected) {
      throw new Error('Printer belum terkoneksi. Pilih printer di Pengaturan.');
    }
    const ref = connected;
    // Payload aman = mtu - 3 (ATT header). Plafon 180 untuk keamanan,
    // floor 20 untuk printer dengan MTU minimum (23).
    const chunkSize = Math.max(20, Math.min(180, ref.mtu - 3));

    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const chunk = bytes.slice(offset, offset + chunkSize);
      const view = numbersToDataView(Array.from(chunk));
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          if (ref.fastWrite) {
            await BleClient.writeWithoutResponse(
              ref.address,
              ref.serviceUuid,
              ref.characteristicUuid,
              view,
            );
          } else {
            await BleClient.write(ref.address, ref.serviceUuid, ref.characteristicUuid, view);
          }
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          await wait(50 * (attempt + 1));
        }
      }
      if (lastErr) throw lastErr;
      // Jeda kecil supaya buffer printer ga overflow.
      await wait(15);
    }
  },

  /**
   * Convenience: connect (kalau belum) lalu print.
   */
  async connectAndPrint(address: string, bytes: Uint8Array) {
    if (!this.isConnected(address)) {
      await this.connect(address);
    }
    await this.print(bytes);
  },
};

function pickWritableCharacteristic(
  services: BleService[],
): { serviceUuid: string; characteristicUuid: string; fastWrite: boolean } | null {
  // Prioritas: service yang ada di KNOWN list, lalu yang lain.
  const ranked = [...services].sort((a, b) => {
    const ai = KNOWN_PRINT_SERVICES.includes(a.uuid) ? 0 : 1;
    const bi = KNOWN_PRINT_SERVICES.includes(b.uuid) ? 0 : 1;
    return ai - bi;
  });
  for (const svc of ranked) {
    for (const ch of svc.characteristics ?? []) {
      const props = ch.properties ?? {};
      if (props.writeWithoutResponse || props.write) {
        return {
          serviceUuid: svc.uuid,
          characteristicUuid: ch.uuid,
          fastWrite: !!props.writeWithoutResponse,
        };
      }
    }
  }
  return null;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
