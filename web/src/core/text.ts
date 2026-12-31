import { daysBetween, formatDate, formatDuration, formatTime, weekdayOrder } from "./dates";
import { goalProgress } from "./goals";
import { windowOffset } from "./habits";
import type { Entry, Goal, Habit, ISODate, Weekday } from "./types";

/** Wording that the web and the mobile app share. */

export const FIRST_YEAR = 2027;

/** The year in focus: 2027, or the current one once 2027 is over. */
export function trackerYear(today: ISODate): number {
  return Math.max(FIRST_YEAR, Number(today.slice(0, 4)));
}

/** 3 -> "3", 2.345 -> "2.3". Rounds up small needs so "0" is never shown for work left. */
export function formatAmount(value: number): string {
  if (value > 0 && value < 0.1) return "0.1";
  return new Intl.NumberFormat("en-GB", { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
}

export function describeHabit(habit: Habit): string {
  switch (habit.kind) {
    case "window":
      return `${formatTime(habit.start)} to ${formatTime(habit.end)}`;
    case "check":
      return habit.parts.length > 0 ? `${habit.parts.length} times a day` : "Once a day";
    case "avoid":
      return habit.limitMinutes === null ? "None at all" : `Up to ${formatDuration(habit.limitMinutes)}`;
  }
}

/** What to say about the logged day, for habits whose controls do not already show it. */
export function resultText(habit: Habit, entry: Entry | undefined): string | null {
  if (habit.kind === "window" && entry?.time) {
    const offset = windowOffset(habit, entry.time);
    if (offset === 0) return "On time";
    return `${formatDuration(Math.abs(offset))} ${offset > 0 ? "late" : "early"}`;
  }
  if (habit.kind === "check" && habit.parts.length > 0) {
    return `${habit.parts.filter((p) => entry?.parts?.includes(p)).length} of ${habit.parts.length} done`;
  }
  if (habit.kind === "avoid" && habit.limitMinutes !== null && entry?.minutes !== undefined) {
    const left = habit.limitMinutes - entry.minutes;
    return left >= 0 ? `${formatDuration(left)} left` : `${formatDuration(-left)} over`;
  }
  return null;
}

/** 2027-01-03 is a Sunday, so weekday n falls on day 3 + n. */
export function weekdayName(day: Weekday, style: "short" | "long" = "short"): string {
  return formatDate(`2027-01-0${3 + day}`, { weekday: style });
}

/** "Every day", "Weekdays" or "Mon, Wed, Fri" */
export function describeDays(days: Weekday[], weekStartsOn: Weekday): string {
  if (days.length === 7) return "Every day";
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return "Weekdays";
  if (days.length === 2 && days.includes(0) && days.includes(6)) return "Weekends";
  return weekdayOrder(weekStartsOn)
    .filter((d) => days.includes(d))
    .map((d) => weekdayName(d))
    .join(", ");
}

export function describeDay(date: ISODate, today: ISODate): string {
  const offset = daysBetween(today, date);
  const near = offset === 0 ? "Today" : offset === -1 ? "Yesterday" : offset === 1 ? "Tomorrow" : null;
  const toStart = daysBetween(date, `${FIRST_YEAR}-01-01`);
  const place =
    toStart > 0
      ? `${toStart} ${toStart === 1 ? "day" : "days"} until ${FIRST_YEAR}`
      : `Day ${daysBetween(`${date.slice(0, 4)}-01-01`, date) + 1} of ${date.slice(0, 4)}`;
  return near ? `${near}. ${place}.` : `${place}.`;
}

export function dueText(goal: Goal, today: ISODate): string {
  const left = daysBetween(today, goal.dueDate);
  const due = formatDate(goal.dueDate, { day: "numeric", month: "short", year: "numeric" });
  if (goalProgress(goal) >= 1) return "Done";
  if (left < 0) return `Was due ${due}`;
  if (left === 0) return "Due today";
  return `By ${due}, ${left} ${left === 1 ? "day" : "days"} left`;
}
