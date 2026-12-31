"use client";

import { CheckIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { daySegments } from "@/core/blocks";
import { formatDate, formatTime, fromMinutes } from "@/core/dates";
import type { Block, ISODate } from "@/core/types";
import { hue } from "@/lib/colors";
import { cn } from "@/lib/utils";

const HOUR = 48;
const SNAP = 30;

interface Drag {
  date: ISODate;
  from: number;
  to: number;
}

/** A calendar of time blocks for one or more days. Click or drag on a free spot to add one. */
export function BlockGrid({
  days,
  blocks,
  kept,
  today,
  nowMinutes,
  onAdd,
  onEdit,
}: {
  days: ISODate[];
  blocks: Block[];
  kept: Record<ISODate, string[]>;
  today: ISODate;
  /** Minutes since midnight on the real calendar day `nowDate`. */
  nowMinutes: { date: ISODate; at: number };
  onAdd: (date: ISODate, start: string, end: string) => void;
  onEdit: (block: Block) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const byMouse = useRef(false);

  // Open on the morning rather than at midnight.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 6.5 * HOUR });
  }, []);

  useEffect(() => {
    const cancel = () => setDrag(null);
    window.addEventListener("pointerup", cancel);
    return () => window.removeEventListener("pointerup", cancel);
  }, []);

  const minuteAt = (event: { clientY: number; currentTarget: Element }) => {
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top;
    return Math.min(1440 - SNAP, Math.max(0, Math.floor((y / HOUR) * (60 / SNAP)) * SNAP));
  };

  const finish = (date: ISODate, at: number) => {
    const from = drag ? Math.min(drag.from, at) : at;
    const to = drag && drag.from !== at ? Math.max(drag.from, at) + SNAP : from + 60;
    setDrag(null);
    onAdd(date, fromMinutes(from), fromMinutes(Math.min(to, 1440)));
  };

  const onDrag = (event: PointerEvent<HTMLElement>) => {
    if (drag) setDrag({ ...drag, to: minuteAt(event) });
  };

  const columns = { gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <div ref={scroller} className="relative h-[70dvh] min-h-96 overflow-y-auto overscroll-contain rounded-xl border bg-card">
      <div className="sticky top-0 z-20 grid border-b bg-card" style={columns}>
        <span />
        {days.map((date) => (
          <div key={date} className="flex flex-col items-center gap-0.5 py-2 text-sm">
            <span className="text-muted-foreground">{formatDate(date, { weekday: "short" })}</span>
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-md font-heading text-base font-bold",
                date === today && "bg-primary text-primary-foreground",
              )}
            >
              {Number(date.slice(8))}
            </span>
          </div>
        ))}
      </div>

      <div className="relative grid" style={{ ...columns, height: 24 * HOUR }}>
        <div aria-hidden>
          {Array.from({ length: 23 }, (_, i) => (
            <span
              key={i}
              className="absolute w-12 -translate-y-1/2 text-right text-xs text-muted-foreground tabular-nums"
              style={{ top: (i + 1) * HOUR }}
            >
              {formatTime(fromMinutes((i + 1) * 60)).replace(":00", "")}
            </span>
          ))}
        </div>
        {days.map((date) => (
          <div
            key={date}
            data-day={date}
            className="relative cursor-cell border-l"
            style={{ backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${HOUR - 1}px, var(--border) ${HOUR - 1}px ${HOUR}px)` }}
            onPointerDown={(e) => {
              byMouse.current = e.pointerType === "mouse";
              if (!byMouse.current || e.button !== 0) return;
              const at = minuteAt(e);
              setDrag({ date, from: at, to: at });
            }}
            onPointerMove={onDrag}
            onPointerUp={(e) => {
              if (e.pointerType !== "mouse" || drag?.date !== date) return;
              e.stopPropagation();
              finish(date, minuteAt(e));
            }}
            onClick={(e) => {
              // Mouse adds are handled on release above. This covers taps.
              if (!byMouse.current) finish(date, minuteAt(e));
            }}
          >
            {drag?.date === date && drag.from !== drag.to && (
              <div
                className="pointer-events-none absolute inset-x-1 z-10 rounded-md border-2 border-primary bg-primary/15 px-2 py-1 text-xs font-medium"
                style={{
                  top: (Math.min(drag.from, drag.to) / 60) * HOUR,
                  height: ((Math.abs(drag.to - drag.from) + SNAP) / 60) * HOUR,
                }}
              >
                {formatTime(fromMinutes(Math.min(drag.from, drag.to)))} to{" "}
                {formatTime(fromMinutes(Math.max(drag.from, drag.to) + SNAP))}
              </div>
            )}
            {daySegments(blocks, date).map((s) => {
              const isKept = kept[s.date]?.includes(s.block.id);
              const height = ((s.to - s.from) / 60) * HOUR;
              return (
                <button
                  key={`${s.block.id}-${s.date}`}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(s.block);
                  }}
                  aria-label={`${s.block.title}, ${formatTime(s.block.start)} to ${formatTime(s.block.end)}${isKept ? ", kept" : ""}. Edit`}
                  className="absolute z-10 flex cursor-pointer flex-col overflow-hidden rounded-md border-l-4 border-(--hue) bg-[color-mix(in_oklab,var(--hue)_20%,var(--card))] px-2 text-left text-xs leading-tight outline-none hover:brightness-97 focus-visible:ring-2 focus-visible:ring-ring dark:hover:brightness-115"
                  style={{
                    ...hue(s.block.color),
                    top: (s.from / 60) * HOUR + 1,
                    height: Math.max(18, height - 3),
                    left: `calc(${(s.lane / s.lanes) * 100}% + 2px)`,
                    width: `calc(${100 / s.lanes}% - 4px)`,
                    paddingTop: height > 30 ? 5 : 2,
                  }}
                >
                  <span className="flex items-center gap-1 font-semibold">
                    {isKept && <CheckIcon weight="bold" className="size-3 shrink-0" aria-hidden />}
                    <span className="truncate">{s.block.title}</span>
                  </span>
                  {height > 40 && <span className="truncate text-muted-foreground">{formatTime(s.block.start)}</span>}
                </button>
              );
            })}
            {nowMinutes.date === date && (
              <div className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-destructive" style={{ top: (nowMinutes.at / 60) * HOUR }}>
                <span className="absolute -top-[3px] -left-1 size-2 rounded-full bg-destructive" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
