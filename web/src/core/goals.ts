import { daysBetween } from "./dates";
import type { Goal, ISODate, NumberGoal } from "./types";

export function goalAmount(goal: NumberGoal): number {
  // Adding many small decimals (0.1 + 0.2) drifts, so round away the noise.
  const sum = Object.values(goal.log).reduce((a, b) => a + b, 0);
  return Math.round(sum * 1000) / 1000;
}

/** 0–1 */
export function goalProgress(goal: Goal): number {
  if (goal.kind === "number") return Math.min(1, Math.max(0, goalAmount(goal) / goal.target));
  if (goal.steps.length === 0) return 0;
  return goal.steps.filter((s) => s.doneOn).length / goal.steps.length;
}

export interface Pace {
  /** Days left, today included. Zero or less when the due date has passed. */
  daysLeft: number;
  /** What today needs to stay on course, worked out from this morning's total. */
  perDay: number;
  today: number;
}

export function goalPace(goal: NumberGoal, today: ISODate): Pace {
  const daysLeft = daysBetween(today, goal.dueDate) + 1;
  const doneToday = goal.log[today] ?? 0;
  const leftThisMorning = Math.max(0, goal.target - (goalAmount(goal) - doneToday));
  return {
    daysLeft,
    perDay: daysLeft > 0 ? leftThisMorning / daysLeft : leftThisMorning,
    today: doneToday,
  };
}
