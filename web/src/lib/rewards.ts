"use client";

import { useMemo } from "react";
import { type RewardView, rewardViews } from "@/core/rewards";
import type { ISODate } from "@/core/types";
import { useStore } from "./store";

export function useRewardViews(today: ISODate): RewardView[] {
  const rewards = useStore((s) => s.rewards);
  const habits = useStore((s) => s.habits);
  const entries = useStore((s) => s.entries);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  return useMemo(() => rewardViews(rewards, habits, entries, today, weekStartsOn), [rewards, habits, entries, today, weekStartsOn]);
}
