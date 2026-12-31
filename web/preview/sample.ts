import { BADGES, badgeProgress } from "@/core/badges";
import { addDays } from "@/core/dates";
import { emptyData } from "@/core/schema";
import type { AppData, Entry, Habit, ISODate, Weekday } from "@/core/types";

const START = "2027-01-01";
const EVERY_DAY: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const WORK_DAYS: Weekday[] = [1, 2, 3, 4, 5];
const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

const HABITS: Habit[] = [
  { id: "bed", kind: "window", name: "Go to bed on time", icon: "MoonStars", color: "blue", days: EVERY_DAY, target: 70, startDate: START, start: "23:30", end: "00:00", earlyCounts: false },
  { id: "prayer", kind: "check", name: "Five daily prayers", icon: "Mosque", color: "aqua", days: EVERY_DAY, target: 80, startDate: START, parts: PRAYERS, partUnit: "prayers" },
  { id: "reels", kind: "avoid", name: "Stay away from reels", icon: "FilmReel", color: "orange", days: EVERY_DAY, target: 70, startDate: START, limitMinutes: null },
  { id: "phone", kind: "avoid", name: "Less mobile", icon: "DeviceMobileSlash", color: "violet", days: EVERY_DAY, target: 70, startDate: START, limitMinutes: 120 },
  { id: "gym", kind: "check", name: "Exercise", icon: "Barbell", color: "green", days: WORK_DAYS, target: 70, startDate: START, parts: [] },
];

/** Repeatable random numbers, so the sample looks the same every time. */
function randomizer(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

function bedtime(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  return `${String(hour).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Eleven weeks of made-up check-ins that slowly get better. */
export function sampleData(today: ISODate): AppData {
  const random = randomizer(7);
  const entries: Record<string, Record<ISODate, Entry>> = { bed: {}, prayer: {}, reels: {}, phone: {}, gym: {} };
  let day = 0;
  for (let date = START; date < today; date = addDays(date, 1), day++) {
    const odds = 0.62 + 0.3 * Math.min(1, day / 70);
    const onTime = random() < odds;
    entries.bed[date] = { time: bedtime(onTime ? 1410 + Math.floor(random() * 31) : 1441 + Math.floor(random() * 80)) };
    entries.prayer[date] = { parts: PRAYERS.filter(() => random() < odds + 0.1) };
    entries.reels[date] = { clean: random() < odds };
    entries.phone[date] = { minutes: Math.round((40 + random() * 130) / 15) * 15 };
    if (random() < odds) entries.gym[date] = { done: true };
  }
  const yesterday = addDays(today, -1);
  delete entries.reels[yesterday];
  entries.prayer[today] = { parts: PRAYERS.slice(0, 3) };
  entries.phone[today] = { minutes: 45 };

  const data: AppData = {
    ...emptyData(),
    ready: true,
    habits: HABITS,
    entries,
    blocks: [
      { id: "work", title: "Deep work", icon: "Laptop", color: "blue", start: "09:00", end: "11:30", days: WORK_DAYS },
      { id: "train", title: "Exercise", icon: "Barbell", color: "green", start: "18:00", end: "19:00", days: WORK_DAYS },
      { id: "quiet", title: "No phone", icon: "DeviceMobileSlash", color: "violet", start: "22:00", end: "23:30", days: EVERY_DAY },
      { id: "sleep", title: "Sleep", icon: "Bed", color: "aqua", start: "23:30", end: "06:30", days: EVERY_DAY },
    ],
    keptBlocks: { [today]: ["work"] },
    dayGoals: {
      [yesterday]: [{ id: "lamp", title: "Buy a lamp", done: false }],
      [today]: [
        { id: "report", title: "Finish the report draft", done: true },
        { id: "bank", title: "Call the bank", done: false },
      ],
    },
    goals: [
      { id: "read", kind: "number", title: "Read 6,000 pages", icon: "BookOpen", color: "magenta", startDate: START, dueDate: "2027-12-31", target: 6000, unit: "pages", log: { "2027-01-10": 300, "2027-02-10": 420, "2027-03-02": 310 } },
      { id: "site", kind: "steps", title: "Launch my own website", icon: "Laptop", color: "blue", startDate: START, dueDate: "2027-06-30", steps: [
        { id: "name", title: "Pick a name", doneOn: "2027-01-20" },
        { id: "write", title: "Write the pages" },
        { id: "publish", title: "Publish it" },
      ] },
    ],
    rewards: [
      { id: "shoes", title: "New running shoes", icon: "ShoppingBag", habitId: "bed", rule: { type: "rate", percent: 70, period: "month" }, repeats: true, createdOn: START, claims: { "2027-01": "2027-02-01" } },
      { id: "dinner", title: "Dinner out", icon: "ForkKnife", habitId: "prayer", rule: { type: "rate", percent: 80, period: "month" }, repeats: true, createdOn: START, claims: { "2027-01": "2027-02-01" } },
      { id: "trip", title: "Weekend trip", icon: "Airplane", habitId: "reels", rule: { type: "streak", length: 30 }, repeats: false, createdOn: START, claims: {} },
    ],
    focusMinutes: { [today]: 45 },
  };
  const progress = badgeProgress(data, today);
  const earned = BADGES.filter((badge) => progress[badge.id] >= badge.goal);
  return { ...data, badges: Object.fromEntries(earned.map((badge) => [badge.id, yesterday])) };
}
