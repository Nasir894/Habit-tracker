import type { AvoidHabit, CheckHabit, Settings, Weekday, WindowHabit } from "./types";

export const EVERY_DAY: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

export const DEFAULT_SETTINGS: Settings = { dayEndsAt: 3, weekStartsOn: 1 };

type Draft<T> = Omit<T, "id" | "startDate">;
export type HabitDraft = Draft<WindowHabit> | Draft<CheckHabit> | Draft<AvoidHabit>;

export interface Preset {
  key: string;
  about: string;
  habit: HabitDraft;
}

export const PRESETS: Preset[] = [
  {
    key: "bed",
    about: "In bed between 11:30 PM and 12:00 AM",
    habit: {
      kind: "window", name: "Go to bed on time", icon: "MoonStars", color: "blue",
      days: EVERY_DAY, target: 70, start: "23:30", end: "00:00", earlyCounts: false,
    },
  },
  {
    key: "prayer",
    about: "Fajr, Dhuhr, Asr, Maghrib and Isha",
    habit: {
      kind: "check", name: "Five daily prayers", icon: "Mosque", color: "aqua",
      days: EVERY_DAY, target: 80, parts: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"], partUnit: "prayers",
    },
  },
  {
    key: "reels",
    about: "No reels or shorts at all",
    habit: {
      kind: "avoid", name: "Stay away from reels", icon: "FilmReel", color: "orange",
      days: EVERY_DAY, target: 70, limitMinutes: null,
    },
  },
  {
    key: "phone",
    about: "Under 2 hours of phone time a day",
    habit: {
      kind: "avoid", name: "Less mobile", icon: "DeviceMobileSlash", color: "violet",
      days: EVERY_DAY, target: 70, limitMinutes: 120,
    },
  },
  {
    key: "read",
    about: "A few pages every day",
    habit: {
      kind: "check", name: "Read", icon: "BookOpen", color: "magenta",
      days: EVERY_DAY, target: 70, parts: [],
    },
  },
  {
    key: "exercise",
    about: "Move your body, five days a week",
    habit: {
      kind: "check", name: "Exercise", icon: "Barbell", color: "green",
      days: [1, 2, 3, 4, 5], target: 70, parts: [],
    },
  },
];
