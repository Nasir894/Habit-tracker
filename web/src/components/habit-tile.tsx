"use client";

import { Glyph } from "@/components/glyph";
import type { Habit } from "@/core/types";
import { hue } from "@/lib/colors";
import { cn } from "@/lib/utils";

/** The habit's square. It fills from the bottom as the day's habit gets done. */
export function HabitTile({
  habit,
  score = 0,
  className,
}: {
  habit: Pick<Habit, "icon" | "color">;
  score?: number;
  className?: string;
}) {
  const full = score >= 1;
  return (
    <span
      className={cn(
        "relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-(--hue)/14",
        className,
      )}
      style={hue(habit.color)}
    >
      <span
        className="absolute inset-x-0 bottom-0 bg-(--hue) transition-[height,opacity] duration-500 ease-out"
        style={{ height: `${score * 100}%`, opacity: full ? 1 : 0.4 }}
      />
      <Glyph
        name={habit.icon}
        weight={full ? "fill" : "duotone"}
        className={cn(
          "relative size-6 transition-colors duration-300",
          full ? "text-(--on-hue)" : "text-[color-mix(in_oklab,var(--hue)_70%,var(--foreground))]",
        )}
      />
    </span>
  );
}
