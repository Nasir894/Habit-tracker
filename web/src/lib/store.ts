"use client";

import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import { appDataSchema, DATA_VERSION, emptyData } from "@/core/schema";
import type {
  AppData, Block, Entry, FocusSession, Goal, Habit, ISODate, Membership, Reward, Settings,
} from "@/core/types";
import { newId } from "./id";

export const STORAGE_KEY = "habit-tracker-2027";
/** Where data that could not be read is kept, so it is never silently lost. */
export const DAMAGED_KEY = `${STORAGE_KEY}-damaged`;

interface Actions {
  start: (habits: Habit[], rewards: Reward[]) => void;
  setEntry: (habitId: string, date: ISODate, entry: Entry | null) => void;
  saveHabit: (habit: Habit) => void;
  deleteHabit: (id: string) => void;
  saveBlock: (block: Block) => void;
  deleteBlock: (id: string) => void;
  setBlockKept: (id: string, date: ISODate, kept: boolean) => void;
  addDayGoals: (date: ISODate, titles: string[]) => void;
  toggleDayGoal: (date: ISODate, id: string) => void;
  removeDayGoal: (date: ISODate, id: string) => void;
  saveGoal: (goal: Goal) => void;
  deleteGoal: (id: string) => void;
  logGoal: (id: string, date: ISODate, amount: number) => void;
  toggleStep: (goalId: string, stepId: string, date: ISODate) => void;
  saveReward: (reward: Reward) => void;
  deleteReward: (id: string) => void;
  setClaim: (id: string, key: string, date: ISODate | null) => void;
  startFocus: (session: FocusSession) => void;
  endFocus: (finished: boolean) => void;
  addBadges: (ids: string[], date: ISODate) => void;
  addGroup: (group: Membership) => void;
  removeGroup: (token: string) => void;
  updateSettings: (settings: Partial<Settings>) => void;
  replaceAll: (data: AppData) => void;
}

interface Status {
  /** Saved data could not be read on load. A copy is under DAMAGED_KEY. */
  loadFailed: boolean;
  /** The browser refused the last save, for example because storage is full. */
  saveFailed: boolean;
}

export type Store = AppData & Actions & Status;

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [...list, item];
}

function omit<T>(record: Record<string, T>, key: string): Record<string, T> {
  const rest = { ...record };
  delete rest[key];
  return rest;
}

const DATA_KEYS = Object.keys(emptyData()) as (keyof AppData)[];

export function pickData(state: AppData): AppData {
  return Object.fromEntries(DATA_KEYS.map((key) => [key, state[key]])) as unknown as AppData;
}

const storage: PersistStorage<AppData> = {
  getItem: (name) => {
    const raw = localStorage.getItem(name);
    if (raw === null) return null;
    try {
      const saved = JSON.parse(raw);
      const state = appDataSchema.parse({ ...emptyData(), ...saved.state });
      return { state, version: saved.version };
    } catch {
      localStorage.setItem(DAMAGED_KEY, raw);
      queueMicrotask(() => useStore.setState({ loadFailed: true }));
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, JSON.stringify(value));
      if (useStore.getState().saveFailed) queueMicrotask(() => useStore.setState({ saveFailed: false }));
    } catch {
      if (!useStore.getState().saveFailed) queueMicrotask(() => useStore.setState({ saveFailed: true }));
    }
  },
  removeItem: (name) => localStorage.removeItem(name),
};

export const useStore = create<Store>()(
  persist<Store, [], [], AppData>(
    (set) => ({
      ...emptyData(),
      loadFailed: false,
      saveFailed: false,

      start: (habits, rewards) => set({ ready: true, habits, rewards }),

      setEntry: (habitId, date, entry) =>
        set((s) => {
          const days = s.entries[habitId] ?? {};
          return {
            entries: {
              ...s.entries,
              [habitId]: entry ? { ...days, [date]: entry } : omit(days, date),
            },
          };
        }),

      saveHabit: (habit) => set((s) => ({ habits: upsert(s.habits, habit) })),
      deleteHabit: (id) =>
        set((s) => ({
          habits: s.habits.filter((h) => h.id !== id),
          entries: omit(s.entries, id),
          rewards: s.rewards.filter((r) => r.habitId !== id),
        })),

      saveBlock: (block) => set((s) => ({ blocks: upsert(s.blocks, block) })),
      deleteBlock: (id) => set((s) => ({ blocks: s.blocks.filter((b) => b.id !== id) })),
      setBlockKept: (id, date, kept) =>
        set((s) => {
          const others = (s.keptBlocks[date] ?? []).filter((x) => x !== id);
          return { keptBlocks: { ...s.keptBlocks, [date]: kept ? [...others, id] : others } };
        }),

      addDayGoals: (date, titles) =>
        set((s) => ({
          dayGoals: {
            ...s.dayGoals,
            [date]: [
              ...(s.dayGoals[date] ?? []),
              ...titles.map((title) => ({ id: newId(), title, done: false })),
            ],
          },
        })),
      toggleDayGoal: (date, id) =>
        set((s) => ({
          dayGoals: {
            ...s.dayGoals,
            [date]: (s.dayGoals[date] ?? []).map((g) => (g.id === id ? { ...g, done: !g.done } : g)),
          },
        })),
      removeDayGoal: (date, id) =>
        set((s) => ({
          dayGoals: { ...s.dayGoals, [date]: (s.dayGoals[date] ?? []).filter((g) => g.id !== id) },
        })),

      saveGoal: (goal) => set((s) => ({ goals: upsert(s.goals, goal) })),
      deleteGoal: (id) => set((s) => ({ goals: s.goals.filter((g) => g.id !== id) })),
      logGoal: (id, date, amount) =>
        set((s) => ({
          goals: s.goals.map((g) =>
            g.id === id && g.kind === "number"
              ? { ...g, log: amount === 0 ? omit(g.log, date) : { ...g.log, [date]: amount } }
              : g,
          ),
        })),
      toggleStep: (goalId, stepId, date) =>
        set((s) => ({
          goals: s.goals.map((g) =>
            g.id === goalId && g.kind === "steps"
              ? {
                  ...g,
                  steps: g.steps.map((step) =>
                    step.id === stepId ? { ...step, doneOn: step.doneOn ? undefined : date } : step,
                  ),
                }
              : g,
          ),
        })),

      saveReward: (reward) => set((s) => ({ rewards: upsert(s.rewards, reward) })),
      deleteReward: (id) => set((s) => ({ rewards: s.rewards.filter((r) => r.id !== id) })),
      setClaim: (id, key, date) =>
        set((s) => ({
          rewards: s.rewards.map((r) =>
            r.id === id
              ? { ...r, claims: date ? { ...r.claims, [key]: date } : omit(r.claims, key) }
              : r,
          ),
        })),

      startFocus: (focus) => set({ focus }),
      endFocus: (finished) =>
        set((s) => {
          if (!s.focus) return {};
          if (!finished) return { focus: null };
          const { date, minutes, blockId } = s.focus;
          const kept = s.keptBlocks[date] ?? [];
          return {
            focus: null,
            focusMinutes: { ...s.focusMinutes, [date]: (s.focusMinutes[date] ?? 0) + minutes },
            keptBlocks:
              blockId && !kept.includes(blockId)
                ? { ...s.keptBlocks, [date]: [...kept, blockId] }
                : s.keptBlocks,
          };
        }),

      addBadges: (ids, date) =>
        set((s) => ({ badges: { ...Object.fromEntries(ids.map((id) => [id, date])), ...s.badges } })),
      addGroup: (group) => set((s) => ({ groups: [...s.groups, group] })),
      removeGroup: (token) => set((s) => ({ groups: s.groups.filter((g) => g.token !== token) })),
      updateSettings: (settings) => set((s) => ({ settings: { ...s.settings, ...settings } })),
      replaceAll: (data) => set(data),
    }),
    {
      name: STORAGE_KEY,
      version: DATA_VERSION,
      storage,
      partialize: pickData,
      // Loaded by the app shell after mount, so server and first browser render match.
      skipHydration: true,
    },
  ),
);
