import { useColorScheme } from "react-native";
import type { HabitColor } from "@core/types";
import { usePhone } from "@/lib/phone-store";

/** The same colours as the web app's globals.css. */
const LIGHT = {
  background: "#f2f6f4", foreground: "#13211c", card: "#ffffff", popover: "#ffffff",
  primary: "#0b6b52", onPrimary: "#ffffff", secondary: "#e4ece8", muted: "#e9efec", mutedForeground: "#586a63",
  destructive: "#c0332c", onDestructive: "#ffffff", border: "#d9e2de", input: "#c9d5cf",
  reward: "#e3a008", rewardSoft: "#fdf1cf", rewardInk: "#6f4b00",
  levels: ["#dfe7e3", "#b5dccb", "#78c0a5", "#329275", "#0b6b52"],
};
const DARK: typeof LIGHT = {
  background: "#0d1513", foreground: "#e8efec", card: "#16201d", popover: "#1b2723",
  primary: "#3dbd96", onPrimary: "#04211a", secondary: "#22302b", muted: "#1e2a26", mutedForeground: "#96a8a1",
  destructive: "#f0716a", onDestructive: "#2b0705", border: "#26342f", input: "#34453f",
  reward: "#efb42c", rewardSoft: "#32290f", rewardInk: "#f6d27c",
  levels: ["#24312d", "#174a3b", "#1c7359", "#2a9b78", "#55d3a9"],
};
/** Ink on top of `reward`, in both modes. */
export const ON_REWARD = "#2b1d00";

const HUES: Record<HabitColor, [light: string, dark: string]> = {
  blue: ["#257de0", "#338ced"], orange: ["#f47230", "#e76624"], aqua: ["#00b894", "#00a888"], yellow: ["#f2a600", "#d28e05"],
  magenta: ["#ee7fac", "#e24d8b"], green: ["#008a17", "#0aac23"], violet: ["#6a4ce2", "#9887ef"], red: ["#ec4647", "#eb6263"],
};

/** `share` of `over` laid on `under`, both "#rrggbb". */
export function mix(over: string, under: string, share: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const part = (i: number) => Math.round(channel(over, i) * share + channel(under, i) * (1 - share));
  return `#${[0, 1, 2].map((i) => part(i).toString(16).padStart(2, "0")).join("")}`;
}

function themeOf(dark: boolean) {
  const c = dark ? DARK : LIGHT;
  const hue = (color: HabitColor) => HUES[color][dark ? 1 : 0];
  return {
    dark,
    c,
    hue,
    /** Readable ink on a full patch of the habit's colour. */
    onHue: (color: HabitColor) => (color === "yellow" ? "#0b0b0b" : "#ffffff"),
    /** A light wash of the habit's colour, for backgrounds. */
    wash: (color: HabitColor, share = 0.14) => mix(hue(color), c.card, share),
    /** The habit's colour, dark or light enough to read as an icon on a card. */
    hueInk: (color: HabitColor) => mix(hue(color), c.foreground, 0.7),
    /** 0–1 to one of the five year-grid steps. Only a full day gets the darkest one. */
    level: (score: number) => c.levels[score >= 1 ? 4 : score >= 0.67 ? 3 : score >= 0.34 ? 2 : score > 0 ? 1 : 0],
  };
}

export type Theme = ReturnType<typeof themeOf>;
const themes = { light: themeOf(false), dark: themeOf(true) };

export function useTheme(): Theme {
  const system = useColorScheme();
  const chosen = usePhone((s) => s.appearance);
  return themes[(chosen === "system" ? system : chosen) === "dark" ? "dark" : "light"];
}

export const FONT = {
  regular: "Figtree_400Regular",
  medium: "Figtree_500Medium",
  semibold: "Figtree_600SemiBold",
  heading: "FamiljenGrotesk_700Bold",
};
