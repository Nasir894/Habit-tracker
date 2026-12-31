"use client";

import { ArrowCounterClockwiseIcon, FlameIcon, PlusIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";
import { formatDate, periodOf } from "@/core/dates";
import { activeHabits, recentDays, scoreOf, statusOf, streaks, tally } from "@/core/habits";
import type { Habit, ISODate } from "@/core/types";
import { HabitDialog } from "@/components/habit-form";
import { describeHabit } from "@/components/habit-row";
import { HabitTile } from "@/components/habit-tile";
import { Empty, PageHeader } from "@/components/page-header";
import { describeDays } from "@/components/pickers";
import { Button } from "@/components/ui/button";
import { hue } from "@/lib/colors";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function HabitsPage() {
  const today = useToday();
  const all = useStore((s) => s.habits);
  const saveHabit = useStore((s) => s.saveHabit);
  const [adding, setAdding] = useState(false);
  const habits = activeHabits(all);
  const paused = all.filter((h) => h.archived);
  const add = (
    <Button onClick={() => setAdding(true)}>
      <PlusIcon weight="bold" aria-hidden />
      New habit
    </Button>
  );

  return (
    <>
      <PageHeader title="Habits" action={habits.length > 0 && add}>
        How each habit is going in {formatDate(today, { month: "long" })}. Open one to see its history or fix a past day.
      </PageHeader>

      {habits.length === 0 ? (
        <Empty title="No habits yet" action={add}>
          Pick something small that you can do every day.
        </Empty>
      ) : (
        <ul className="grid gap-3">
          {habits.map((habit) => (
            <HabitCard key={habit.id} habit={habit} today={today} />
          ))}
        </ul>
      )}

      {paused.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-bold">Paused</h2>
          <ul className="divide-y rounded-xl border bg-card">
            {paused.map((habit) => (
              <li key={habit.id} className="flex items-center gap-3.5 px-4 py-3">
                <HabitTile habit={habit} />
                <Link href={`/habits/view?id=${habit.id}`} className="flex-1 font-semibold underline-offset-4 hover:underline">
                  {habit.name}
                </Link>
                <Button size="sm" variant="outline" onClick={() => saveHabit({ ...habit, archived: false })}>
                  <ArrowCounterClockwiseIcon aria-hidden />
                  Resume
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <HabitDialog open={adding} onOpenChange={setAdding} today={today} />
    </>
  );
}

function HabitCard({ habit, today }: { habit: Habit; today: ISODate }) {
  const entries = useStore((s) => s.entries[habit.id]);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const month = periodOf(today, "month");
  const { percent } = tally(habit, entries, month.start, month.end, today);
  const { current } = streaks(habit, entries, today);
  const met = percent !== null && percent >= habit.target;

  return (
    <li style={hue(habit.color)}>
      <Link
        href={`/habits/view?id=${habit.id}`}
        className="grid items-center gap-x-6 gap-y-4 rounded-xl border bg-card p-4 outline-none transition-colors hover:border-input focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:p-5 lg:grid-cols-[minmax(0,1fr)_16rem_auto]"
      >
        <div className="flex items-center gap-3.5">
          <HabitTile habit={habit} score={scoreOf(habit, entries?.[today])} />
          <div className="min-w-0">
            <p className="font-semibold">{habit.name}</p>
            <p className="flex flex-wrap gap-x-2.5 text-sm text-muted-foreground">
              <span>
                {describeHabit(habit)}
                {habit.days.length < 7 && `, ${describeDays(habit.days, weekStartsOn).replace(/^Week/, "week")}`}
              </span>
              {current > 1 && (
                <span className="flex items-center gap-1">
                  <FlameIcon weight="fill" className="size-4 text-reward" aria-hidden />
                  {current} in a row
                </span>
              )}
            </p>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between text-sm">
            <span className="font-semibold">{percent === null ? "Not started" : `${Math.round(percent)}%`}</span>
            <span className="text-muted-foreground">
              {met ? "Above your" : "Target"} {habit.target}%{met && " target"}
            </span>
          </div>
          <div className="relative h-2.5 rounded-full bg-(--hue)/18">
            <div className="h-full rounded-full bg-(--hue) transition-[width] duration-500" style={{ width: `${percent ?? 0}%` }} />
            <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground" style={{ left: `${habit.target}%` }} aria-hidden />
          </div>
        </div>

        <RecentSquares habit={habit} today={today} />
      </Link>
    </li>
  );
}

function RecentSquares({ habit, today }: { habit: Habit; today: ISODate }) {
  const entries = useStore((s) => s.entries[habit.id]);
  const days = recentDays(today, 14);
  const done = days.filter((d) => statusOf(habit, entries?.[d], d) === "done").length;
  return (
    <div role="img" aria-label={`${done} of the last 14 days fully done`} className="flex gap-[3px]">
      {days.map((date) => {
        const status = statusOf(habit, entries?.[date], date);
        const waiting = status === "off" || (status === "open" && date === today);
        return (
          <span
            key={date}
            className={cn("relative size-4 overflow-hidden rounded-[4px]", waiting ? "border border-input" : "bg-(--level-0)")}
          >
            <span className="absolute inset-x-0 bottom-0 bg-(--hue)" style={{ height: `${status === "off" ? 0 : scoreOf(habit, entries?.[date]) * 100}%` }} />
          </span>
        );
      })}
    </div>
  );
}
