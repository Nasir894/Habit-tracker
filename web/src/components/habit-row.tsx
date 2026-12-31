"use client";

import { CheckIcon, FlameIcon, MinusIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { clockOf, formatDuration, formatTime } from "@/core/dates";
import { activeHabits, scoreOf, streaks, summarizeDay, windowOffset } from "@/core/habits";
import type { AvoidHabit, CheckHabit, Entry, Habit, ISODate, WindowHabit } from "@/core/types";
import { HabitTile } from "@/components/habit-tile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hue } from "@/lib/colors";
import { celebrate } from "@/lib/confetti";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/** Saves an entry, and celebrates when it completes the whole of today. */
function useLog(habit: Habit, date: ISODate, today: ISODate) {
  return (entry: Entry | null) => {
    const before = useStore.getState();
    const wasFull = isFullDay(before.habits, before.entries, date);
    before.setEntry(habit.id, date, entry);
    const after = useStore.getState();
    if (date === today && !wasFull && isFullDay(after.habits, after.entries, date)) celebrate();
  };
}

function isFullDay(habits: Habit[], entries: Record<string, Record<ISODate, Entry>>, date: ISODate) {
  const day = summarizeDay(activeHabits(habits), entries, date);
  return day.planned > 0 && day.done === day.planned;
}

export function describeHabit(habit: Habit): string {
  switch (habit.kind) {
    case "window":
      return `${formatTime(habit.start)} to ${formatTime(habit.end)}`;
    case "check":
      return habit.parts.length > 0 ? `${habit.parts.length} times a day` : "Once a day";
    case "avoid":
      return habit.limitMinutes === null ? "None at all" : `Up to ${formatDuration(habit.limitMinutes)}`;
  }
}

/** What to say about the logged day, for habits whose controls do not already show it. */
function resultText(habit: Habit, entry: Entry | undefined): string | null {
  if (habit.kind === "window" && entry?.time) {
    const offset = windowOffset(habit, entry.time);
    if (offset === 0) return "On time";
    return `${formatDuration(Math.abs(offset))} ${offset > 0 ? "late" : "early"}`;
  }
  if (habit.kind === "check" && habit.parts.length > 0) {
    return `${habit.parts.filter((p) => entry?.parts?.includes(p)).length} of ${habit.parts.length} done`;
  }
  if (habit.kind === "avoid" && habit.limitMinutes !== null && entry?.minutes !== undefined) {
    const left = habit.limitMinutes - entry.minutes;
    return left >= 0 ? `${formatDuration(left)} left` : `${formatDuration(-left)} over`;
  }
  return null;
}

/** One habit on one day: its square, its streak and the controls to log it. */
export function HabitRow({ habit, date, today }: { habit: Habit; date: ISODate; today: ISODate }) {
  const entries = useStore((s) => s.entries[habit.id]);
  const entry = entries?.[date];
  const log = useLog(habit, date, today);
  const score = scoreOf(habit, entry);
  const { current } = streaks(habit, entries, today);
  const result = resultText(habit, entry);

  return (
    <li className="px-4 py-3.5 sm:px-5" style={hue(habit.color)}>
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-3">
        <HabitTile habit={habit} score={score} />
        <div className="min-w-0 flex-1 basis-40">
          <Link
            href={`/habits/view?id=${habit.id}`}
            className="font-semibold underline-offset-4 outline-none hover:underline focus-visible:underline"
          >
            {habit.name}
          </Link>
          <p className="flex flex-wrap items-center gap-x-2.5 text-sm text-muted-foreground">
            <span>{result ?? describeHabit(habit)}</span>
            {current > 1 && (
              <span className="flex items-center gap-1">
                <FlameIcon weight="fill" className="size-4 text-reward" aria-hidden />
                {current} in a row
              </span>
            )}
          </p>
        </div>
        {habit.kind === "window" && <WindowControl habit={habit} entry={entry} log={log} live={date === today} />}
        {habit.kind === "check" && habit.parts.length === 0 && (
          <CheckControl habit={habit} checked={entry?.done === true} onToggle={() => log(entry?.done ? null : { done: true })} />
        )}
        {habit.kind === "check" && habit.parts.length > 0 && <PartsControl habit={habit} entry={entry} log={log} />}
        {habit.kind === "avoid" && habit.limitMinutes === null && <CleanControl habit={habit} entry={entry} log={log} />}
        {habit.kind === "avoid" && habit.limitMinutes !== null && (
          <MinutesControl habit={habit} limit={habit.limitMinutes} entry={entry} log={log} />
        )}
      </div>
    </li>
  );
}

type Log = (entry: Entry | null) => void;

function WindowControl({ habit, entry, log, live }: { habit: WindowHabit; entry?: Entry; log: Log; live: boolean }) {
  return (
    <div className="flex w-full items-center gap-1.5 sm:w-auto">
      {live && !entry?.time && (
        <Button className="flex-1 sm:flex-none" onClick={() => log({ time: clockOf(new Date()) })}>
          Now
        </Button>
      )}
      <Input
        type="time"
        aria-label={`Time for ${habit.name}`}
        value={entry?.time ?? ""}
        onChange={(e) => e.target.value && log({ time: e.target.value })}
        className="flex-1 tabular-nums sm:w-32 sm:flex-none"
      />
      {entry?.time && (
        <Button size="icon" variant="ghost" aria-label={`Clear time for ${habit.name}`} onClick={() => log(null)}>
          <XIcon aria-hidden />
        </Button>
      )}
    </div>
  );
}

function CheckControl({ habit, checked, onToggle }: { habit: CheckHabit; checked: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={`${habit.name} done`}
      onClick={onToggle}
      className={cn(
        "flex size-11 items-center justify-center rounded-lg border-2 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
        checked ? "border-(--hue) bg-(--hue) text-(--on-hue)" : "border-input text-transparent hover:border-(--hue) hover:text-muted-foreground",
      )}
    >
      <CheckIcon weight="bold" className="size-5" aria-hidden />
    </button>
  );
}

function PartsControl({ habit, entry, log }: { habit: CheckHabit; entry?: Entry; log: Log }) {
  const done = habit.parts.filter((p) => entry?.parts?.includes(p));
  return (
    <div
      className="grid w-full gap-1.5 sm:pl-[3.625rem]"
      style={{ gridTemplateColumns: habit.parts.length <= 5 ? `repeat(${habit.parts.length}, minmax(0, 1fr))` : "repeat(auto-fill, minmax(4.75rem, 1fr))" }}
    >
      {habit.parts.map((part) => {
        const on = done.includes(part);
        return (
          <button
            key={part}
            type="button"
            role="checkbox"
            aria-checked={on}
            onClick={() => {
              const next = on ? done.filter((p) => p !== part) : [...done, part];
              log(next.length > 0 ? { parts: next } : null);
            }}
            className={cn(
              "flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-md border px-1 text-[0.8125rem] font-medium outline-none sm:h-10 sm:flex-row sm:gap-1.5 sm:text-sm transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
              on ? "border-(--hue) bg-(--hue)/18" : "border-input text-muted-foreground hover:border-(--hue) hover:text-foreground",
            )}
          >
            <CheckIcon weight="bold" className={cn("size-3.5 shrink-0", !on && "opacity-0 sm:hidden")} aria-hidden />
            <span className="max-w-full truncate">{part}</span>
          </button>
        );
      })}
    </div>
  );
}

function CleanControl({ habit, entry, log }: { habit: AvoidHabit; entry?: Entry; log: Log }) {
  return (
    <div role="group" aria-label={habit.name} className="grid w-full grid-cols-2 gap-1.5 sm:w-auto">
      <Choice on={entry?.clean === true} onClick={() => log(entry?.clean === true ? null : { clean: true })}>
        {entry?.clean === true && <CheckIcon weight="bold" className="size-4" aria-hidden />}
        Stayed away
      </Choice>
      <Choice muted on={entry?.clean === false} onClick={() => log(entry?.clean === false ? null : { clean: false })}>
        Slipped
      </Choice>
    </div>
  );
}

function Choice({ on, muted, onClick, children }: { on: boolean; muted?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "flex h-10 items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
        on
          ? muted
            ? "border-foreground/40 bg-secondary"
            : "border-(--hue) bg-(--hue)/18"
          : "border-input text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

const STEP = 15;

function MinutesControl({ habit, limit, entry, log }: { habit: AvoidHabit; limit: number; entry?: Entry; log: Log }) {
  const minutes = entry?.minutes;
  const over = minutes !== undefined && minutes > limit;
  return (
    <div className="flex w-full items-center gap-1.5 sm:w-auto">
      {minutes === undefined ? (
        <Button size="sm" variant="outline" className="h-10 flex-1" onClick={() => log({ minutes: 0 })}>
          None so far
        </Button>
      ) : (
        <Button
          size="icon-lg"
          variant="outline"
          aria-label={minutes === 0 ? `Clear ${habit.name}` : `Take 15 minutes off ${habit.name}`}
          onClick={() => log(minutes === 0 ? null : { minutes: Math.max(0, minutes - STEP) })}
        >
          {minutes === 0 ? <XIcon aria-hidden /> : <MinusIcon aria-hidden />}
        </Button>
      )}
      {minutes !== undefined && (
        <div className="flex-1 px-1 text-center sm:w-20 sm:flex-none sm:px-0">
          <p className="text-sm font-semibold tabular-nums">{formatDuration(minutes)}</p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-(--hue)/20">
            <div
              className={cn("h-full rounded-full transition-[width]", over ? "bg-destructive" : "bg-(--hue)")}
              style={{ width: `${Math.min(100, (minutes / limit) * 100)}%` }}
            />
          </div>
        </div>
      )}
      <Button
        size="icon-lg"
        variant="outline"
        aria-label={`Add 15 minutes to ${habit.name}`}
        onClick={() => log({ minutes: Math.min(1440, (minutes ?? 0) + STEP) })}
      >
        <PlusIcon aria-hidden />
      </Button>
    </div>
  );
}
