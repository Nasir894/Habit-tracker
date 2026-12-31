/**
 * Everything in `src/core` is plain TypeScript with no React or browser APIs,
 * so the React Native app can reuse it as it is.
 */

/** A calendar day, "YYYY-MM-DD". */
export type ISODate = string;
/** A clock time, "HH:MM" in 24-hour form. */
export type ClockTime = string;
/** 0 = Sunday … 6 = Saturday, the same as Date.getDay(). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const HABIT_COLORS = [
  "blue",
  "orange",
  "aqua",
  "yellow",
  "magenta",
  "green",
  "violet",
  "red",
] as const;
export type HabitColor = (typeof HABIT_COLORS)[number];

export type HabitKind = "window" | "check" | "avoid";

interface HabitBase {
  id: string;
  name: string;
  icon: string;
  color: HabitColor;
  /** Weekdays this habit is planned for. */
  days: Weekday[];
  /** The success rate you are aiming for, in percent. */
  target: number;
  startDate: ISODate;
  archived?: boolean;
}

/** Do something inside a time window, such as going to bed 11:30 PM to 12:00 AM. */
export interface WindowHabit extends HabitBase {
  kind: "window";
  start: ClockTime;
  end: ClockTime;
  /** When true, being earlier than the window also counts. */
  earlyCounts: boolean;
}

/** Do something once a day, or several named times a day (`parts`). */
export interface CheckHabit extends HabitBase {
  kind: "check";
  parts: string[];
  /** What one part is called in progress text, e.g. "prayers". */
  partUnit?: string;
}

/** Stay away from something, either fully or under a daily limit. */
export interface AvoidHabit extends HabitBase {
  kind: "avoid";
  /** Null means none at all is allowed. */
  limitMinutes: number | null;
}

export type Habit = WindowHabit | CheckHabit | AvoidHabit;

/** What was logged for one habit on one day. Only the field for its kind is set. */
export interface Entry {
  time?: ClockTime;
  done?: boolean;
  parts?: string[];
  clean?: boolean;
  minutes?: number;
}

export type DayStatus =
  | "done"
  | "partial"
  | "missed"
  /** Planned for this day, but nothing is logged yet. */
  | "open"
  /** Not planned for this day, or the habit had not started. */
  | "off";

export interface Block {
  id: string;
  title: string;
  icon: string;
  color: HabitColor;
  start: ClockTime;
  /** An end at or before the start means the block runs past midnight. */
  end: ClockTime;
  /** Repeats on these weekdays. Empty for a one-off block. */
  days: Weekday[];
  /** Set only for a one-off block. */
  date?: ISODate;
}

export interface DayGoal {
  id: string;
  title: string;
  done: boolean;
}

export interface GoalStep {
  id: string;
  title: string;
  doneOn?: ISODate;
}

interface GoalBase {
  id: string;
  title: string;
  icon: string;
  color: HabitColor;
  startDate: ISODate;
  dueDate: ISODate;
}

/** Reach a number, such as 24 books, by logging a little each day. */
export interface NumberGoal extends GoalBase {
  kind: "number";
  target: number;
  unit: string;
  log: Record<ISODate, number>;
}

/** Finish a list of steps. */
export interface StepsGoal extends GoalBase {
  kind: "steps";
  steps: GoalStep[];
}

export type Goal = NumberGoal | StepsGoal;

export type Period = "week" | "month" | "year";

export type RewardRule =
  | { type: "rate"; percent: number; period: Period }
  | { type: "streak"; length: number };

export interface Reward {
  id: string;
  title: string;
  icon: string;
  habitId: string;
  rule: RewardRule;
  /** Rate rewards can be earned again every period. */
  repeats: boolean;
  createdOn: ISODate;
  /** Period key -> the day it was claimed. */
  claims: Record<string, ISODate>;
}

export interface FocusSession {
  title: string;
  minutes: number;
  /** Epoch milliseconds. */
  endsAt: number;
  blockId?: string;
  /** The day the session was started for. */
  date: ISODate;
}

export interface Settings {
  /** Hours after midnight that still belong to the day before (0–5). */
  dayEndsAt: number;
  weekStartsOn: Weekday;
}

/** A place in a group. The token stands in for a login, so it is only sent to the server. */
export interface Membership {
  token: string;
  memberId: string;
  group: string;
  /** What this person calls themselves in the group. */
  name: string;
}

export interface AppData {
  ready: boolean;
  habits: Habit[];
  entries: Record<string, Record<ISODate, Entry>>;
  blocks: Block[];
  /** Day -> ids of the blocks kept that day. */
  keptBlocks: Record<ISODate, string[]>;
  dayGoals: Record<ISODate, DayGoal[]>;
  goals: Goal[];
  rewards: Reward[];
  focus: FocusSession | null;
  /** Finished no-phone minutes per day. */
  focusMinutes: Record<ISODate, number>;
  /** Badge id -> the day it was earned. */
  badges: Record<string, ISODate>;
  groups: Membership[];
  settings: Settings;
}
