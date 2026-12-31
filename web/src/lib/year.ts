import type { ISODate } from "@/core/types";

export const FIRST_YEAR = 2027;

/** The year in focus: 2027, or the current one once 2027 is over. */
export function trackerYear(today: ISODate): number {
  return Math.max(FIRST_YEAR, Number(today.slice(0, 4)));
}
