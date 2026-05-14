import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.depotku.app',
  appName: 'DepotKu',
  webDir: 'dist',
  // 100% offline -> tidak butuh server
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    captureInput: true,
  },
  plugins: {
    CapacitorSQLite: {
      // androidIsEncryption: false sebetulnya default, tapi diset eksplisit biar tidak menebak
      androidIsEncryption: false,
      androidBiometric: {
        biometricAuth: false,
      },
    },
    BluetoothLe: {
      displayStrings: {
        scanning: 'Memindai printer...',
        cancel: 'Batal',
        availableDevices: 'Printer ditemukan',
        noDeviceFound: 'Printer tidak ditemukan',
      },
    },
  },
};

export default config;
