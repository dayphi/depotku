/**
 * Range tanggal helper untuk laporan / filter.
 */

import {
  startOfDay,
  endOfDay,
  startOfMonth,
  endOfMonth,
  subDays,
  addDays,
} from 'date-fns';

export function todayRange(): [Date, Date] {
  const now = new Date();
  return [startOfDay(now), endOfDay(now)];
}

export function dayRange(date: Date): [Date, Date] {
  return [startOfDay(date), endOfDay(date)];
}

export function monthRange(date: Date): [Date, Date] {
  return [startOfMonth(date), endOfMonth(date)];
}

export function lastNDaysRange(n: number): [Date, Date] {
  const end = new Date();
  const start = subDays(startOfDay(end), n - 1);
  return [start, endOfDay(end)];
}

export function tomorrow(date = new Date()) {
  return addDays(date, 1);
}
