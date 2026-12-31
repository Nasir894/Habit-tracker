import { describe, expect, it } from "vitest";
import type { AvoidHabit, Block } from "@core/types";
import {
  BLOCKS_RULE, dayBounds, describeTarget, describeWhen, emptyPhone, FEEDS, isBlockedDuring, linkedEntries, linkedEntry, measured, mergeUsage,
  nativeConfig, ruleProblem, setBlockedDuring, toDayUsage, withoutFinished, type DayUsage, type Rule,
} from "./phone";
import { readPhone } from "./phone-schema";

const settings = { dayEndsAt: 3, weekStartsOn: 1 as const };
const block: Block = { id: "b1", title: "Deep work", icon: "Laptop", color: "blue", start: "09:00", end: "11:00", days: [1, 2] };
const rule = (over: Partial<Rule> = {}): Rule => ({ id: "r", on: true, target: "apps", items: ["com.tiktok"], when: { type: "always" }, strict: false, ...over });
const day = (over: Partial<DayUsage> = {}): DayUsage => ({ minutes: 90, unlocks: 12, apps: { a: 60, b: 30 }, feeds: { youtube: 5 }, ...over });
const habit = (limitMinutes: number | null): AvoidHabit => ({
  id: "h", kind: "avoid", name: "Less", icon: "Star", color: "red", days: [0, 1, 2, 3, 4, 5, 6], target: 70, startDate: "2027-01-01", limitMinutes,
});

describe("the native settings", () => {
  const data = { blocks: [block], focus: null, settings };

  it("leaves out rules that are switched off", () => {
    expect(nativeConfig({ ...emptyPhone(), rules: [rule({ on: false })] }, data).rules).toEqual([]);
  });

  it("turns hours and time blocks into windows", () => {
    const rules = [
      rule({ id: "night", when: { type: "hours", start: "23:30", end: "06:00", days: [5] } }),
      rule({ id: "work", when: { type: "blocks", ids: ["b1", "gone"] } }),
    ];
    const [night, work] = nativeConfig({ ...emptyPhone(), rules }, data).rules;
    expect(night.windows).toEqual([{ start: 1410, end: 360, days: [5] }]);
    expect(work.windows).toEqual([{ start: 540, end: 660, days: [1, 2] }]);
  });

  it("never turns a rule for deleted time blocks into one that always blocks", () => {
    const [only] = nativeConfig({ ...emptyPhone(), rules: [rule({ when: { type: "blocks", ids: ["gone"] } })] }, data).rules;
    expect(only.windows).toEqual([]);
  });

  it("blocks the phone while a focus timer runs, if wanted", () => {
    const focus = { title: "Study", minutes: 25, endsAt: 1000, date: "2027-01-01" };
    expect(nativeConfig(emptyPhone(), { ...data, focus }).rules).toMatchObject([{ target: "phone", until: 1000, name: "Study" }]);
    expect(nativeConfig({ ...emptyPhone(), focusBlocks: false }, { ...data, focus }).rules).toEqual([]);
  });
});

describe("rules", () => {
  it("are described in words", () => {
    expect(describeWhen({ type: "limit", minutes: 90 }, [], 1)).toBe("After 1h 30m a day");
    expect(describeWhen({ type: "hours", start: "23:30", end: "06:00", days: [0, 1, 2, 3, 4, 5, 6] }, [], 1)).toBe("11:30 PM to 6:00 AM, every day");
    expect(describeWhen({ type: "hours", start: "09:00", end: "10:00", days: [1, 3] }, [], 1)).toBe("9:00 AM to 10:00 AM, Mon, Wed");
    expect(describeWhen({ type: "blocks", ids: ["b1"] }, [block], 1)).toBe("During Deep work");
    expect(describeTarget({ target: "feeds", items: FEEDS.map((f) => f.id) }, String)).toBe("Reels and Shorts");
    expect(describeTarget({ target: "feeds", items: ["youtube"] }, String)).toBe("YouTube Shorts");
    expect(describeTarget({ target: "apps", items: ["a", "b", "c", "d"] }, String)).toBe("a, b and 2 more");
  });

  it("need something to block and a time to do it", () => {
    expect(ruleProblem(rule())).toBeNull();
    expect(ruleProblem(rule({ items: [] }))).not.toBeNull();
    expect(ruleProblem(rule({ target: "phone", items: [] }))).toBeNull();
    expect(ruleProblem(rule({ when: { type: "limit", minutes: 0 } }))).not.toBeNull();
    expect(ruleProblem(rule({ when: { type: "limit", minutes: Number.NaN } }))).not.toBeNull();
    expect(ruleProblem(rule({ when: { type: "hours", start: "09:00", end: "10:00", days: [] } }))).not.toBeNull();
    expect(ruleProblem(rule({ when: { type: "blocks", ids: [] } }))).not.toBeNull();
  });

  it("started by hand go away when they are over", () => {
    const rules = [rule(), rule({ id: "now", when: { type: "until", at: 500 } })];
    expect(withoutFinished(rules, 499)).toBe(rules);
    expect(withoutFinished(rules, 500)).toEqual([rules[0]]);
  });

  it("can follow single time blocks", () => {
    const one = setBlockedDuring([rule()], "b1", true);
    expect(isBlockedDuring(one, "b1")).toBe(true);
    const two = setBlockedDuring(one, "b2", true);
    expect(two.find((r) => r.id === BLOCKS_RULE)?.when).toEqual({ type: "blocks", ids: ["b1", "b2"] });
    expect(setBlockedDuring(setBlockedDuring(two, "b1", false), "b2", false)).toEqual([rule()]);
  });
});

describe("screen time", () => {
  it("cuts days where the person's day ends", () => {
    const [start, next, end] = dayBounds(["2027-01-31", "2027-02-01"], 3);
    expect(new Date(start).toString()).toContain("Jan 31 2027 03:00:00");
    expect(new Date(next).toString()).toContain("Feb 01 2027 03:00:00");
    expect(new Date(end).toString()).toContain("Feb 02 2027 03:00:00");
  });

  it("rounds to minutes, but adds up before rounding", () => {
    const apps = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`x${i}`, 20_000]));
    expect(toDayUsage({ apps: { a: 90_000, ...apps }, unlocks: 3 }, null)).toEqual({ minutes: 5, unlocks: 3, apps: { a: 2 }, feeds: null });
  });

  it("keeps an older day once the phone has forgotten part of it", () => {
    const saved = { "2027-01-01": day(), "2027-01-08": day() };
    const next = mergeUsage(saved, { "2027-01-01": day({ minutes: 10 }), "2027-01-08": day({ minutes: 20 }) }, "2027-01-08");
    expect(next["2027-01-01"].minutes).toBe(90);
    expect(next["2027-01-08"].minutes).toBe(20);
    expect(mergeUsage(saved, { "2027-01-08": day() }, "2027-01-08")).toBe(saved);
    expect(mergeUsage({}, { "2027-01-01": day({ minutes: 0, feeds: null }) }, "2027-01-08")).toEqual({});
  });

  it("measures what a habit is linked to", () => {
    expect(measured({ from: "all" }, day())).toBe(90);
    expect(measured({ from: "apps", apps: ["a", "zzz"] }, day())).toBe(60);
    expect(measured({ from: "feeds" }, day())).toBe(5);
    expect(measured({ from: "feeds" }, day({ feeds: null }))).toBeNull();
    expect(measured({ from: "all" }, undefined)).toBeNull();
  });

  it("fills in linked habits", () => {
    const today = "2027-01-08";
    expect(linkedEntry(habit(120), { from: "all", since: "2027-01-01" }, day(), today, today)).toEqual({ minutes: 90 });
    expect(linkedEntry(habit(null), { from: "feeds", since: "2027-01-01" }, day(), today, today)).toEqual({ clean: false });
    // Nothing watched so far is not yet a clean day.
    expect(linkedEntry(habit(null), { from: "feeds", since: "2027-01-01" }, day({ feeds: {} }), today, today)).toBeUndefined();
    expect(linkedEntry(habit(null), { from: "feeds", since: "2027-01-01" }, day({ feeds: {} }), "2027-01-07", today)).toEqual({ clean: true });
    // Days before the switch stay as they were filled in by hand.
    expect(linkedEntry(habit(120), { from: "all", since: today }, day(), "2027-01-07", today)).toBeUndefined();
    // A day the blocker did not see says nothing.
    expect(linkedEntry(habit(null), { from: "feeds", since: "2027-01-01" }, day({ feeds: null }), "2027-01-07", today)).toBeUndefined();
  });

  it("only reports entries that change", () => {
    const phone = { links: { h: { from: "all" as const, since: "2027-01-01" } }, usage: { "2027-01-07": day(), "2027-01-08": day({ minutes: 10 }) } };
    const entries = { h: { "2027-01-07": { minutes: 90 }, "2027-01-08": { minutes: 5 } } };
    expect(linkedEntries({ habits: [habit(120)], entries }, phone, "2027-01-08")).toEqual([{ habitId: "h", date: "2027-01-08", entry: { minutes: 10 } }]);
    expect(linkedEntries({ habits: [habit(120)], entries }, { ...phone, links: {} }, "2027-01-08")).toEqual([]);
  });
});

describe("saved phone settings", () => {
  it("come back the same", () => {
    const phone = {
      ...emptyPhone(), allowed: ["sms"], links: { h: { from: "apps" as const, apps: ["a"], since: "2027-01-01" } }, usage: { "2027-01-01": day() },
      rules: [rule(), rule({ id: "l", when: { type: "limit", minutes: 30 } }), rule({ id: "u", when: { type: "until", at: 5 } })],
    };
    expect(readPhone(JSON.parse(JSON.stringify(phone)))).toEqual(phone);
  });

  it("fill in what an older version did not have", () => {
    expect(readPhone({ rules: [] })).toEqual(emptyPhone());
    expect(() => readPhone({ rules: "no" })).toThrow();
  });
});
