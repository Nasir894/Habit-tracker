import { create } from "zustand";
import { recentDays } from "@core/habits";
import type { ISODate } from "@core/types";
import { dayBounds, linkedEntries, mergeUsage, toDayUsage, type DayUsage } from "@/core/phone";
import { Guard, type Access, type GuardStatus, type PhoneApp } from "./guard";
import { usePhone } from "./phone-store";
import { useStore } from "./store";

/** What the phone says right now. Asked again whenever it may have changed, and never saved. */
interface Live {
  access: Access;
  status: GuardStatus;
  /** Null until the first answer. */
  apps: PhoneApp[] | null;
}

export const usePhoneLive = create<Live>(() => ({ access: Guard.access(), status: { breaks: 0, rules: {} }, apps: null }));

export async function refreshStatus() {
  usePhoneLive.setState({ access: Guard.access(), status: await Guard.status() });
}

export async function refreshApps() {
  const apps = await Guard.apps();
  usePhoneLive.setState({ apps });
  if (usePhone.getState().allowed === null) {
    usePhone.setState({ allowed: apps.filter((a) => a.suggested).map((a) => a.id) });
  }
}

/** How many days are read again each time. Android forgets the details after about that long. */
const DAYS = 7;

/** Takes over the phone's numbers, and fills in the habits that are linked to them. */
export async function refreshUsage(today: ISODate) {
  if (!Guard.access().usage) return;
  const dates = recentDays(today, DAYS);
  const raw = await Guard.usage(dayBounds(dates, useStore.getState().settings.dayEndsAt));
  const feeds = JSON.parse(Guard.feedDays()) as Record<ISODate, Record<string, number>>;
  const fresh: Record<ISODate, DayUsage> = Object.fromEntries(dates.map((date, i) => [date, toDayUsage(raw[i], feeds[date] ?? null)]));
  usePhone.setState(({ usage }) => ({ usage: mergeUsage(usage, fresh, today) }));
  fillLinked(today);
}

export function fillLinked(today: ISODate) {
  const store = useStore.getState();
  for (const { habitId, date, entry } of linkedEntries(store, usePhone.getState(), today)) store.setEntry(habitId, date, entry);
}

const OWN = "app.habits2027";

/** A readable name, also for apps that are gone or have no icon on the home screen. */
export function appLabel(apps: PhoneApp[] | null, id: string): string {
  if (id === OWN) return "Habits 2027";
  const known = apps?.find((a) => a.id === id);
  if (known) return known.label;
  const last = id.split(".").at(-1)!;
  return last.charAt(0).toUpperCase() + last.slice(1);
}
