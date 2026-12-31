import type { CSSProperties } from "react";
import { isGoodDay } from "@/core/habits";
import type { HabitColor } from "@/core/types";

/**
 * Sets `--hue` for an element and its children, so classes can use var(--hue).
 * `--on-hue` is the readable ink on top of it.
 */
export function hue(color: HabitColor): CSSProperties {
  return {
    "--hue": `var(--habit-${color})`,
    "--on-hue": color === "yellow" ? "#0b0b0b" : "#ffffff",
  } as CSSProperties;
}

/** 0–1 to one of the five activity steps. The top two are good days, and only a full day gets the last one. */
export function levelColor(score: number): string {
  const level = score >= 1 ? 4 : isGoodDay(score) ? 3 : score >= 0.4 ? 2 : score > 0 ? 1 : 0;
  return `var(--level-${level})`;
}
