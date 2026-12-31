import { isISODate } from "@core/dates";
import type { ClockTime, ISODate } from "@core/types";

export function pickTime(value: ClockTime | undefined, onPick: (time: ClockTime) => void) {
  const typed = window.prompt("Time, such as 23:45", value ?? "");
  if (typed && /^([01]\d|2[0-3]):[0-5]\d$/.test(typed)) onPick(typed);
}

export function pickDate(value: ISODate, onPick: (date: ISODate) => void) {
  const typed = window.prompt("Date, such as 2027-01-31", value);
  if (isISODate(typed)) onPick(typed);
}
