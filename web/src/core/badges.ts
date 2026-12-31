import { addDays, eachDay, periodOf } from "./dates";
import { goalProgress } from "./goals";
import { activeHabits, firstDay, isLogged, scoreOf, streaks, summarizeDay, tally } from "./habits";
import type { AppData, ISODate } from "./types";

export interface Badge {
  id: string;
  name: string;
  how: string;
  icon: string;
  goal: number;
}

export const BADGES: Badge[] = [
  { id: "first", name: "Day one", how: "Log your first habit", icon: "Footprints", goal: 1 },
  { id: "perfect-day", name: "Full square", how: "Finish every habit in one day", icon: "CheckSquare", goal: 1 },
  { id: "streak-7", name: "One week straight", how: "Keep one habit 7 days in a row", icon: "Flame", goal: 7 },
  { id: "streak-30", name: "Thirty straight", how: "Keep one habit 30 days in a row", icon: "Fire", goal: 30 },
  { id: "streak-100", name: "One hundred", how: "Keep one habit 100 days in a row", icon: "Mountains", goal: 100 },
  { id: "perfect-7", name: "Full week", how: "Finish every habit 7 days in a row", icon: "Rows", goal: 7 },
  { id: "bed-30", name: "Early nights", how: "Get 30 nights inside your bedtime window", icon: "MoonStars", goal: 30 },
  { id: "clean-50", name: "Off the feed", how: "Get 50 days of staying away", icon: "DeviceMobileSlash", goal: 50 },
  { id: "month-70", name: "Seventy percent", how: "End a month at 70% or more on every habit", icon: "CalendarCheck", goal: 1 },
  { id: "focus-10h", name: "Ten quiet hours", how: "Finish 10 hours of focus sessions", icon: "Timer", goal: 600 },
  { id: "goal", name: "Goal reached", how: "Finish one of your big goals", icon: "Flag", goal: 1 },
  { id: "reward", name: "Well earned", how: "Claim your first reward", icon: "Gift", goal: 1 },
];

/** How far along each badge is, capped at its goal. */
export function badgeProgress(data: AppData, today: ISODate): Record<string, number> {
  const habits = activeHabits(data.habits);
  const from = firstDay(habits, today);

  let logged = 0;
  let bestStreak = 0;
  let nights = 0;
  let clean = 0;
  for (const habit of habits) {
    const entries = data.entries[habit.id];
    bestStreak = Math.max(bestStreak, streaks(habit, entries, today).best);
    for (const [date, entry] of Object.entries(entries ?? {})) {
      if (date > today) continue;
      if (isLogged(habit, entry)) logged += 1;
      if (scoreOf(habit, entry) < 1) continue;
      if (habit.kind === "window" && habit.start >= "18:00") nights += 1;
      if (habit.kind === "avoid") clean += 1;
    }
  }

  let perfectRun = 0;
  let bestPerfectRun = 0;
  for (const date of eachDay(from, today)) {
    const day = summarizeDay(habits, data.entries, date);
    if (day.planned === 0) continue;
    if (day.done === day.planned) bestPerfectRun = Math.max(bestPerfectRun, ++perfectRun);
    else if (date !== today) perfectRun = 0;
  }

  // Only whole months that are over count, so a good first of the month is not enough.
  let strongMonths = 0;
  for (let month = periodOf(from, "month"); month.end < today; month = periodOf(addDays(month.end, 1), "month")) {
    const running = habits.filter((h) => h.startDate <= month.start);
    const strong = running.every(
      (h) => (tally(h, data.entries[h.id], month.start, month.end, today).percent ?? 0) >= 70,
    );
    if (running.length > 0 && strong) strongMonths += 1;
  }

  const raw: Record<string, number> = {
    first: logged,
    "perfect-day": bestPerfectRun,
    "streak-7": bestStreak,
    "streak-30": bestStreak,
    "streak-100": bestStreak,
    "perfect-7": bestPerfectRun,
    "bed-30": nights,
    "clean-50": clean,
    "month-70": strongMonths,
    "focus-10h": Object.values(data.focusMinutes).reduce((a, b) => a + b, 0),
    goal: data.goals.filter((g) => goalProgress(g) >= 1).length,
    reward: data.rewards.filter((r) => Object.keys(r.claims).length > 0).length,
  };
  return Object.fromEntries(BADGES.map((b) => [b.id, Math.min(b.goal, raw[b.id])]));
}
