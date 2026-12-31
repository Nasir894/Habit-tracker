let shift = 0;
const RealDate = Date;

class ShiftedDate extends RealDate {
  constructor(...args: [] | [number | string | Date] | [number, number, ...number[]]) {
    if (args.length === 0) super(RealDate.now() + shift);
    else super(...(args as [number]));
  }
  static now() {
    return RealDate.now() + shift;
  }
}

globalThis.Date = ShiftedDate as DateConstructor;

/** Makes the app think it is this day, at the current time of day. Null goes back to the real date. */
export function pretendToday(day: { year: number; month: number; date: number } | null) {
  shift = 0;
  if (!day) return;
  const now = new RealDate();
  const target = new RealDate(now);
  target.setFullYear(day.year, day.month - 1, day.date);
  shift = target.getTime() - now.getTime();
}
