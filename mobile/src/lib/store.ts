import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import { dataActions, pickData, type DataActions } from "@core/actions";
import { appDataSchema, DATA_VERSION, emptyData } from "@core/schema";
import type { AppData } from "@core/types";
import { Guard } from "./guard";
import { newId } from "./id";

const NAME = "habit-tracker-2027";
/** Where data that could not be read is kept, so it is never silently lost. */
export const DAMAGED = `${NAME}-damaged`;

interface Status {
  /** Saved data could not be read on start. A copy is under DAMAGED. */
  loadFailed: boolean;
  /** The phone refused the last save, for example because storage is full. */
  saveFailed: boolean;
}

export type Store = AppData & DataActions & Status;

const storage: PersistStorage<AppData> = {
  getItem: (name) => {
    const raw = Guard.load(name);
    if (raw === null) return null;
    try {
      const saved = JSON.parse(raw);
      return { state: appDataSchema.parse({ ...emptyData(), ...saved.state }), version: saved.version };
    } catch {
      Guard.save(DAMAGED, raw);
      queueMicrotask(() => useStore.setState({ loadFailed: true }));
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      Guard.save(name, JSON.stringify(value));
      if (useStore.getState().saveFailed) queueMicrotask(() => useStore.setState({ saveFailed: false }));
    } catch {
      if (!useStore.getState().saveFailed) queueMicrotask(() => useStore.setState({ saveFailed: true }));
    }
  },
  removeItem: () => {},
};

export const useStore = create<Store>()(
  persist<Store, [], [], AppData>(
    (set) => ({ ...emptyData(), loadFailed: false, saveFailed: false, ...dataActions(set, newId) }),
    { name: NAME, version: DATA_VERSION, storage, partialize: pickData },
  ),
);
