import { z } from "zod";
import { isISODate } from "./dates";
import { DEFAULT_SETTINGS } from "./presets";
import { HABIT_COLORS, type AppData } from "./types";

const isoDate = z.string().refine(isISODate, "Not a valid date");
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Not a valid time");
const weekday = z.union([
  z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6),
]);
const color = z.enum(HABIT_COLORS);
const text = z.string().min(1).max(200);
const id = z.string().min(1).max(100);

const habitBase = {
  id,
  name: text,
  icon: text,
  color,
  days: z.array(weekday).min(1),
  target: z.number().min(1).max(100),
  startDate: isoDate,
  archived: z.boolean().optional(),
};

const habit = z.discriminatedUnion("kind", [
  z.object({ ...habitBase, kind: z.literal("window"), start: clock, end: clock, earlyCounts: z.boolean() }),
  z.object({ ...habitBase, kind: z.literal("check"), parts: z.array(text).max(20), partUnit: z.string().max(40).optional() }),
  z.object({ ...habitBase, kind: z.literal("avoid"), limitMinutes: z.number().min(1).max(1440).nullable() }),
]);

const entry = z.object({
  time: clock.optional(),
  done: z.boolean().optional(),
  parts: z.array(text).optional(),
  clean: z.boolean().optional(),
  minutes: z.number().min(0).max(1440).optional(),
});

const goalBase = { id, title: text, icon: text, color, startDate: isoDate, dueDate: isoDate };

const goal = z.discriminatedUnion("kind", [
  z.object({ ...goalBase, kind: z.literal("number"), target: z.number().positive(), unit: z.string().max(40), log: z.record(isoDate, z.number()) }),
  z.object({ ...goalBase, kind: z.literal("steps"), steps: z.array(z.object({ id, title: text, doneOn: isoDate.optional() })) }),
]);

const reward = z.object({
  id,
  title: text,
  icon: text,
  habitId: id,
  rule: z.discriminatedUnion("type", [
    z.object({ type: z.literal("rate"), percent: z.number().min(1).max(100), period: z.enum(["week", "month", "year"]) }),
    z.object({ type: z.literal("streak"), length: z.number().int().min(1).max(366) }),
  ]),
  repeats: z.boolean(),
  createdOn: isoDate,
  claims: z.record(z.string(), isoDate),
});

export const appDataSchema: z.ZodType<AppData> = z.object({
  ready: z.boolean(),
  habits: z.array(habit),
  entries: z.record(z.string(), z.record(isoDate, entry)),
  blocks: z.array(
    z.object({ id, title: text, icon: text, color, start: clock, end: clock, days: z.array(weekday), date: isoDate.optional() }),
  ),
  keptBlocks: z.record(isoDate, z.array(id)),
  dayGoals: z.record(isoDate, z.array(z.object({ id, title: text, done: z.boolean() }))),
  goals: z.array(goal),
  rewards: z.array(reward),
  focus: z
    .object({ title: text, minutes: z.number().positive(), endsAt: z.number(), blockId: id.optional(), date: isoDate })
    .nullable(),
  focusMinutes: z.record(isoDate, z.number()),
  badges: z.record(z.string(), isoDate),
  // Backups from before groups existed do not have this.
  groups: z.array(z.object({ token: text, memberId: id, group: text, name: text })).default([]),
  settings: z.object({ dayEndsAt: z.number().int().min(0).max(5), weekStartsOn: weekday }),
});

export const BACKUP_APP = "habit-tracker-2027";
export const DATA_VERSION = 1;

const backupSchema = z.object({
  app: z.literal(BACKUP_APP),
  version: z.literal(DATA_VERSION),
  exportedAt: z.string(),
  data: appDataSchema,
});

export function emptyData(): AppData {
  return {
    ready: false,
    habits: [],
    entries: {},
    blocks: [],
    keptBlocks: {},
    dayGoals: {},
    goals: [],
    rewards: [],
    focus: null,
    focusMinutes: {},
    badges: {},
    groups: [],
    settings: DEFAULT_SETTINGS,
  };
}

export function makeBackup(data: AppData, now: Date): string {
  return JSON.stringify(
    { app: BACKUP_APP, version: DATA_VERSION, exportedAt: now.toISOString(), data },
    null,
    2,
  );
}

export type BackupResult = { ok: true; data: AppData } | { ok: false; error: string };

export function readBackup(json: string): BackupResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: "This file is not a habit tracker backup." };
  }
  if (typeof raw !== "object" || raw === null || (raw as { app?: unknown }).app !== BACKUP_APP) {
    return { ok: false, error: "This file is not a habit tracker backup." };
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "This backup is damaged, so nothing was changed." };
  }
  return { ok: true, data: parsed.data.data };
}
