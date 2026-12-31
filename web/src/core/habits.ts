import { addDays, eachDay, maxDate, minDate, toMinutes, weekdayOf } from "./dates";
import type { ClockTime, DayStatus, Entry, Habit, ISODate, WindowHabit } from "./types";

const NOON = 720;

/**
 * Puts a clock time on the same scale as an evening window, so 12:20 AM comes
 * after 11:30 PM. Morning and daytime windows are left alone.
 */
export function windowMinutes(habit: Pick<WindowHabit, "start">, time: ClockTime): number {
  const minutes = toMinutes(time);
  return toMinutes(habit.start) >= NOON && minutes < NOON ? minutes + 1440 : minutes;
}

export function windowBounds(habit: Pick<WindowHabit, "start" | "end">): [number, number] {
  const start = toMinutes(habit.start);
  const end = windowMinutes(habit, habit.end);
  return [start, end < start ? end + 1440 : end];
}

/** Minutes outside the window: negative when early, positive when late, 0 inside. */
export function windowOffset(habit: WindowHabit, time: ClockTime): number {
  const [start, end] = windowBounds(habit);
  const at = windowMinutes(habit, time);
  if (at < start) return at - start;
  if (at > end) return at - end;
  return 0;
}

export function isPlanned(habit: Habit, date: ISODate): boolean {
  return date >= habit.startDate && habit.days.includes(weekdayOf(date));
}

export function isLogged(habit: Habit, entry: Entry | undefined): boolean {
  if (!entry) return false;
  switch (habit.kind) {
    case "window":
      return entry.time !== undefined;
    case "check":
      return habit.parts.length > 0
        ? habit.parts.some((part) => entry.parts?.includes(part))
        : entry.done !== undefined;
    case "avoid":
      return habit.limitMinutes === null ? entry.clean !== undefined : entry.minutes !== undefined;
  }
}

/** How much of the day's habit was done, from 0 to 1. */
export function scoreOf(habit: Habit, entry: Entry | undefined): number {
  if (!entry || !isLogged(habit, entry)) return 0;
  switch (habit.kind) {
    case "window": {
      const offset = windowOffset(habit, entry.time!);
      return offset === 0 || (offset < 0 && habit.earlyCounts) ? 1 : 0;
    }
    case "check":
      if (habit.parts.length === 0) return entry.done ? 1 : 0;
      return habit.parts.filter((p) => entry.parts?.includes(p)).length / habit.parts.length;
    case "avoid":
      if (habit.limitMinutes === null) return entry.clean ? 1 : 0;
      return entry.minutes! <= habit.limitMinutes ? 1 : 0;
  }
}

export function statusOf(habit: Habit, entry: Entry | undefined, date: ISODate): DayStatus {
  if (!isPlanned(habit, date)) return "off";
  if (!isLogged(habit, entry)) return "open";
  const score = scoreOf(habit, entry);
  return score >= 1 ? "done" : score > 0 ? "partial" : "missed";
}

type HabitEntries = Record<ISODate, Entry> | undefined;

/** How many units one full day is worth: 5 for five prayers, otherwise 1. */
export function unitsPerDay(habit: Habit): number {
  return habit.kind === "check" && habit.parts.length > 0 ? habit.parts.length : 1;
}

/** The word for one unit in progress text, such as "nights" or "prayers". */
export function unitName(habit: Habit, count: number): string {
  let plural = "days";
  if (habit.kind === "window" && toMinutes(habit.start) >= 18 * 60) plural = "nights";
  if (unitsPerDay(habit) > 1) plural = (habit as { partUnit?: string }).partUnit || "check-ins";
  return count === 1 && plural.endsWith("s") ? plural.slice(0, -1) : plural;
}

export interface Tally {
  /** Units done. */
  done: number;
  /** Units planned over the days that count so far. */
  possible: number;
  /** Units planned over the whole range, future days included. */
  planned: number;
  /** 0–100, or null when no day counts yet. */
  percent: number | null;
}

/**
 * Adds up a habit over a range. Past days with nothing logged count as missed.
 * Today only counts once it is logged, so the rate does not drop every morning.
 */
export function tally(
  habit: Habit,
  entries: HabitEntries,
  start: ISODate,
  end: ISODate,
  today: ISODate,
): Tally {
  const units = unitsPerDay(habit);
  let done = 0;
  let possible = 0;
  let planned = 0;
  for (const date of eachDay(maxDate(start, habit.startDate), end)) {
    if (!isPlanned(habit, date)) continue;
    planned += units;
    if (date > today) continue;
    const entry = entries?.[date];
    if (date === today && !isLogged(habit, entry)) continue;
    possible += units;
    done += Math.round(scoreOf(habit, entry) * units);
  }
  return { done, possible, planned, percent: possible === 0 ? null : (done / possible) * 100 };
}

export interface Streaks {
  current: number;
  best: number;
}

/** Planned days in a row that were fully done. Days off are skipped, not broken. */
export function streaks(
  habit: Habit,
  entries: HabitEntries,
  today: ISODate,
  from: ISODate = habit.startDate,
): Streaks {
  let run = 0;
  let best = 0;
  for (const date of eachDay(maxDate(from, habit.startDate), today)) {
    const status = statusOf(habit, entries?.[date], date);
    if (status === "off") continue;
    if (status === "done") {
      run += 1;
      best = Math.max(best, run);
    } else if (!(date === today && status !== "missed")) {
      // Today can still be finished, so an open or half-done today keeps the run.
      run = 0;
    }
  }
  return { current: run, best };
}

export function activeHabits(habits: Habit[]): Habit[] {
  return habits.filter((h) => !h.archived);
}

export interface DaySummary {
  planned: number;
  done: number;
  logged: number;
  /** 0–1 across all planned habits, or null when nothing is planned. */
  score: number | null;
}

export function summarizeDay(
  habits: Habit[],
  entries: Record<string, Record<ISODate, Entry>>,
  date: ISODate,
): DaySummary {
  let planned = 0;
  let done = 0;
  let logged = 0;
  let sum = 0;
  for (const habit of habits) {
    if (!isPlanned(habit, date)) continue;
    const entry = entries[habit.id]?.[date];
    planned += 1;
    const score = scoreOf(habit, entry);
    sum += score;
    if (score >= 1) done += 1;
    if (isLogged(habit, entry)) logged += 1;
  }
  return { planned, done, logged, score: planned === 0 ? null : sum / planned };
}

/** The share of a day's habits that makes it a good day. */
export const GOOD_DAY = 0.7;

/** Allows for rounding, since 0.1 + 0.6 is a hair under 0.7. */
export function isGoodDay(score: number): boolean {
  return score > GOOD_DAY - 1e-9;
}

export interface YearSummary {
  /** Habits fully done, added up over every day. */
  kept: number;
  good: number;
  /** Days with every planned habit done. */
  full: number;
  /** Good days in a row, up to today or the end of the year. */
  run: number;
  best: number;
}

/** How a year is going. Days with nothing planned are skipped, and today cannot break a run. */
export function summarizeYear(
  habits: Habit[],
  entries: Record<string, Record<ISODate, Entry>>,
  year: number,
  today: ISODate,
): YearSummary {
  const sum: YearSummary = { kept: 0, good: 0, full: 0, run: 0, best: 0 };
  for (const date of eachDay(`${year}-01-01`, minDate(today, `${year}-12-31`))) {
    const day = summarizeDay(habits, entries, date);
    if (day.score === null) continue;
    sum.kept += day.done;
    if (day.done === day.planned) sum.full += 1;
    if (isGoodDay(day.score)) {
      sum.good += 1;
      sum.run += 1;
      sum.best = Math.max(sum.best, sum.run);
    } else if (date !== today) {
      sum.run = 0;
    }
  }
  return sum;
}

/** The last `count` days ending at `today`, oldest first. */
export function recentDays(today: ISODate, count: number): ISODate[] {
  return eachDay(addDays(today, 1 - count), today);
}

/** The first day anything could have been logged, used to bound history scans. */
export function firstDay(habits: Habit[], today: ISODate): ISODate {
  return habits.reduce((first, h) => minDate(first, h.startDate), today);
}
