import { router } from "expo-router";
import { create } from "zustand";
import type { ISODate } from "@core/types";

/** The day the Today page shows. Null follows the calendar. */
export const useShownDay = create<{ date: ISODate | null }>(() => ({ date: null }));

export function showDay(date: ISODate | null) {
  useShownDay.setState({ date });
}

/** Opens one day on the Today page, from any other page. */
export function openDay(date: ISODate) {
  showDay(date);
  router.dismissTo("/");
}
