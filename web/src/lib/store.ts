"use client";

import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import { dataActions, type DataActions, pickData } from "@/core/actions";
import { appDataSchema, DATA_VERSION, emptyData } from "@/core/schema";
import type { AppData } from "@/core/types";
import { newId } from "./id";

export const STORAGE_KEY = "habit-tracker-2027";
/** Where data that could not be read is kept, so it is never silently lost. */
export const DAMAGED_KEY = `${STORAGE_KEY}-damaged`;

interface Status {
  /** Saved data could not be read on load. A copy is under DAMAGED_KEY. */
  loadFailed: boolean;
  /** The browser refused the last save, for example because storage is full. */
  saveFailed: boolean;
}

export type Store = AppData & DataActions & Status;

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
      ...dataActions(set, newId),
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
