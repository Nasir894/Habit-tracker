"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { addDays, daysBetween, eachDay, formatDate, weekdayOf, weekdayOrder } from "@/core/dates";
import { isLogged, isPlanned, scoreOf, statusOf, summarizeDay } from "@/core/habits";
import type { Entry, Habit, ISODate, Weekday } from "@/core/types";
import { weekdayName } from "@/components/pickers";
import { hue, levelColor } from "@/lib/colors";
import { cn } from "@/lib/utils";
import { useTip } from "./tip";

type Entries = Record<string, Record<ISODate, Entry>>;

const PARTLY = "color-mix(in oklab, var(--hue) 45%, var(--card))";
/** Weekdays named at the side, the same three GitHub uses. */
const NAMED: Weekday[] = [1, 3, 5];

interface Cell {
  /** Undefined for a day that has not come yet or has nothing planned. */
  color?: string;
  text: string;
}

function describe(date: ISODate, habits: Habit[], entries: Entries, habit: Habit | null, today: ISODate): Cell {
  if (habit) {
    const entry = entries[habit.id]?.[date];
    if (!isPlanned(habit, date)) return { text: "Not planned" };
    if (date > today || (date === today && !isLogged(habit, entry))) return { text: "Still to come" };
    const status = statusOf(habit, entry, date);
    if (status === "done") return { color: "var(--hue)", text: "Done" };
    if (status === "partial") return { color: PARTLY, text: `${Math.round(scoreOf(habit, entry) * 100)}% done` };
    return { color: "var(--level-0)", text: status === "missed" ? "Missed" : "Not logged" };
  }
  const { planned, done, logged, score } = summarizeDay(habits, entries, date);
  if (score === null) return { text: "Nothing planned" };
  if (date > today || (date === today && logged === 0)) return { text: "Still to come" };
  return { color: levelColor(score), text: `${done} of ${planned} habits done` };
}

/**
 * A whole year as one block of squares, a column per week, with a stronger colour for better days.
 * It fills the width it gets. When that is too narrow, it scrolls sideways.
 */
export function ActivityGraph({
  year,
  habits,
  entries,
  habit = null,
  today,
  selected,
  weekStartsOn,
  onPick,
  note,
}: {
  year: number;
  habits: Habit[];
  entries: Entries;
  /** Show one habit, or null for all habits together. */
  habit?: Habit | null;
  today: ISODate;
  /** The day the page is showing. */
  selected: ISODate;
  weekStartsOn: Weekday;
  onPick: (date: ISODate) => void;
  /** Shown under the squares, opposite the colour key. */
  note?: ReactNode;
}) {
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const inYear = (date: ISODate) => date >= first && date <= last;
  const lead = (weekdayOf(first) - weekStartsOn + 7) % 7;
  const weekOf = (date: ISODate) => Math.floor((daysBetween(first, date) + lead) / 7);

  const scroller = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState<ISODate | null>(null);
  const { show, hide, tip } = useTip();
  const days = useMemo(
    () => eachDay(first, last).map((date) => ({ date, ...describe(date, habits, entries, habit, today) })),
    [first, last, habits, entries, habit, today],
  );

  // Only one square is a tab stop. Arrow keys move between the rest.
  const home = inYear(selected) ? selected : inYear(today) ? today : first;
  const active = cursor && inYear(cursor) ? cursor : home;

  useEffect(() => {
    const box = scroller.current;
    const cell = box?.querySelector<HTMLElement>(`[data-date="${home}"]`);
    if (!box || !cell) return;
    const at = cell.offsetLeft - box.scrollLeft;
    if (at < 40 || at > box.clientWidth - 24) box.scrollLeft = cell.offsetLeft - box.clientWidth * 0.75;
  }, [home]);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = addDays(active, step);
    if (!inYear(next)) return;
    setCursor(next);
    scroller.current?.querySelector<HTMLElement>(`[data-date="${next}"]`)?.focus();
  };

  return (
    <div className="@container" style={habit ? hue(habit.color) : undefined}>
      <div
        ref={scroller}
        role="group"
        aria-label={`Every day of ${year}`}
        onKeyDown={onKeyDown}
        onPointerLeave={hide}
        className="relative -mx-1 overflow-x-auto px-1 pb-1.5 [scrollbar-width:thin]"
      >
        <div
          className="grid w-full min-w-max gap-[3px] [--square:15px] @xl:gap-[2px] @xl:[--square:8px] @4xl:gap-[3px]"
          style={{ gridTemplateColumns: `2.125rem repeat(${weekOf(last) + 1}, minmax(var(--square), 1fr))` }}
        >
          {/* Spans every column, and the grid is as wide as its squares, so the names can stay in view while scrolling. */}
          <div
            className="pointer-events-none sticky -left-1 z-10 col-span-full col-start-1 row-span-8 row-start-1 -ml-1 grid w-9 grid-rows-subgrid justify-self-start bg-card pl-1 text-xs text-muted-foreground"
            aria-hidden
          >
            {weekdayOrder(weekStartsOn).map((day, row) => (
              <span key={day} className="flex h-0 items-center self-center" style={{ gridRowStart: row + 2 }}>
                {NAMED.includes(day) && weekdayName(day)}
              </span>
            ))}
          </div>

          {Array.from({ length: 12 }, (_, month) => {
            const start = `${year}-${String(month + 1).padStart(2, "0")}-01`;
            // A week shared by two months belongs to the earlier one.
            const shared = month > 0 && weekdayOf(start) !== weekStartsOn;
            return (
              <span
                key={month}
                className="row-start-1 h-5 text-xs text-muted-foreground"
                style={{ gridColumn: `${weekOf(start) + (shared ? 3 : 2)} / span 3` }}
                aria-hidden
              >
                {formatDate(start, { month: "short" })}
              </span>
            );
          })}

          {days.map(({ date, color, text }) => {
            const label = formatDate(date, { weekday: "short", day: "numeric", month: "long" });
            return (
              <button
                key={date}
                type="button"
                data-date={date}
                tabIndex={date === active ? 0 : -1}
                aria-label={`${label}: ${text}`}
                aria-current={date === today ? "date" : undefined}
                aria-pressed={date === selected}
                onPointerEnter={(e) => show(e.currentTarget, text, label)}
                onFocus={(e) => {
                  setCursor(date);
                  if (e.currentTarget.matches(":focus-visible")) show(e.currentTarget, text, label);
                }}
                onBlur={hide}
                onClick={() => onPick(date)}
                className={cn(
                  "aspect-square rounded-[3px] outline-offset-1 outline-foreground hover:outline-1 focus-visible:outline-2 focus-visible:outline-ring",
                  !color && "bg-(--level-0)/45",
                  date === today && date !== selected && "outline-1 outline-muted-foreground",
                  date === selected && "outline-2 hover:outline-2",
                )}
                style={{
                  backgroundColor: color,
                  gridColumnStart: weekOf(date) + 2,
                  gridRowStart: ((weekdayOf(date) - weekStartsOn + 7) % 7) + 2,
                }}
              />
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-sm text-muted-foreground">
        <div>{note}</div>
        <Key habit={habit} />
      </div>
      {tip}
    </div>
  );
}

function Key({ habit }: { habit: Habit | null }) {
  const partial = habit?.kind === "check" && habit.parts.length > 1;
  const colors = !habit
    ? [0, 1, 2, 3, 4].map((level) => `var(--level-${level})`)
    : ["var(--level-0)", ...(partial ? [PARTLY] : []), "var(--hue)"];
  return (
    <div className="flex items-center gap-[3px]">
      <span className="mr-1.5">{habit ? "Missed" : "Less"}</span>
      {colors.map((color) => (
        <span key={color} className="size-3 rounded-[3px]" style={{ backgroundColor: color }} />
      ))}
      <span className="ml-1.5">{habit ? "Done" : "More"}</span>
    </div>
  );
}
