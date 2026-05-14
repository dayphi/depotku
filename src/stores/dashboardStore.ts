/**
 * Dashboard store - rangkum stok, produksi hari ini, penjualan hari ini, dll.
 *
 * Stok galon penuh = opening_stock + total produksi - total penjualan (qty).
 * Disederhanakan, tidak track stok botol kosong terpisah.
 */

import { create } from 'zustand';
import { productionRepo } from '@/db/productionRepo';
import { saleRepo } from '@/db/saleRepo';
import { tankSupplyRepo } from '@/db/tankSupplyRepo';
import { settingsRepo } from '@/db/settingsRepo';
import { todayRange, monthRange } from '@/utils/dates';

interface DashboardData {
  stokGalon: number;
  stokAirTankiLiter: number;
  tankCapacityLiters: number;
  totalProduksiHariIni: number;
  totalPenjualanHariIni: number;
  selisihHariIni: number;
  pendapatanTunaiHariIni: number;
  pendapatanHutangHariIni: number;
  totalProduksiBulanIni: number;
  totalPenjualanBulanIni: number;
  pendapatanTunaiBulanIni: number;
  pendapatanHutangBulanIni: number;
  pasokanLiterHariIni: number;
  pasokanLiterBulanIni: number;
  biayaPasokanBulanIni: number;
}

interface State {
  data: DashboardData | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const ZERO: DashboardData = {
  stokGalon: 0,
  stokAirTankiLiter: 0,
  tankCapacityLiters: 0,
  totalProduksiHariIni: 0,
  totalPenjualanHariIni: 0,
  selisihHariIni: 0,
  pendapatanTunaiHariIni: 0,
  pendapatanHutangHariIni: 0,
  totalProduksiBulanIni: 0,
  totalPenjualanBulanIni: 0,
  pendapatanTunaiBulanIni: 0,
  pendapatanHutangBulanIni: 0,
  pasokanLiterHariIni: 0,
  pasokanLiterBulanIni: 0,
  biayaPasokanBulanIni: 0,
};

export const useDashboardStore = create<State>((set) => ({
  data: null,
  loading: false,
  error: null,

  async refresh() {
    set({ loading: true, error: null });
    try {
      const settings = await settingsRepo.get();
      const [todayFrom, todayTo] = todayRange();
      const [monthFrom, monthTo] = monthRange(new Date());

      const allTimeStart = new Date(0);
      const allTimeEnd = new Date();

      const [
        prodToday,
        salesTodayStat,
        prodMonth,
        salesMonthStat,
        prodAllTime,
        salesAllTimeStat,
        prodLitersAllTime,
        tankToday,
        tankMonth,
        tankCostMonth,
        tankLitersAllTime,
      ] = await Promise.all([
        productionRepo.sumQtyBetween(todayFrom, todayTo),
        saleRepo.stats(todayFrom, todayTo),
        productionRepo.sumQtyBetween(monthFrom, monthTo),
        saleRepo.stats(monthFrom, monthTo),
        productionRepo.sumQtyBetween(allTimeStart, allTimeEnd),
        saleRepo.stats(allTimeStart, allTimeEnd),
        productionRepo.sumLitersBetween(allTimeStart, allTimeEnd),
        tankSupplyRepo.sumLitersBetween(todayFrom, todayTo),
        tankSupplyRepo.sumLitersBetween(monthFrom, monthTo),
        tankSupplyRepo.sumCostBetween(monthFrom, monthTo),
        tankSupplyRepo.sumLitersBetween(allTimeStart, allTimeEnd),
      ]);

      // Estimasi konsumsi air = liters yang explicit + (qty - qty yang sudah ada liters) * liters_per_gallon.
      // Disederhanakan: pakai liters explicit kalau ada, fallback total qty * lpg.
      const lpg = Math.max(1, settings.liters_per_gallon || 19);
      const consumed = prodLitersAllTime > 0 ? prodLitersAllTime : prodAllTime * lpg;
      const stokAir = Math.max(0, tankLitersAllTime - consumed);

      const data: DashboardData = {
        stokGalon: settings.opening_stock + prodAllTime - salesAllTimeStat.qty,
        stokAirTankiLiter: stokAir,
        tankCapacityLiters: settings.tank_capacity_liters || 0,
        totalProduksiHariIni: prodToday,
        totalPenjualanHariIni: salesTodayStat.qty,
        selisihHariIni: prodToday - salesTodayStat.qty,
        pendapatanTunaiHariIni: salesTodayStat.tunai,
        pendapatanHutangHariIni: salesTodayStat.hutang,
        totalProduksiBulanIni: prodMonth,
        totalPenjualanBulanIni: salesMonthStat.qty,
        pendapatanTunaiBulanIni: salesMonthStat.tunai,
        pendapatanHutangBulanIni: salesMonthStat.hutang,
        pasokanLiterHariIni: tankToday,
        pasokanLiterBulanIni: tankMonth,
        biayaPasokanBulanIni: tankCostMonth,
      };

      set({ data, loading: false });
    } catch (err) {
      set({ data: ZERO, loading: false, error: (err as Error).message });
    }
  },
}));
