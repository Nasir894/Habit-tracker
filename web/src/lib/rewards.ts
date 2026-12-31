"use client";

import { useMemo } from "react";
import { openRounds, rewardRounds, type RewardRound } from "@/core/rewards";
import type { Habit, ISODate, Reward } from "@/core/types";
import { useStore } from "./store";

export interface RewardView {
  reward: Reward;
  habit: Habit;
  rounds: RewardRound[];
  ready: RewardRound[];
  current?: RewardRound;
}

/** Every reward with its habit and how far along it is. */
export function useRewardViews(today: ISODate): RewardView[] {
  const rewards = useStore((s) => s.rewards);
  const habits = useStore((s) => s.habits);
  const entries = useStore((s) => s.entries);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  return useMemo(
    () =>
      rewards.flatMap((reward) => {
        const habit = habits.find((h) => h.id === reward.habitId);
        if (!habit) return [];
        const rounds = rewardRounds(reward, habit, entries[habit.id], today, weekStartsOn);
        return [{ reward, habit, rounds, ...openRounds(rounds) }];
      }),
    [rewards, habits, entries, today, weekStartsOn],
  );
}
