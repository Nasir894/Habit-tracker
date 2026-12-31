import { formatDuration, formatTime, toMinutes } from "@core/dates";
import { describeDays } from "@core/text";
import type { AvoidHabit, Block, ClockTime, Entry, FocusSession, Habit, ISODate, Settings, Weekday } from "@core/types";

/** Screen time and blocking on this phone. Plain TypeScript, no React and nothing native. */

export const FEEDS = [
  { id: "instagram", name: "Instagram Reels", app: "com.instagram.android", icon: "InstagramLogo" },
  { id: "youtube", name: "YouTube Shorts", app: "com.google.android.youtube", icon: "YoutubeLogo" },
  { id: "facebook", name: "Facebook Reels", app: "com.facebook.katana", icon: "FacebookLogo" },
] as const;

export type RuleTarget = "apps" | "feeds" | "phone";

export type RuleWhen =
  | { type: "always" }
  | { type: "limit"; minutes: number }
  | { type: "hours"; start: ClockTime; end: ClockTime; days: Weekday[] }
  /** During some of the person's own time blocks. */
  | { type: "blocks"; ids: string[] }
  /** Started by hand, over by itself. Epoch milliseconds. */
  | { type: "until"; at: number };

export interface Rule {
  id: string;
  on: boolean;
  target: RuleTarget;
  /** Package names, or feed ids. Empty for the whole phone. */
  items: string[];
  when: RuleWhen;
  /** No breaks, and no changes while it is blocking. */
  strict: boolean;
}

/** Where a habit gets its numbers from, instead of being filled in by hand. */
export type Link = LinkSource & {
  /** The day it was switched on. Earlier days keep what was filled in by hand. */
  since: ISODate;
};
export type LinkSource = { from: "all" } | { from: "apps"; apps: string[] } | { from: "feeds" };

export interface DayUsage {
  /** Minutes on the screen, all apps together. */
  minutes: number;
  unlocks: number;
  /** Package name -> minutes. */
  apps: Record<string, number>;
  /** Feed id -> minutes, or null when the blocker was off that day and saw nothing. */
  feeds: Record<string, number> | null;
}

export interface PhoneData {
  rules: Rule[];
  /** Apps that stay open while the whole phone is blocked. Null until the first look at the phone. */
  allowed: string[] | null;
  /** Habit id -> link. */
  links: Record<string, Link>;
  usage: Record<ISODate, DayUsage>;
  /** Block the whole phone while a focus timer runs. */
  focusBlocks: boolean;
  appearance: "system" | "light" | "dark";
}

export function emptyPhone(): PhoneData {
  return { rules: [], allowed: null, links: {}, usage: {}, focusBlocks: true, appearance: "system" };
}

/** The rule that blocks the phone during time blocks picked in the block form. */
export const BLOCKS_RULE = "time-blocks";
export const FOCUS_RULE = "focus";

// Settings for the native blocker

interface NativeRule {
  id: string;
  name: string;
  target: RuleTarget;
  items: string[];
  strict: boolean;
  limitMinutes?: number;
  windows?: { start: number; end: number; days: Weekday[]; date?: ISODate }[];
  until?: number;
}

export interface NativeConfig {
  dayEndsAt: number;
  allowed: string[];
  rules: NativeRule[];
}

function nativeWhen(when: RuleWhen, blocks: Block[]): Pick<NativeRule, "limitMinutes" | "windows" | "until"> {
  switch (when.type) {
    case "always":
      return {};
    case "limit":
      return { limitMinutes: when.minutes };
    case "until":
      return { until: when.at };
    case "hours":
      return { windows: [{ start: toMinutes(when.start), end: toMinutes(when.end), days: when.days }] };
    case "blocks":
      return {
        windows: blocks
          .filter((b) => when.ids.includes(b.id))
          .map((b) => ({ start: toMinutes(b.start), end: toMinutes(b.end), days: b.days, ...(b.date ? { date: b.date } : {}) })),
      };
  }
}

export function nativeConfig(
  phone: Pick<PhoneData, "rules" | "allowed" | "focusBlocks">,
  data: { blocks: Block[]; focus: FocusSession | null; settings: Settings },
): NativeConfig {
  const rules: NativeRule[] = phone.rules
    .filter((rule) => rule.on)
    .map((rule) => ({
      id: rule.id,
      name: describeWhen(rule.when, data.blocks, data.settings.weekStartsOn),
      target: rule.target,
      items: rule.items,
      strict: rule.strict,
      ...nativeWhen(rule.when, data.blocks),
    }));
  if (data.focus && phone.focusBlocks) {
    rules.push({ id: FOCUS_RULE, name: data.focus.title, target: "phone", items: [], strict: false, until: data.focus.endsAt });
  }
  return { dayEndsAt: data.settings.dayEndsAt, allowed: phone.allowed ?? [], rules };
}

// Wording

export function describeWhen(when: RuleWhen, blocks: Block[], weekStartsOn: Weekday): string {
  switch (when.type) {
    case "always":
      return "All the time";
    case "limit":
      return `After ${formatDuration(when.minutes)} a day`;
    case "hours": {
      const days = describeDays(when.days, weekStartsOn);
      return `${formatTime(when.start)} to ${formatTime(when.end)}, ${days.replace(/^(Every|Week)/, (d) => d.toLowerCase())}`;
    }
    case "blocks": {
      const names = blocks.filter((b) => when.ids.includes(b.id)).map((b) => b.title);
      return names.length === 0 ? "During time blocks, none picked" : `During ${names.join(", ")}`;
    }
    case "until":
      return "Started by hand";
  }
}

export function describeTarget(rule: Pick<Rule, "target" | "items">, appName: (id: string) => string): string {
  if (rule.target === "phone") return "Whole phone";
  if (rule.target === "feeds") {
    if (rule.items.length === FEEDS.length) return "Reels and Shorts";
    return FEEDS.filter((f) => rule.items.includes(f.id)).map((f) => f.name).join(", ");
  }
  const names = rule.items.map(appName);
  return names.length <= 3 ? names.join(", ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}

/** What is wrong with a rule that is being written, or null when it can be saved. */
export function ruleProblem(rule: Pick<Rule, "target" | "items" | "when">): string | null {
  if (rule.target === "apps" && rule.items.length === 0) return "Pick at least one app.";
  if (rule.target === "feeds" && rule.items.length === 0) return "Pick at least one of them.";
  const { when } = rule;
  if (when.type === "limit" && !(Number.isInteger(when.minutes) && when.minutes >= 1 && when.minutes <= 1440)) {
    return "Enter minutes from 1 to 1440.";
  }
  if (when.type === "hours" && when.days.length === 0) return "Pick at least one day.";
  if (when.type === "blocks" && when.ids.length === 0) return "Pick at least one time block.";
  return null;
}

/** Rules started by hand are thrown away once they are over. */
export function withoutFinished(rules: Rule[], now: number): Rule[] {
  const left = rules.filter((r) => r.when.type !== "until" || r.when.at > now);
  return left.length === rules.length ? rules : left;
}

/** Adds or removes one time block from the rule that blocks the phone during time blocks. */
export function setBlockedDuring(rules: Rule[], blockId: string, blocked: boolean): Rule[] {
  const rule = rules.find((r) => r.id === BLOCKS_RULE);
  const ids = rule?.when.type === "blocks" ? rule.when.ids.filter((id) => id !== blockId) : [];
  if (blocked) ids.push(blockId);
  const rest = rules.filter((r) => r.id !== BLOCKS_RULE);
  if (ids.length === 0) return rest;
  const next: Rule = { id: BLOCKS_RULE, on: true, target: "phone", items: [], strict: rule?.strict ?? false, when: { type: "blocks", ids } };
  return [...rest, next];
}

export function isBlockedDuring(rules: Rule[], blockId: string): boolean {
  return rules.some((r) => r.on && r.id === BLOCKS_RULE && r.when.type === "blocks" && r.when.ids.includes(blockId));
}

// Screen time

/** When each of `dates` starts, and when the last one ends, in epoch milliseconds. */
export function dayBounds(dates: ISODate[], dayEndsAt: number): number[] {
  const start = (date: ISODate, plus = 0) => {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(y, m - 1, d + plus, dayEndsAt).getTime();
  };
  return [...dates.map((d) => start(d)), start(dates[dates.length - 1], 1)];
}

const KEEP_APPS = 25;

/** One day as the phone reports it, in whole minutes and without the many apps opened for a moment. */
export function toDayUsage(raw: { apps: Record<string, number>; unlocks: number }, feeds: Record<string, number> | null): DayUsage {
  const minutes = (ms: number) => Math.round(ms / 60_000);
  const apps = Object.entries(raw.apps)
    .map(([id, ms]) => [id, minutes(ms)] as const)
    .filter(([, m]) => m > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, KEEP_APPS);
  return {
    minutes: minutes(Object.values(raw.apps).reduce((sum, ms) => sum + ms, 0)),
    unlocks: raw.unlocks,
    apps: Object.fromEntries(apps),
    feeds: feeds && Object.fromEntries(Object.entries(feeds).map(([id, ms]) => [id, minutes(ms)])),
  };
}

/**
 * Takes over fresh numbers. The phone forgets its log after some days, so an older day that comes
 * back smaller than it was keeps what is already saved.
 */
export function mergeUsage(saved: Record<ISODate, DayUsage>, fresh: Record<ISODate, DayUsage>, today: ISODate): Record<ISODate, DayUsage> {
  const next = { ...saved };
  let changed = false;
  for (const [date, day] of Object.entries(fresh)) {
    const old = saved[date];
    if (!old && day.minutes === 0 && !day.feeds) continue;
    if (old && date < today && day.minutes < old.minutes) continue;
    if (JSON.stringify(old) === JSON.stringify(day)) continue;
    next[date] = day;
    changed = true;
  }
  return changed ? next : saved;
}

/** Minutes a link measured on a day, or null when the phone has no numbers for it. */
export function measured(link: LinkSource, day: DayUsage | undefined): number | null {
  if (!day) return null;
  if (link.from === "all") return day.minutes;
  if (link.from === "feeds") return day.feeds && Object.values(day.feeds).reduce((sum, m) => sum + m, 0);
  return link.apps.reduce((sum, id) => sum + (day.apps[id] ?? 0), 0);
}

/**
 * The entry a linked habit gets for a day, or undefined to leave it alone. "None at all" is only
 * called clean once the day is over, but a slip shows at once.
 */
export function linkedEntry(habit: AvoidHabit, link: Link, day: DayUsage | undefined, date: ISODate, today: ISODate): Entry | undefined {
  if (date < link.since || date < habit.startDate) return undefined;
  const minutes = measured(link, day);
  if (minutes === null) return undefined;
  if (habit.limitMinutes !== null) return { minutes: Math.min(1440, minutes) };
  if (minutes > 0) return { clean: false };
  return date < today ? { clean: true } : undefined;
}

/** The link that fits a habit best: Reels and Shorts for "none at all", otherwise all screen time. */
export function suggestedLink(habit: Pick<AvoidHabit, "limitMinutes">): LinkSource {
  return habit.limitMinutes === null ? { from: "feeds" } : { from: "all" };
}

/** Every entry that changes when linked habits take over the phone's numbers. */
export function linkedEntries(
  data: { habits: Habit[]; entries: Record<string, Record<ISODate, Entry>> },
  phone: Pick<PhoneData, "links" | "usage">,
  today: ISODate,
): { habitId: string; date: ISODate; entry: Entry }[] {
  return data.habits.flatMap((habit) => {
    const link = phone.links[habit.id];
    if (!link || habit.kind !== "avoid") return [];
    return Object.keys(phone.usage).flatMap((date) => {
      const entry = linkedEntry(habit, link, phone.usage[date], date, today);
      const now = data.entries[habit.id]?.[date];
      if (!entry || (now?.minutes === entry.minutes && now?.clean === entry.clean)) return [];
      return [{ habitId: habit.id, date, entry }];
    });
  });
}

/** Everyday names for how long something should be blocked, counted from now. */
export const NOW_LENGTHS = [15, 30, 60, 120, 240, 480];
