import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import { emptyPhone, type Link, type PhoneData, type Rule } from "@/core/phone";
import { readPhone } from "@/core/phone-schema";
import { Guard } from "./guard";

interface Actions {
  saveRule: (rule: Rule) => void;
  deleteRule: (id: string) => void;
  setRules: (change: (rules: Rule[]) => Rule[]) => void;
  setLink: (habitId: string, link: Link | null) => void;
}

/** Blocking rules and screen time. They belong to this phone, so backups for other devices leave them out. */
export type PhoneStore = PhoneData & Actions;

const storage: PersistStorage<PhoneData> = {
  getItem: (name) => {
    const raw = Guard.load(name);
    if (raw === null) return null;
    try {
      const saved = JSON.parse(raw);
      return { state: readPhone(saved.state), version: saved.version };
    } catch {
      Guard.save(`${name}-damaged`, raw);
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      Guard.save(name, JSON.stringify(value));
    } catch {
      // Storage is full. The main store tells the person, because it saves far more often.
    }
  },
  removeItem: () => {},
};

const KEYS = Object.keys(emptyPhone()) as (keyof PhoneData)[];

export const usePhone = create<PhoneStore>()(
  persist<PhoneStore, [], [], PhoneData>(
    (set) => ({
      ...emptyPhone(),
      saveRule: (rule) =>
        set((s) => ({ rules: s.rules.some((r) => r.id === rule.id) ? s.rules.map((r) => (r.id === rule.id ? rule : r)) : [...s.rules, rule] })),
      deleteRule: (id) => set((s) => ({ rules: s.rules.filter((r) => r.id !== id) })),
      setRules: (change) => set((s) => ({ rules: change(s.rules) })),
      setLink: (habitId, link) =>
        set((s) => {
          const links = { ...s.links };
          if (link) links[habitId] = link;
          else delete links[habitId];
          return { links };
        }),
    }),
    {
      name: "habit-tracker-phone",
      version: 1,
      storage,
      partialize: (state) => Object.fromEntries(KEYS.map((key) => [key, state[key]])) as unknown as PhoneData,
    },
  ),
);
