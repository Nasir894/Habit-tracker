import { blockMinutes, blocksOn } from "./blocks";
import { toMinutes } from "./dates";
import { activeHabits, recentDays, summarizeDay } from "./habits";
import type { AppData, Block, ISODate } from "./types";

/** Everything a group ever sees about one day. No names of habits, blocks or goals. */
export interface DayTotals {
  date: ISODate;
  /** Minutes set aside in time blocks. */
  planned: number;
  /** Minutes of those blocks that were kept. */
  kept: number;
  /** Finished no-phone minutes. */
  focus: number;
  /** 0–100, or null when no habit counts for the day. */
  habits: number | null;
}

export interface GroupMember {
  id: string;
  name: string;
  /** Can remove others. The person who started the group, or whoever has been in it longest after they leave. */
  owner: boolean;
  days: DayTotals[];
}

export interface GroupView {
  name: string;
  code: string;
  /** The member who asked. */
  me: string;
  members: GroupMember[];
}

/** Covers this month and this week, whichever starts earlier. */
export const SHARED_DAYS = 37;
export const MAX_MEMBERS = 30;

/** Sleep would hand seven free hours a day to whoever plans it, so blocks with the bed icon do not count. */
export function countsForGroup(block: Block): boolean {
  return block.icon !== "Bed";
}

/** Minutes covered by blocks that start on one day. Overlapping blocks count once. */
export function coveredMinutes(blocks: Block[]): number {
  let total = 0;
  let end = 0;
  const spans = blocks
    .map((b) => ({ from: toMinutes(b.start), to: toMinutes(b.start) + blockMinutes(b) }))
    .sort((a, b) => a.from - b.from);
  for (const span of spans) {
    total += Math.max(0, span.to - Math.max(span.from, end));
    end = Math.max(end, span.to);
  }
  return Math.min(total, 1440);
}

type Shared = Pick<AppData, "habits" | "entries" | "blocks" | "keptBlocks" | "focusMinutes">;

export function dayTotals(data: Shared, date: ISODate, today: ISODate): DayTotals {
  const blocks = blocksOn(data.blocks, date).filter(countsForGroup);
  const kept = data.keptBlocks[date] ?? [];
  const day = summarizeDay(activeHabits(data.habits), data.entries, date);
  // Same rule as everywhere else: today only counts once something is logged.
  const open = day.score === null || (date === today && day.logged === 0);
  return {
    date,
    planned: coveredMinutes(blocks),
    kept: coveredMinutes(blocks.filter((b) => kept.includes(b.id))),
    focus: Math.min(1440, Math.round(data.focusMinutes[date] ?? 0)),
    habits: open ? null : Math.round(day.score! * 100),
  };
}

export function sharedDays(data: Shared, today: ISODate): DayTotals[] {
  return recentDays(today, SHARED_DAYS).map((date) => dayTotals(data, date, today));
}

export type Metric = "time" | "focus" | "habits";

export interface BoardRow {
  member: GroupMember;
  /** Minutes, or percent for habits. Null when there is nothing to show yet. */
  value: number | null;
  /** Minutes set aside, for the time board. */
  planned: number;
  /** Equal scores share a place. Null for people with no score yet. */
  rank: number | null;
}

export function leaderboard(members: GroupMember[], metric: Metric, from: ISODate, to: ISODate): BoardRow[] {
  const rows = members.map((member) => {
    const days = member.days.filter((d) => d.date >= from && d.date <= to);
    const add = (pick: (d: DayTotals) => number) => days.reduce((sum, d) => sum + pick(d), 0);
    const scores = days.flatMap((d) => (d.habits === null ? [] : [d.habits]));
    const value =
      metric === "time"
        ? add((d) => d.kept)
        : metric === "focus"
          ? add((d) => d.focus)
          : scores.length > 0
            ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
            : null;
    return { member, value, planned: add((d) => d.planned) };
  });
  rows.sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.member.name.localeCompare(b.member.name));
  return rows.map((row) => ({
    ...row,
    rank: row.value ? 1 + rows.filter((other) => (other.value ?? 0) > row.value!).length : null,
  }));
}
