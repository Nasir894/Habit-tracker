"use client";

import { formatDate } from "@/core/dates";
import { unitName, unitsPerDay } from "@/core/habits";
import type { RewardRound } from "@/core/rewards";
import type { RewardView } from "@/lib/rewards";

export function roundName(view: RewardView, round: RewardRound): string {
  const { rule } = view.reward;
  if (rule.type === "streak") return `${rule.length} in a row`;
  if (rule.period === "month") return formatDate(round.start, { month: "long", year: "numeric" });
  if (rule.period === "year") return round.start.slice(0, 4);
  return `${formatDate(round.start, { day: "numeric", month: "short" })} to ${formatDate(round.end, { day: "numeric", month: "short" })}`;
}

/** Progress towards one round of a reward, and how much room is left for misses. */
export function RewardMeter({ view, round }: { view: RewardView; round: RewardRound }) {
  const { habit, reward } = view;
  const isStreak = reward.rule.type === "streak";
  const share = Math.min(1, round.done / round.needed);
  const units = unitName(habit, round.needed);
  return (
    <div className="mt-2">
      <div
        role="progressbar"
        aria-label={`Progress for ${reward.title}`}
        aria-valuemin={0}
        aria-valuemax={round.needed}
        aria-valuenow={round.done}
        className="h-2.5 overflow-hidden rounded-full bg-reward/20"
      >
        <div className="h-full rounded-full bg-reward transition-[width] duration-500" style={{ width: `${share * 100}%` }} />
      </div>
      <p className="mt-2 text-sm">
        <span className="font-semibold">
          {round.done} of {round.needed} {isStreak && unitsPerDay(habit) > 1 ? "days" : units}
        </span>
        {isStreak ? " in a row" : ""}
      </p>
      {!isStreak && (
        <p className="text-sm text-muted-foreground">
          {round.state === "out-of-reach"
            ? `Out of reach for ${roundName(view, round)}. The next chance starts after it.`
            : round.slack === 0
              ? "No room for a miss now."
              : `You can still miss ${round.slack} ${unitName(habit, round.slack)}.`}
        </p>
      )}
    </div>
  );
}
