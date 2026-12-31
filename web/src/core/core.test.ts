import { describe, expect, it } from "vitest";
import { badgeProgress } from "./badges";
import { blockMinutes, daySegments } from "./blocks";
import { addDays, dayOf, eachDay, formatTime, isISODate, periodOf } from "./dates";
import { goalPace, goalProgress } from "./goals";
import { daysSchema, joinSchema } from "./group-schema";
import { coveredMinutes, dayTotals, leaderboard, SHARED_DAYS, sharedDays, type DayTotals, type GroupMember } from "./groups";
import { scoreOf, statusOf, streaks, summarizeDay, tally, unitName } from "./habits";
import { EVERY_DAY } from "./presets";
import { openRounds, rewardRounds } from "./rewards";
import { emptyData, makeBackup, readBackup } from "./schema";
import type {
  AvoidHabit, Block, CheckHabit, Entry, ISODate, NumberGoal, Reward, WindowHabit,
} from "./types";

const bed: WindowHabit = {
  id: "bed", kind: "window", name: "Bed", icon: "Moon", color: "blue", days: EVERY_DAY,
  target: 70, startDate: "2027-01-01", start: "23:30", end: "00:00", earlyCounts: false,
};
const prayer: CheckHabit = {
  id: "prayer", kind: "check", name: "Prayer", icon: "Mosque", color: "aqua", days: EVERY_DAY,
  target: 80, startDate: "2027-01-01", parts: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"], partUnit: "prayers",
};
const reels: AvoidHabit = {
  id: "reels", kind: "avoid", name: "Reels", icon: "FilmReel", color: "orange", days: EVERY_DAY,
  target: 70, startDate: "2027-01-01", limitMinutes: null,
};
const phone: AvoidHabit = { ...reels, id: "phone", limitMinutes: 120 };

const onTime: Entry = { time: "23:45" };
const late: Entry = { time: "00:40" };
const fill = (from: ISODate, to: ISODate, entry: Entry) =>
  Object.fromEntries(eachDay(from, to).map((d) => [d, entry]));

describe("dates", () => {
  it("keeps the hours after midnight on the day before", () => {
    expect(dayOf(new Date(2027, 0, 2, 0, 20), 3)).toBe("2027-01-01");
    expect(dayOf(new Date(2027, 0, 2, 3, 0), 3)).toBe("2027-01-02");
    expect(dayOf(new Date(2027, 0, 1, 1, 0), 3)).toBe("2026-12-31");
    expect(dayOf(new Date(2027, 0, 2, 0, 20), 0)).toBe("2027-01-02");
  });

  it("has 365 days in 2027 and never skips one", () => {
    const days = eachDay("2027-01-01", "2027-12-31");
    expect(days).toHaveLength(365);
    expect(new Set(days).size).toBe(365);
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
  });

  it("finds week, month and year ranges", () => {
    expect(periodOf("2027-02-10", "month")).toMatchObject({ start: "2027-02-01", end: "2027-02-28" });
    expect(periodOf("2027-01-01", "week", 1)).toMatchObject({ start: "2026-12-28", end: "2027-01-03" });
    expect(periodOf("2027-01-01", "week", 0)).toMatchObject({ start: "2026-12-27", end: "2027-01-02" });
  });

  it("formats and checks values", () => {
    expect(formatTime("23:30")).toBe("11:30 PM");
    expect(formatTime("00:00")).toBe("12:00 AM");
    expect(formatTime("12:05")).toBe("12:05 PM");
    expect(isISODate("2027-02-30")).toBe(false);
    expect(isISODate("2027-02-28")).toBe(true);
  });
});

describe("scoring a day", () => {
  it("accepts bedtimes inside 11:30 PM to 12:00 AM, both ends included", () => {
    for (const time of ["23:30", "23:45", "00:00"]) expect(scoreOf(bed, { time })).toBe(1);
    for (const time of ["23:29", "22:00", "00:01", "01:30"]) expect(scoreOf(bed, { time })).toBe(0);
  });

  it("can let earlier bedtimes count", () => {
    const relaxed = { ...bed, earlyCounts: true };
    expect(scoreOf(relaxed, { time: "22:00" })).toBe(1);
    expect(scoreOf(relaxed, { time: "00:01" })).toBe(0);
  });

  it("handles morning windows", () => {
    const wake: WindowHabit = { ...bed, start: "05:30", end: "06:30" };
    expect(scoreOf(wake, { time: "06:00" })).toBe(1);
    expect(scoreOf(wake, { time: "00:10" })).toBe(0);
    expect(scoreOf(wake, { time: "07:00" })).toBe(0);
  });

  it("gives part credit for prayers and ignores renamed parts", () => {
    expect(scoreOf(prayer, { parts: ["Fajr", "Asr", "Isha", "Dhuhr"] })).toBeCloseTo(0.8);
    expect(scoreOf(prayer, { parts: ["Something old"] })).toBe(0);
    expect(statusOf(prayer, { parts: ["Fajr"] }, "2027-01-01")).toBe("partial");
    expect(statusOf(prayer, { parts: [] }, "2027-01-01")).toBe("open");
  });

  it("scores staying away with and without a limit", () => {
    expect(scoreOf(reels, { clean: true })).toBe(1);
    expect(statusOf(reels, { clean: false }, "2027-01-01")).toBe("missed");
    expect(scoreOf(phone, { minutes: 120 })).toBe(1);
    expect(scoreOf(phone, { minutes: 121 })).toBe(0);
    expect(scoreOf(phone, { minutes: 0 })).toBe(1);
    expect(statusOf(phone, undefined, "2027-01-01")).toBe("open");
  });

  it("treats days before the start and unplanned weekdays as off", () => {
    expect(statusOf(bed, onTime, "2026-12-31")).toBe("off");
    expect(statusOf({ ...bed, days: [1] }, onTime, "2027-01-01")).toBe("off");
  });
});

describe("tally", () => {
  it("counts forgotten past days as missed, but not today", () => {
    const entries = { "2027-01-01": onTime, "2027-01-02": late, "2027-01-04": onTime };
    // Day 3 was forgotten, and day 5 is today with nothing logged.
    const t = tally(bed, entries, "2027-01-01", "2027-01-31", "2027-01-05");
    expect(t).toMatchObject({ done: 2, possible: 4, planned: 31, percent: 50 });
  });

  it("counts prayers one by one", () => {
    const entries = { "2027-01-01": { parts: ["Fajr", "Dhuhr", "Asr", "Isha"] } };
    const t = tally(prayer, entries, "2027-01-01", "2027-01-31", "2027-01-01");
    expect(t).toMatchObject({ done: 4, possible: 5, planned: 155, percent: 80 });
  });

  it("has no rate before anything counts", () => {
    expect(tally(bed, {}, "2027-01-01", "2027-01-31", "2027-01-01").percent).toBeNull();
    expect(tally(bed, {}, "2027-01-01", "2027-01-31", "2026-12-31").percent).toBeNull();
  });

  it("names units", () => {
    expect(unitName(bed, 2)).toBe("nights");
    expect(unitName(bed, 1)).toBe("night");
    expect(unitName(prayer, 1)).toBe("prayer");
    expect(unitName(reels, 3)).toBe("days");
  });
});

describe("streaks", () => {
  it("keeps a streak while today is still open and breaks it on a miss", () => {
    const entries = fill("2027-01-01", "2027-01-05", onTime);
    expect(streaks(bed, entries, "2027-01-06")).toEqual({ current: 5, best: 5 });
    expect(streaks(bed, entries, "2027-01-07")).toEqual({ current: 0, best: 5 });
    expect(streaks(bed, { ...entries, "2027-01-06": late }, "2027-01-06").current).toBe(0);
  });

  it("skips days off", () => {
    const weekdays: WindowHabit = { ...bed, days: [1, 2, 3, 4, 5] };
    // Fri 1 Jan, then Mon 4 Jan.
    expect(streaks(weekdays, { "2027-01-01": onTime, "2027-01-04": onTime }, "2027-01-04").current).toBe(2);
  });

  it("does not break on a half-finished today", () => {
    const entries: Record<ISODate, Entry> = {
      ...fill("2027-01-01", "2027-01-03", { parts: prayer.parts }),
      "2027-01-04": { parts: ["Fajr"] },
    };
    expect(streaks(prayer, entries, "2027-01-04").current).toBe(3);
    expect(streaks(prayer, entries, "2027-01-05").current).toBe(0);
  });
});

describe("rewards", () => {
  const reward: Reward = {
    id: "r", title: "New shoes", icon: "Gift", habitId: "bed", repeats: true,
    createdOn: "2027-01-01", claims: {}, rule: { type: "rate", percent: 70, period: "month" },
  };

  it("needs 22 of 31 nights for 70% of January", () => {
    const entries = fill("2027-01-01", "2027-01-21", onTime);
    const [round] = rewardRounds(reward, bed, entries, "2027-01-21", 1);
    expect(round).toMatchObject({ done: 21, needed: 22, slack: 9, state: "locked" });
  });

  it("unlocks on the night the target is reached", () => {
    const entries = fill("2027-01-01", "2027-01-22", onTime);
    expect(rewardRounds(reward, bed, entries, "2027-01-22", 1)[0].state).toBe("ready");
  });

  it("says when the target is out of reach", () => {
    const entries = fill("2027-01-01", "2027-01-10", late);
    expect(rewardRounds(reward, bed, entries, "2027-01-10", 1)[0]).toMatchObject({ slack: -1, state: "out-of-reach" });
    expect(rewardRounds(reward, bed, fill("2027-01-01", "2027-01-09", late), "2027-01-09", 1)[0].slack).toBe(0);
  });

  it("keeps an unclaimed January reward claimable in February", () => {
    const entries = fill("2027-01-01", "2027-01-25", onTime);
    const rounds = rewardRounds(reward, bed, entries, "2027-02-03", 1);
    expect(rounds.map((r) => [r.key, r.state])).toEqual([["2027-02", "locked"], ["2027-01", "ready"]]);
    expect(openRounds(rounds)).toMatchObject({ ready: [{ key: "2027-01" }], current: { key: "2027-02" } });

    const claimed = { ...reward, claims: { "2027-01": "2027-02-03" } };
    expect(rewardRounds(claimed, bed, entries, "2027-02-03", 1)[1].state).toBe("claimed");
  });

  it("stops a one-time reward after it is earned", () => {
    const entries = fill("2027-01-01", "2027-01-25", onTime);
    const rounds = rewardRounds({ ...reward, repeats: false }, bed, entries, "2027-03-03", 1);
    expect(rounds.map((r) => r.key)).toEqual(["2027-01"]);
  });

  it("does not round 70% of 10 up to 8", () => {
    const tenDays: Reward = { ...reward, createdOn: "2027-01-22" };
    const late22 = { ...bed, startDate: "2027-01-22" };
    expect(rewardRounds(tenDays, late22, {}, "2027-01-22", 1)[0].needed).toBe(7);
  });

  it("tracks streak rewards from the day they are made", () => {
    const streak: Reward = { ...reward, createdOn: "2027-01-04", rule: { type: "streak", length: 5 } };
    const eight = fill("2027-01-01", "2027-01-08", onTime);
    expect(rewardRounds(streak, bed, eight, "2027-01-07", 1)[0]).toMatchObject({ done: 4, state: "locked" });
    expect(rewardRounds(streak, bed, eight, "2027-01-08", 1)[0].state).toBe("ready");
    // Breaking the streak later does not take the reward away.
    expect(rewardRounds(streak, bed, { ...eight, "2027-01-09": late }, "2027-01-20", 1)[0].state).toBe("ready");
  });
});

describe("goals", () => {
  const goal: NumberGoal = {
    id: "g", kind: "number", title: "Read", icon: "BookOpen", color: "blue", unit: "pages",
    target: 100, startDate: "2027-01-01", dueDate: "2027-01-10", log: { "2027-01-01": 10 },
  };

  it("works out what today needs", () => {
    // 90 pages left over 9 days, and logging today does not move today's number.
    expect(goalPace(goal, "2027-01-02")).toMatchObject({ daysLeft: 9, perDay: 10, today: 0 });
    const logged = { ...goal, log: { ...goal.log, "2027-01-02": 4 } };
    expect(goalPace(logged, "2027-01-02")).toMatchObject({ perDay: 10, today: 4 });
    expect(goalPace(goal, "2027-01-11").daysLeft).toBe(0);
  });

  it("caps progress at 100%", () => {
    expect(goalProgress({ ...goal, log: { "2027-01-01": 500 } })).toBe(1);
    expect(goalProgress({ ...goal, kind: "steps", steps: [] })).toBe(0);
  });
});

describe("time blocks", () => {
  const block = (id: string, start: string, end: string, extra: Partial<Block> = {}): Block => ({
    id, title: id, icon: "Timer", color: "blue", start, end, days: EVERY_DAY, ...extra,
  });

  it("carries a block past midnight into the next day", () => {
    const sleep = block("sleep", "23:30", "07:00", { days: [5] });
    expect(blockMinutes(sleep)).toBe(450);
    expect(daySegments([sleep], "2027-01-01")).toMatchObject([{ from: 1410, to: 1440, date: "2027-01-01" }]);
    expect(daySegments([sleep], "2027-01-02")).toMatchObject([{ from: 0, to: 420, date: "2027-01-01" }]);
    expect(daySegments([sleep], "2027-01-03")).toEqual([]);
  });

  it("does not draw a second piece for a block ending exactly at midnight", () => {
    expect(daySegments([block("late", "22:00", "00:00")], "2027-01-01")).toMatchObject([{ from: 1320, to: 1440 }]);
  });

  it("puts overlapping blocks side by side", () => {
    const segments = daySegments(
      [block("a", "09:00", "11:00"), block("b", "10:00", "12:00"), block("c", "11:00", "12:00"), block("d", "13:00", "14:00")],
      "2027-01-01",
    );
    expect(segments.map((s) => [s.block.id, s.lane, s.lanes])).toEqual([
      ["a", 0, 2], ["b", 1, 2], ["c", 0, 2], ["d", 0, 1],
    ]);
  });
});

describe("badges", () => {
  it("counts perfect days, nights and strong months", () => {
    const data = {
      ...emptyData(),
      habits: [bed, reels],
      entries: {
        bed: fill("2027-01-01", "2027-01-31", onTime),
        reels: fill("2027-01-01", "2027-01-31", { clean: true }),
      },
    };
    const end = badgeProgress(data, "2027-01-31");
    expect(end).toMatchObject({ first: 1, "perfect-7": 7, "streak-30": 30, "streak-100": 31, "bed-30": 30, "clean-50": 31 });
    expect(end["month-70"]).toBe(0);
    expect(badgeProgress(data, "2027-02-01")["month-70"]).toBe(1);
  });

  it("is all zero for an empty tracker", () => {
    expect(Object.values(badgeProgress(emptyData(), "2027-01-01")).every((n) => n === 0)).toBe(true);
  });
});

describe("day summary", () => {
  it("averages the planned habits", () => {
    const entries = { bed: { "2027-01-01": onTime }, prayer: { "2027-01-01": { parts: ["Fajr"] } } };
    expect(summarizeDay([bed, prayer], entries, "2027-01-01")).toEqual({ planned: 2, done: 1, logged: 2, score: 0.6 });
    expect(summarizeDay([bed], entries, "2026-12-01").score).toBeNull();
  });
});

describe("groups", () => {
  const block = (id: string, start: string, end: string, icon = "Laptop"): Block => ({
    id, title: `Secret ${id}`, icon, color: "blue", start, end, days: EVERY_DAY,
  });
  const today = "2027-01-06";
  const data = {
    ...emptyData(),
    habits: [bed, prayer],
    entries: { bed: { "2027-01-05": onTime }, prayer: { "2027-01-05": { parts: ["Fajr"] } } },
    blocks: [block("a", "09:00", "11:00"), block("b", "10:30", "12:00"), block("c", "22:30", "00:30"), block("sleep", "23:30", "06:30", "Bed")],
    keptBlocks: { "2027-01-05": ["a", "c", "sleep"] },
    focusMinutes: { "2027-01-05": 24.6 },
  };

  it("counts overlapping blocks once, runs past midnight and leaves sleep out", () => {
    expect(coveredMinutes([])).toBe(0);
    expect(coveredMinutes([block("a", "09:00", "12:00"), block("b", "10:00", "11:00")])).toBe(180);
    expect(dayTotals(data, "2027-01-05", today)).toEqual({ date: "2027-01-05", planned: 300, kept: 240, focus: 25, habits: 60 });
  });

  it("holds today's habits back until something is logged", () => {
    expect(dayTotals(data, today, today).habits).toBeNull();
    expect(dayTotals(data, "2027-01-04", today).habits).toBe(0);
    expect(dayTotals(data, "2026-12-31", today).habits).toBeNull();
  });

  it("shares only totals, in a form the server accepts", () => {
    const days = sharedDays(data, today);
    expect(days).toHaveLength(SHARED_DAYS);
    expect(days.at(-1)!.date).toBe(today);
    expect(daysSchema.safeParse({ days }).success).toBe(true);
    expect(JSON.stringify(days)).not.toMatch(/Secret|Bed|Prayer|Fajr/);
    expect(daysSchema.safeParse({ days: [days[0], days[0]] }).success).toBe(false);
    expect(daysSchema.safeParse({ days: [{ ...days[0], kept: 1441 }] }).success).toBe(false);
  });

  it("reads codes however they are typed", () => {
    expect(joinSchema.parse({ code: " abcde-23456 ", name: " Ali " })).toEqual({ code: "ABCDE23456", name: "Ali" });
  });

  it("ranks people, shares places on a tie and only counts the period", () => {
    const day = (date: ISODate, kept: number, habits: number | null = null): DayTotals => ({ date, planned: 120, kept, focus: 0, habits });
    const member = (name: string, days: DayTotals[]): GroupMember => ({ id: name, name, owner: false, days });
    const members = [
      member("Zed", [day("2027-01-05", 60, 50)]),
      member("Amy", [day("2027-01-05", 60, 100), day("2027-01-06", 0, 60)]),
      member("Top", [day("2027-01-05", 30), day("2027-01-06", 90)]),
      member("New", []),
      member("Old", [day("2027-01-01", 600, 100)]),
    ];
    const show = (metric: "time" | "habits") => leaderboard(members, metric, "2027-01-04", today).map((r) => [r.member.name, r.value, r.rank]);
    expect(show("time")).toEqual([["Top", 120, 1], ["Amy", 60, 2], ["Zed", 60, 2], ["New", 0, null], ["Old", 0, null]]);
    expect(show("habits")).toEqual([["Amy", 80, 1], ["Zed", 50, 2], ["New", null, null], ["Old", null, null], ["Top", null, null]]);
  });
});

describe("backup", () => {
  it("still opens backups from before groups", () => {
    const old = JSON.parse(makeBackup(emptyData(), new Date(0)));
    delete old.data.groups;
    expect(readBackup(JSON.stringify(old))).toEqual({ ok: true, data: emptyData() });
  });

  it("round-trips and refuses anything else", () => {
    const data = { ...emptyData(), ready: true, habits: [bed, prayer, phone], entries: { bed: { "2027-01-01": onTime } } };
    expect(readBackup(makeBackup(data, new Date(0)))).toEqual({ ok: true, data });
    expect(readBackup("not json").ok).toBe(false);
    expect(readBackup("null").ok).toBe(false);
    expect(readBackup('{"habits":[]}').ok).toBe(false);
    const broken = JSON.parse(makeBackup(data, new Date(0)));
    broken.data.habits[0].start = "25:00";
    expect(readBackup(JSON.stringify(broken))).toMatchObject({ ok: false, error: expect.stringContaining("damaged") });
  });
});
