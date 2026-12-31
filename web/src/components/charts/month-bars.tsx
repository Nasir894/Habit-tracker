"use client";

import { formatDate } from "@/core/dates";
import { hue } from "@/lib/colors";
import { cn } from "@/lib/utils";
import type { HabitColor } from "@/core/types";
import { useTip } from "./tip";

export interface MonthRate {
  /** "2027-01" */
  key: string;
  percent: number | null;
  detail: string;
}

/** Success rate per month, with an optional dashed target line. */
export function MonthBars({
  months,
  target,
  color,
  current,
}: {
  months: MonthRate[];
  target?: number;
  color?: HabitColor;
  /** The month to label directly, usually this one. */
  current: string;
}) {
  const { show, hide, tip } = useTip();
  return (
    <div className="flex gap-2" style={color ? hue(color) : undefined}>
      <div className="flex h-40 flex-col justify-between text-right text-xs text-muted-foreground tabular-nums" aria-hidden>
        <span className="-translate-y-1/2">100%</span>
        <span>50%</span>
        <span className="translate-y-1/2">0%</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative h-40" onPointerLeave={hide}>
          {[0, 50, 100].map((at) => (
            <div key={at} className={cn("absolute inset-x-0 h-px bg-border", at === 0 && "bg-input")} style={{ bottom: `${at}%` }} />
          ))}
          <div className="absolute inset-0 grid grid-cols-12">
            {months.map((month) => {
              const name = formatDate(`${month.key}-01`, { month: "long", year: "numeric" });
              const value = month.percent === null ? "No data yet" : `${Math.round(month.percent)}%`;
              return (
                <div
                  key={month.key}
                  tabIndex={month.percent === null ? undefined : 0}
                  role="img"
                  aria-label={`${name}: ${value}. ${month.detail}`}
                  onPointerEnter={(e) => show(e.currentTarget, value, `${name}. ${month.detail}`)}
                  onFocus={(e) => show(e.currentTarget, value, `${name}. ${month.detail}`)}
                  onBlur={hide}
                  className="group relative flex items-end justify-center rounded-sm outline-none focus-visible:bg-muted hover:bg-muted/60"
                >
                  {month.percent !== null && (
                    <div
                      className={cn(
                        "relative w-3/5 max-w-6 rounded-t-[4px] transition-[filter] group-hover:brightness-110",
                        color ? "bg-(--hue)" : "bg-primary",
                      )}
                      style={{ height: `${month.percent}%`, minHeight: month.percent > 0 ? 3 : 0 }}
                    >
                      {month.key === current && month.percent < 92 && (
                        <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-semibold">{value}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {target !== undefined && (
            <div className="pointer-events-none absolute inset-x-0" style={{ bottom: `${target}%` }}>
              <svg className="block h-[2px] w-full" aria-hidden>
                <line x1="0" y1="1" x2="100%" y2="1" strokeWidth="1.5" strokeDasharray="6 4" className="stroke-muted-foreground" />
              </svg>
              <span className="absolute right-0 bottom-1 rounded-sm bg-card px-1 text-xs text-muted-foreground">
                Target {target}%
              </span>
            </div>
          )}
        </div>
        <div className="mt-1.5 grid grid-cols-12 text-center text-xs text-muted-foreground" aria-hidden>
          {months.map((month) => (
            <span key={month.key} className={cn(month.key === current && "font-semibold text-foreground")}>
              <span className="sm:hidden">{formatDate(`${month.key}-01`, { month: "narrow" })}</span>
              <span className="hidden sm:inline">{formatDate(`${month.key}-01`, { month: "short" })}</span>
            </span>
          ))}
        </div>
      </div>
      {tip}
    </div>
  );
}
