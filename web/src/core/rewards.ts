import { addDays, maxDate, periodOf } from "./dates";
import { streaks, tally } from "./habits";
import type { Entry, Habit, ISODate, Reward, Weekday } from "./types";

export interface RewardRound {
  /** Which period this is for, e.g. "2027-01". Streak rewards use "streak". */
  key: string;
  start: ISODate;
  end: ISODate;
  /** Units done so far, and how many are needed to unlock. */
  done: number;
  needed: number;
  /** How many more units can be missed before the target is out of reach. */
  slack: number;
  state: "locked" | "out-of-reach" | "ready" | "claimed";
}

type HabitEntries = Record<ISODate, Entry> | undefined;

/** Rounding guard: 70% of 10 must be 7, not 8 because of 7.000000001. */
function unitsNeeded(planned: number, percent: number): number {
  return Math.max(1, Math.ceil((planned * percent) / 100 - 1e-9));
}

function rateRound(
  reward: Reward,
  percent: number,
  habit: Habit,
  entries: HabitEntries,
  range: { key: string; start: ISODate; end: ISODate },
  today: ISODate,
): RewardRound {
  const { done, possible, planned } = tally(habit, entries, range.start, range.end, today);
  const needed = unitsNeeded(planned, percent);
  const slack = planned - needed - (possible - done);
  const claimed = reward.claims[range.key] !== undefined;
  return {
    ...range,
    done,
    needed,
    slack,
    state: claimed ? "claimed" : done >= needed ? "ready" : slack < 0 ? "out-of-reach" : "locked",
  };
}

/**
 * Every round of a reward from the day it was made until now, newest first.
 * A round unlocks the moment enough days are done, so a January reward can
 * unlock on the 22nd, and it stays claimable after January ends.
 */
export function rewardRounds(
  reward: Reward,
  habit: Habit | undefined,
  entries: HabitEntries,
  today: ISODate,
  weekStartsOn: Weekday,
): RewardRound[] {
  if (!habit) return [];
  const { rule } = reward;

  if (rule.type === "streak") {
    const { current, best } = streaks(habit, entries, today, reward.createdOn);
    const reached = best >= rule.length;
    const claimed = reward.claims.streak !== undefined;
    return [
      {
        key: "streak",
        start: reward.createdOn,
        end: today,
        done: reached ? rule.length : current,
        needed: rule.length,
        slack: 0,
        state: claimed ? "claimed" : reached ? "ready" : "locked",
      },
    ];
  }

  const rounds: RewardRound[] = [];
  let cursor = maxDate(reward.createdOn, habit.startDate);
  do {
    const range = periodOf(cursor, rule.period, weekStartsOn);
    const round = rateRound(reward, rule.percent, habit, entries, range, today);
    rounds.unshift(round);
    if (!reward.repeats && (round.state === "ready" || round.state === "claimed")) break;
    cursor = addDays(range.end, 1);
  } while (cursor <= today);
  return rounds;
}

/** The rounds worth showing: anything ready to claim, plus the one in progress. */
export function openRounds(rounds: RewardRound[]): { ready: RewardRound[]; current?: RewardRound } {
  return {
    ready: rounds.filter((r) => r.state === "ready"),
    current: rounds[0] && rounds[0].state !== "ready" ? rounds[0] : undefined,
  };
}
