"use client";

import { formatDate, formatTime, fromMinutes } from "@/core/dates";
import { recentDays, scoreOf, windowBounds, windowMinutes } from "@/core/habits";
import type { Entry, ISODate, WindowHabit } from "@/core/types";
import { hue } from "@/lib/colors";
import { cn } from "@/lib/utils";
import { useTip } from "./tip";

/** The logged time on each of the last 30 days, against the window you aim for. */
export function TimeDots({
  habit,
  entries,
  today,
}: {
  habit: WindowHabit;
  entries: Record<ISODate, Entry> | undefined;
  today: ISODate;
}) {
  const { show, hide, tip } = useTip();
  const days = recentDays(today, 30);
  const [start, end] = windowBounds(habit);
  const points = days.flatMap((date, i) => {
    const entry = entries?.[date];
    return entry?.time ? [{ date, i, time: entry.time, at: windowMinutes(habit, entry.time), hit: scoreOf(habit, entry) === 1 }] : [];
  });

  // Leave room around the window, and stretch the scale to fit every dot.
  const low = Math.floor(Math.min(start - 45, ...points.map((p) => p.at - 15)) / 30) * 30;
  const high = Math.ceil(Math.max(end + 45, ...points.map((p) => p.at + 15)) / 30) * 30;
  const y = (at: number) => ((at - low) / (high - low)) * 100;

  if (points.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Your logged times will show up here.</p>;
  }

  return (
    <div style={hue(habit.color)}>
      <ul className="mb-3 flex gap-4 text-sm text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-(--hue)" /> Counted
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-(--hue)" /> Did not count
        </li>
      </ul>
      <div className="flex gap-2">
        <div className="relative h-48 w-16 text-right text-xs text-muted-foreground tabular-nums" aria-hidden>
          {[start, end].map((at) => (
            <span key={at} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${y(at)}%` }}>
              {formatTime(fromMinutes(at))}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-48 border-b border-input" onPointerLeave={hide}>
            <div
              className="absolute inset-x-0 border-y border-(--hue)/40 bg-(--hue)/10"
              style={{ top: `${y(start)}%`, height: `${y(end) - y(start)}%` }}
            />
            {points.map((p) => {
              const label = formatDate(p.date, { weekday: "short", day: "numeric", month: "long" });
              const reveal = (target: Element) => show(target, formatTime(p.time), label);
              return (
                <div
                  key={p.date}
                  tabIndex={0}
                  role="img"
                  aria-label={`${label}: ${formatTime(p.time)}, ${p.hit ? "counted" : "did not count"}`}
                  onPointerEnter={(e) => reveal(e.currentTarget)}
                  onFocus={(e) => reveal(e.currentTarget)}
                  onBlur={hide}
                  className="absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  style={{ left: `${((p.i + 0.5) / days.length) * 100}%`, top: `${y(p.at)}%` }}
                >
                  <span
                    className={cn(
                      "size-2.5 rounded-full ring-2 ring-card",
                      p.hit ? "bg-(--hue)" : "border-2 border-(--hue) bg-card",
                    )}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted-foreground" aria-hidden>
            <span>{formatDate(days[0], { day: "numeric", month: "short" })}</span>
            <span>Today</span>
          </div>
        </div>
      </div>
      {tip}
    </div>
  );
}
