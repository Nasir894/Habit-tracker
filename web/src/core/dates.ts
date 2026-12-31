import type { ClockTime, ISODate, Period, Weekday } from "./types";

const DAY = 86_400_000;

/** Days are handled at UTC midnight so clock changes can never skip or repeat one. */
function toUTC(date: ISODate): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isISODate(value: string | null | undefined): value is ISODate {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = toUTC(value);
  return Number.isFinite(ms) && fromUTC(ms) === value;
}

/**
 * The day a moment belongs to. With `dayEndsAt` = 3, a check-in at 12:20 AM
 * still counts for the evening before.
 */
export function dayOf(now: Date, dayEndsAt = 0): ISODate {
  const shifted = new Date(now);
  if (now.getHours() < dayEndsAt) shifted.setDate(shifted.getDate() - 1);
  const y = shifted.getFullYear();
  const m = String(shifted.getMonth() + 1).padStart(2, "0");
  const d = String(shifted.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function clockOf(now: Date): ClockTime {
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function addDays(date: ISODate, amount: number): ISODate {
  return fromUTC(toUTC(date) + amount * DAY);
}

export function daysBetween(from: ISODate, to: ISODate): number {
  return Math.round((toUTC(to) - toUTC(from)) / DAY);
}

export function weekdayOf(date: ISODate): Weekday {
  return new Date(toUTC(date)).getUTCDay() as Weekday;
}

/** Every day from `from` to `to`, both included. Empty when `to` is earlier. */
export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let ms = toUTC(from), end = toUTC(to); ms <= end; ms += DAY) out.push(fromUTC(ms));
  return out;
}

export function minDate(a: ISODate, b: ISODate): ISODate {
  return a < b ? a : b;
}

export function maxDate(a: ISODate, b: ISODate): ISODate {
  return a > b ? a : b;
}

export interface Range {
  key: string;
  start: ISODate;
  end: ISODate;
}

export function periodOf(date: ISODate, period: Period, weekStartsOn: Weekday = 1): Range {
  const [y, m] = date.split("-");
  if (period === "year") return { key: y, start: `${y}-01-01`, end: `${y}-12-31` };
  if (period === "month") {
    const last = new Date(Date.UTC(Number(y), Number(m), 0)).getUTCDate();
    return { key: `${y}-${m}`, start: `${y}-${m}-01`, end: `${y}-${m}-${last}` };
  }
  const start = addDays(date, -((weekdayOf(date) - weekStartsOn + 7) % 7));
  return { key: `w${start}`, start, end: addDays(start, 6) };
}

export function weekdayOrder(weekStartsOn: Weekday): Weekday[] {
  return Array.from({ length: 7 }, (_, i) => ((weekStartsOn + i) % 7) as Weekday);
}

/** Minutes since midnight. */
export function toMinutes(time: ClockTime): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function fromMinutes(minutes: number): ClockTime {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

export function formatDate(date: ISODate, options: Intl.DateTimeFormatOptions): string {
  const key = JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
    formatters.set(key, formatter);
  }
  return formatter.format(toUTC(date));
}

/** "23:30" -> "11:30 PM" */
export function formatTime(time: ClockTime): string {
  const minutes = toMinutes(time);
  const h = Math.floor(minutes / 60);
  const m = String(minutes % 60).padStart(2, "0");
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

/** 95 -> "1h 35m" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
