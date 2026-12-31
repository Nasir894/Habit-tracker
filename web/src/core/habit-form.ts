import { EVERY_DAY } from "./presets";
import type { Habit, HabitKind, ISODate } from "./types";

/** Every field of every kind, so switching kinds never loses what was typed. */
export interface HabitFields {
  kind: HabitKind;
  name: string;
  icon: string;
  color: Habit["color"];
  days: Habit["days"];
  target: number;
  startDate: ISODate;
  start: string;
  end: string;
  earlyCounts: boolean;
  parts: string[];
  partUnit: string;
  hasLimit: boolean;
  /** Text as typed, so the field can be empty while editing. */
  limit: string;
}

type HabitLike = Omit<Partial<Habit>, "kind"> & Pick<Habit, "kind">;

export function toFields(habit: HabitLike | null, today: ISODate): HabitFields {
  const window = habit?.kind === "window" ? (habit as Partial<Extract<Habit, { kind: "window" }>>) : null;
  const check = habit?.kind === "check" ? (habit as Partial<Extract<Habit, { kind: "check" }>>) : null;
  const avoid = habit?.kind === "avoid" ? (habit as Partial<Extract<Habit, { kind: "avoid" }>>) : null;
  return {
    kind: habit?.kind ?? "check",
    name: habit?.name ?? "",
    icon: habit?.icon ?? "Star",
    color: habit?.color ?? "blue",
    days: habit?.days ?? EVERY_DAY,
    target: habit?.target ?? 70,
    startDate: habit?.startDate ?? today,
    start: window?.start ?? "23:30",
    end: window?.end ?? "00:00",
    earlyCounts: window?.earlyCounts ?? false,
    parts: check?.parts ?? [],
    partUnit: check?.partUnit ?? "",
    hasLimit: avoid?.limitMinutes != null,
    limit: String(avoid?.limitMinutes ?? 60),
  };
}

export function toHabit(draft: HabitFields, id: string, archived?: boolean): Habit {
  const base = {
    id,
    name: draft.name.trim(),
    icon: draft.icon,
    color: draft.color,
    days: draft.days,
    target: draft.target,
    startDate: draft.startDate,
    ...(archived ? { archived } : {}),
  };
  if (draft.kind === "window") {
    return { ...base, kind: "window", start: draft.start, end: draft.end, earlyCounts: draft.earlyCounts };
  }
  if (draft.kind === "avoid") {
    return { ...base, kind: "avoid", limitMinutes: draft.hasLimit ? Number(draft.limit) : null };
  }
  const parts = [...new Set(draft.parts.map((p) => p.trim()).filter(Boolean))];
  return { ...base, kind: "check", parts, ...(draft.partUnit && parts.length > 0 ? { partUnit: draft.partUnit } : {}) };
}

export const KIND_HINTS: Record<HabitKind, string> = {
  check: "Tick it off when you have done it.",
  window: "Log the time. It counts when it falls inside your window.",
  avoid: "Mark the day clean, or keep it under a daily limit.",
};
