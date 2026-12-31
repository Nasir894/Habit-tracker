import { useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import { dayOf } from "@core/dates";
import { rewardViews, type RewardView } from "@core/rewards";
import type { ISODate } from "@core/types";
import { useStore } from "./store";

/** The current time, refreshed on a timer and when the app comes back into view. */
export function useNow(everyMs = 15_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, everyMs);
    const watch = AppState.addEventListener("change", (state) => state === "active" && tick());
    return () => {
      clearInterval(timer);
      watch.remove();
    };
  }, [everyMs]);
  return now;
}

export function useToday(): ISODate {
  const dayEndsAt = useStore((s) => s.settings.dayEndsAt);
  return dayOf(useNow(), dayEndsAt);
}

export function useRewardViews(today: ISODate): RewardView[] {
  const rewards = useStore((s) => s.rewards);
  const habits = useStore((s) => s.habits);
  const entries = useStore((s) => s.entries);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  return useMemo(() => rewardViews(rewards, habits, entries, today, weekStartsOn), [rewards, habits, entries, today, weekStartsOn]);
}
