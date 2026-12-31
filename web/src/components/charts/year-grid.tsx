"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { addDays, eachDay, formatDate, periodOf, weekdayOf } from "@/core/dates";
import { statusOf, summarizeDay } from "@/core/habits";
import type { Entry, Habit, ISODate, Weekday } from "@/core/types";
import { hue, levelColor } from "@/lib/colors";
import { cn } from "@/lib/utils";
import { useTip } from "./tip";

interface Cell {
  /** Undefined means an empty square: a future day or a day with nothing planned. */
  color?: string;
  text: string;
  upcoming?: boolean;
}

function describe(
  date: ISODate,
  habits: Habit[],
  entries: Record<string, Record<ISODate, Entry>>,
  habit: Habit | null,
  today: ISODate,
): Cell {
  if (habit) {
    const status = statusOf(habit, entries[habit.id]?.[date], date);
    if (status === "off") return { text: "Not planned" };
    if (status === "done") return { color: "var(--hue)", text: "Done" };
    if (status === "partial") return { color: "color-mix(in oklab, var(--hue) 45%, var(--card))", text: "Partly done" };
    if (status === "missed") return { color: "var(--level-0)", text: "Missed" };
    return date >= today ? { text: "Still to come", upcoming: true } : { color: "var(--level-0)", text: "Not logged" };
  }
  const { planned, done, logged, score } = summarizeDay(habits, entries, date);
  if (score === null) return { text: "Nothing planned" };
  if (date > today || (date === today && logged === 0)) return { text: "Still to come", upcoming: true };
  return { color: levelColor(score), text: `${done} of ${planned} habits done` };
}

/** All days of a year as squares, one small calendar per month. */
export function YearGrid({
  year,
  habits,
  entries,
  habit,
  today,
  weekStartsOn,
  onPick,
}: {
  year: number;
  habits: Habit[];
  entries: Record<string, Record<ISODate, Entry>>;
  /** Show one habit, or null for all habits together. */
  habit: Habit | null;
  today: ISODate;
  weekStartsOn: Weekday;
  onPick: (date: ISODate) => void;
}) {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const [cursor, setCursor] = useState<ISODate | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const { show, hide, tip } = useTip();

  // Only one square is a tab stop. Arrow keys move between the rest.
  const inYear = (date: ISODate | null) => date !== null && date >= first && date <= last;
  const active = inYear(cursor) ? cursor! : inYear(today) ? today : first;

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = addDays(active, step);
    if (!inYear(next)) return;
    setCursor(next);
    root.current?.querySelector<HTMLElement>(`[data-date="${next}"]`)?.focus();
  };

  return (
    <div
      ref={root}
      onKeyDown={onKeyDown}
      onPointerLeave={hide}
      className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3 xl:grid-cols-4"
      style={habit ? hue(habit.color) : undefined}
    >
      {Array.from({ length: 12 }, (_, month) => {
        const range = periodOf(`${year}-${String(month + 1).padStart(2, "0")}-01`, "month");
        const lead = (weekdayOf(range.start) - weekStartsOn + 7) % 7;
        return (
          <section key={range.key} aria-label={formatDate(range.start, { month: "long", year: "numeric" })}>
            <h3 className="mb-2 text-sm font-semibold">{formatDate(range.start, { month: "long" })}</h3>
            <div className="grid grid-cols-7 gap-[3px]">
              {eachDay(range.start, range.end).map((date, i) => {
                const cell = describe(date, habits, entries, habit, today);
                const label = formatDate(date, { weekday: "short", day: "numeric", month: "long" });
                const reveal = (target: Element) => show(target, cell.text, label);
                return (
                  <button
                    key={date}
                    type="button"
                    data-date={date}
                    tabIndex={date === active ? 0 : -1}
                    aria-label={`${label}: ${cell.text}`}
                    onPointerEnter={(e) => reveal(e.currentTarget)}
                    onFocus={(e) => {
                      setCursor(date);
                      reveal(e.currentTarget);
                    }}
                    onBlur={hide}
                    onClick={() => onPick(date)}
                    className={cn(
                      "aspect-square rounded-[4px] outline-offset-1 transition-transform hover:scale-115 focus-visible:outline-2 focus-visible:outline-ring",
                      !cell.color && (cell.upcoming ? "border border-input" : "border border-dashed border-border"),
                      date === today && "ring-2 ring-foreground ring-offset-1 ring-offset-card",
                    )}
                    style={{ backgroundColor: cell.color, gridColumnStart: i === 0 ? lead + 1 : undefined }}
                  />
                );
              })}
            </div>
          </section>
        );
      })}
      {tip}
    </div>
  );
}

export function YearLegend({ habit }: { habit: Habit | null }) {
  if (habit) {
    return (
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground" style={hue(habit.color)}>
        <Key color="var(--hue)">Done</Key>
        {habit.kind === "check" && habit.parts.length > 1 && (
          <Key color="color-mix(in oklab, var(--hue) 45%, var(--card))">Partly done</Key>
        )}
        <Key color="var(--level-0)">Missed or not logged</Key>
      </ul>
    );
  }
  return (
    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <span className="mr-1">Nothing done</span>
      {[0, 1, 2, 3, 4].map((level) => (
        <span key={level} className="size-3.5 rounded-[4px]" style={{ backgroundColor: `var(--level-${level})` }} />
      ))}
      <span className="ml-1">Everything done</span>
    </div>
  );
}

function Key({ color, children }: { color: string; children: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className="size-3.5 rounded-[4px]" style={{ backgroundColor: color }} />
      {children}
    </li>
  );
}
