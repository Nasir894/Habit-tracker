"use client";

import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { blockMinutes, blocksOn } from "@/core/blocks";
import { formatTime, fromMinutes, toMinutes } from "@/core/dates";
import { isPlanned, windowBounds } from "@/core/habits";
import type { Block, Habit, ISODate, WindowHabit } from "@/core/types";
import { hue } from "@/lib/colors";

/** Sky colour through a day, as [minutes since midnight, colour]. */
const SKY: [number, string][] = [
  [0, "#0c1a33"],
  [270, "#16294a"],
  [345, "#4d5f86"],
  [390, "#f0b48a"],
  [450, "#bcdcea"],
  [720, "#86c3e6"],
  [990, "#b4d8e6"],
  [1065, "#f5bd74"],
  [1110, "#d97f5c"],
  [1185, "#33456f"],
  [1290, "#13233f"],
  [1440, "#0c1a33"],
];

const SUNRISE = 360;
const SUNSET = 1110;

/** One day as a strip of sky, with its time blocks below and a marker for now. */
export function DayRibbon({
  date,
  blocks,
  habits,
  keptIds,
  now,
  dayEndsAt,
}: {
  date: ISODate;
  blocks: Block[];
  habits: Habit[];
  keptIds: string[];
  /** Minutes since midnight, or null when `date` is not today. */
  now: number | null;
  dayEndsAt: number;
}) {
  const origin = dayEndsAt * 60;
  const place = (minutes: number) => (((minutes - origin + 1440) % 1440) / 1440) * 100;

  const stops = [...SKY.slice(0, -1)]
    .map(([at, color]) => [place(at), color] as const)
    .sort((a, b) => a[0] - b[0]);
  const edge = mixAt(origin);
  const gradient = `linear-gradient(to right, ${[
    `${edge} 0%`,
    ...stops.map(([at, color]) => `${color} ${at.toFixed(2)}%`),
    `${edge} 100%`,
  ].join(", ")})`;

  const windows = habits.filter((h): h is WindowHabit => h.kind === "window" && isPlanned(h, date));
  const shown = blocksOn(blocks, date);
  const isDay = now !== null && now >= SUNRISE && now < SUNSET;
  // The sun and the moon each climb and set once over their own part of the day.
  const arc =
    now === null
      ? 0
      : isDay
        ? (now - SUNRISE) / (SUNSET - SUNRISE)
        : ((now - SUNSET + 1440) % 1440) / (1440 - SUNSET + SUNRISE);

  return (
    <figure className="select-none" aria-label="Your day from morning to night">
      <div
        className="relative h-20 overflow-hidden rounded-t-xl sm:h-24"
        style={{ backgroundImage: gradient }}
      >
        {windows.map((habit) => {
          const [from, to] = windowBounds(habit);
          return (
            <div
              key={habit.id}
              title={`${habit.name}: ${formatTime(habit.start)} to ${formatTime(habit.end)}`}
              className="absolute bottom-0 h-1.5 min-w-1.5 rounded-t-full bg-(--hue)"
              style={{ ...hue(habit.color), left: `${place(from)}%`, width: `${((to - from) / 1440) * 100}%` }}
            />
          );
        })}
        {now !== null && (
          <>
            <div
              className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white/80"
              style={{ left: `${place(now)}%` }}
            />
            <div
              className="absolute -translate-x-1/2 translate-y-1/2 drop-shadow-md"
              style={{ left: `${place(now)}%`, bottom: `${22 + Math.sin(arc * Math.PI) * 48}%` }}
            >
              {isDay ? (
                <SunIcon weight="fill" className="size-7 text-[#fff6d8]" aria-hidden />
              ) : (
                <MoonIcon weight="fill" className="size-6 text-[#f3f1e4]" aria-hidden />
              )}
            </div>
          </>
        )}
      </div>

      <div className="relative h-9 overflow-hidden rounded-b-xl bg-card">
        {now !== null && (
          <div className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground/70" style={{ left: `${place(now)}%` }} />
        )}
        {shown.map((block, i) => {
          const left = place(toMinutes(block.start));
          const width = Math.min(100 - left, (blockMinutes(block) / 1440) * 100);
          // A later block can sit on top, so the title only gets the part that stays visible.
          const next = shown[i + 1] ? place(toMinutes(shown[i + 1].start)) - left : 100;
          const room = next > 0 ? Math.min(width, next) : width;
          const kept = keptIds.includes(block.id);
          return (
            <div
              key={block.id}
              title={`${block.title}: ${formatTime(block.start)} to ${formatTime(block.end)}${kept ? ", kept" : ""}`}
              className="absolute top-1.5 flex h-6 items-center rounded-sm border-2 border-card bg-[color-mix(in_oklab,var(--hue)_25%,var(--card))] text-xs font-medium"
              style={{ ...hue(block.color), left: `${left}%`, width: `${width}%` }}
            >
              <span className="absolute inset-y-0 left-0 w-1 rounded-l-sm bg-(--hue)" />
              {room > 7 && (
                <span className="hidden truncate pr-1 pl-2.5 sm:block" style={{ maxWidth: `${(room / width) * 100}%` }}>
                  {block.title}
                </span>
              )}
            </div>
          );
        })}
        {shown.length === 0 && (
          <p className="flex h-full items-center px-3 text-xs text-muted-foreground">No time blocks yet</p>
        )}
      </div>

      <div className="relative mt-1 h-4 text-xs text-muted-foreground tabular-nums" aria-hidden>
        {[360, 720, 1080, 1440].map((at) => (
          <span key={at} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${place(at)}%` }}>
            {formatTime(fromMinutes(at)).replace(":00", "")}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** The sky colour at one moment, so both ends of the strip meet the gradient cleanly. */
function mixAt(minutes: number): string {
  const next = Math.max(1, SKY.findIndex(([at]) => at >= minutes));
  const [fromAt, fromColor] = SKY[next - 1];
  const [toAt, toColor] = SKY[next];
  const share = Math.round(((minutes - fromAt) / (toAt - fromAt)) * 100);
  return `color-mix(in srgb, ${toColor} ${share}%, ${fromColor})`;
}
