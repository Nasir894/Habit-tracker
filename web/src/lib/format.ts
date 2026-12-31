import { unitName, type Tally } from "@/core/habits";
import type { Habit } from "@/core/types";

/** 3 -> "3", 2.345 -> "2.3". Rounds up small needs so "0" is never shown for work left. */
export function formatAmount(value: number): string {
  if (value > 0 && value < 0.1) return "0.1";
  return new Intl.NumberFormat("en-GB", { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
}

export function percentText(t: Tally): string {
  return t.percent === null ? "–" : `${Math.round(t.percent)}%`;
}

export function countText(habit: Habit, t: Tally): string {
  return t.possible === 0 ? "Nothing to count yet" : `${t.done} of ${t.possible} ${unitName(habit, t.possible)}`;
}
