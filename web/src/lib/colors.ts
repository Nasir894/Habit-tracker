import type { CSSProperties } from "react";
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

/** 0–1 to one of the five year-grid steps. Only a full day gets the darkest one. */
export function levelColor(score: number): string {
  const level = score >= 1 ? 4 : score >= 0.67 ? 3 : score >= 0.34 ? 2 : score > 0 ? 1 : 0;
  return `var(--level-${level})`;
}
