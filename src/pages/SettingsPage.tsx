import { useEffect, useRef, useState } from 'react';
import { SectionTitle } from '@/components/SectionTitle';
import { useSettingsStore } from '@/stores/settingsStore';
import { usePrinterStore } from '@/stores/printerStore';
import { showToast } from '@/components/Toast';
import { CheckIcon, PrinterIcon } from '@/components/Icons';
import { ReceiptPreview } from '@/components/ReceiptPreview';
import { backupService } from '@/services/backupService';
import { printerService } from '@/services/printer/printerService';
import { buildSaleReceipt } from '@/services/printer/receipt';
import type { Sale, AppSettings } from '@/types/domain';

export default function SettingsPage() {
  const { settings, load, update } = useSettingsStore();
  const printer = usePrinterStore();

  const [depotName, setDepotName] = useState('');
  const [depotPhone, setDepotPhone] = useState('');
  const [defaultPrice, setDefaultPrice] = useState('');
  const [openingStock, setOpeningStock] = useState('');
  const [litersPerGallon, setLitersPerGallon] = useState('19');
  const [tankCapacity, setTankCapacity] = useState('');
  const [paperWidth, setPaperWidth] = useState<58 | 80>(58);
  const [autoPrint, setAutoPrint] = useState(true);
  const [previewSale, setPreviewSale] = useState<Sale | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!settings) return;
    setDepotName(settings.depot_name);
    setDepotPhone(settings.depot_phone);
    setDefaultPrice(String(settings.default_price));
    setOpeningStock(String(settings.opening_stock));
    setLitersPerGallon(String(settings.liters_per_gallon ?? 19));
    setTankCapacity(String(settings.tank_capacity_liters ?? 0));
    setPaperWidth(settings.paper_width);
    setAutoPrint(settings.auto_print === 1);
  }, [settings]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      await update({
        depot_name: depotName.trim() || 'DepotKu',
        depot_phone: depotPhone.trim(),
        default_price: Number(defaultPrice) || 0,
        opening_stock: Number(openingStock) || 0,
        liters_per_gallon: Math.max(1, Number(litersPerGallon) || 19),
        tank_capacity_liters: Math.max(0, Number(tankCapacity) || 0),
        paper_width: paperWidth,
        auto_print: autoPrint ? 1 : 0,
      });
      showToast('Pengaturan tersimpan ✅', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  }

  async function onScan() {
    try {
      await printer.scan(8000);
      if (printer.devices.length === 0) {
        showToast('Tidak ada printer ditemukan', 'info');
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  }

  async function onConnect(address: string, name: string | null) {
    try {
      await printer.connect(address);
      await update({ printer_address: address, printer_name: name });
      showToast('Printer terhubung 🖨️', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  }

  function buildDummySale(): Sale {
    return {
      id: 0,
      trx_no: 'TEST-PRINT',
      qty: 1,
      price_per_unit: Number(defaultPrice) || 5000,
      total: Number(defaultPrice) || 5000,
      payment: 'TUNAI',
      customer_name: 'Tes Pelanggan',
      notes: 'Tes cetak printer',
      created_at: new Date().toISOString(),
    };
  }

  function buildDraftSettings(): AppSettings {
    return {
      ...(settings ?? ({
        id: 1,
        printer_address: null,
        printer_name: null,
        opening_stock: 0,
        liters_per_gallon: 19,
        tank_capacity_liters: 0,
      } as AppSettings)),
      depot_name: depotName || (settings?.depot_name ?? 'DepotKu'),
      depot_phone: depotPhone,
      default_price: Number(defaultPrice) || 5000,
      paper_width: paperWidth,
      auto_print: autoPrint ? 1 : 0,
    };
  }

  function showPreview() {
    setPreviewSale(buildDummySale());
  }

  async function testPrint() {
    if (!settings?.printer_address) {
      showToast('Pilih printer dulu', 'error');
      return;
    }
    if (!printerService.isNative()) {
      showToast('Test print hanya jalan di Android (build APK). Klik "Preview" untuk lihat layout struk.', 'info');
      return;
    }
    try {
      const bytes = buildSaleReceipt({ sale: buildDummySale(), settings: buildDraftSettings() });
      await printerService.connectAndPrint(settings.printer_address, bytes);
      showToast('Test print dikirim 🖨️', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  }

  async function doBackup() {
    try {
      const path = await backupService.backupToFile();
      showToast(`Backup tersimpan: ${path}`, 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  }

  function pickRestoreFile() {
    fileRef.current?.click();
  }

  async function onRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Hindari load file raksasa ke memory yang bisa freeze app.
    const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
    if (file.size > MAX_BYTES) {
      showToast(`File terlalu besar (>${MAX_BYTES / 1024 / 1024} MB)`, 'error');
      e.target.value = '';
      return;
    }
    const text = await file.text();
    if (!confirm('Restore akan mengganti seluruh data saat ini. Lanjut?')) return;
    try {
      await backupService.restoreFromJson(text);
      showToast('Restore berhasil. Reload aplikasi disarankan.', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
    e.target.value = '';
  }

  return (
    <div className="space-y-4">
      <SectionTitle title="Pengaturan" subtitle="Sesuaikan profil depot & printer" />

      <form onSubmit={onSave} className="card space-y-4">
        <div>
          <label className="label" htmlFor="depot-name">
            Nama Depot
          </label>
          <input
            id="depot-name"
            className="input"
            value={depotName}
            onChange={(e) => setDepotName(e.target.value)}
            placeholder="Mis. DepotKu Aday"
          />
        </div>
        <div>
          <label className="label" htmlFor="depot-phone">
            No. HP Depot
          </label>
          <input
            id="depot-phone"
            className="input"
            value={depotPhone}
            onChange={(e) => setDepotPhone(e.target.value)}
            placeholder="08xx-xxxx-xxxx"
            inputMode="tel"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="price">
              Harga Default
            </label>
            <input
              id="price"
              type="number"
              inputMode="numeric"
              className="input"
              value={defaultPrice}
              onChange={(e) => setDefaultPrice(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="opening">
              Stok Awal Galon
            </label>
            <input
              id="opening"
              type="number"
              inputMode="numeric"
              className="input"
              value={openingStock}
              onChange={(e) => setOpeningStock(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="lpg">
              Liter / Galon
            </label>
            <input
              id="lpg"
              type="number"
              inputMode="numeric"
              min={1}
              className="input"
              value={litersPerGallon}
              onChange={(e) => setLitersPerGallon(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="capacity">
              Kapasitas Tanki (L)
            </label>
            <input
              id="capacity"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="0 = tidak track"
              className="input"
              value={tankCapacity}
              onChange={(e) => setTankCapacity(e.target.value)}
            />
          </div>
        </div>
        <div>
          <span className="label">Lebar Kertas Struk</span>
          <div className="grid grid-cols-2 gap-2">
            {[58, 80].map((w) => (
              <button
                type="button"
                key={w}
                onClick={() => setPaperWidth(w as 58 | 80)}
                className={`btn !py-2 ${
                  paperWidth === w
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {w}mm
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-3 select-none">
          <input
            type="checkbox"
            checked={autoPrint}
            onChange={(e) => setAutoPrint(e.target.checked)}
            className="w-5 h-5 accent-brand-600"
          />
          <span className="text-sm text-slate-700">Cetak struk otomatis setelah simpan penjualan</span>
        </label>
        <button type="submit" className="btn-primary w-full">
          <CheckIcon className="w-5 h-5" /> Simpan Pengaturan
        </button>
      </form>

      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold flex items-center gap-2">
            <PrinterIcon className="w-5 h-5" /> Printer Bluetooth
          </h3>
          {settings?.printer_address ? (
            <span className="text-xs text-emerald-600 font-medium">
              {settings.printer_name ?? settings.printer_address}
            </span>
          ) : (
            <span className="text-xs text-slate-500">Belum dipilih</span>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            className="btn-secondary flex-1"
            onClick={onScan}
            disabled={printer.scanning}
          >
            {printer.scanning ? 'Memindai...' : 'Pindai Printer'}
          </button>
          <button type="button" className="btn-ghost" onClick={showPreview}>
            Preview
          </button>
          <button type="button" className="btn-ghost" onClick={testPrint}>
            Tes Print
          </button>
        </div>

        {printer.error && (
          <div className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">{printer.error}</div>
        )}

        {printer.devices.length > 0 && (
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {printer.devices.map((d) => (
              <li
                key={d.address}
                className="flex items-center justify-between gap-2 py-2 px-3"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">{d.name ?? 'Tanpa nama'}</div>
                  <div className="text-xs text-slate-500 truncate">{d.address}</div>
                </div>
                <button
                  type="button"
                  className="btn-secondary !py-2 !px-3 text-sm"
                  onClick={() => onConnect(d.address, d.name)}
                  disabled={printer.connecting}
                >
                  {settings?.printer_address === d.address ? 'Dipilih' : 'Pilih'}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500">
          Pastikan Bluetooth aktif dan printer dalam mode pairing. Aplikasi mendukung 58mm & 80mm.
        </p>
      </div>

      <div className="card space-y-3">
        <h3 className="font-semibold">Backup & Restore</h3>
        <p className="text-xs text-slate-500">
          Simpan cadangan database (JSON) ke storage HP, atau restore dari cadangan. Restore akan
          mengganti seluruh data saat ini.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={doBackup} className="btn-secondary">
            Backup Sekarang
          </button>
          <button type="button" onClick={pickRestoreFile} className="btn-ghost border border-slate-200">
            Restore dari File
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={onRestoreFile}
          />
        </div>
      </div>

      <div className="card text-xs text-slate-500 text-center">
        DepotKu v1.0 · 100% offline · ⌬ ESC/POS
      </div>

      <ReceiptPreview
        open={!!previewSale}
        sale={previewSale}
        settings={buildDraftSettings()}
        onClose={() => setPreviewSale(null)}
      />
    </div>
  );
}
