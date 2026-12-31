import { View } from "react-native";
import type { Habit } from "@core/types";
import { Glyph } from "@/ui/glyph";
import { useTheme } from "@/ui/theme";

/** The habit's square. It fills from the bottom as the day's habit gets done. */
export function HabitTile({ habit, score = 0, size = 46 }: { habit: Pick<Habit, "icon" | "color">; score?: number; size?: number }) {
  const { hue, onHue, wash, hueInk } = useTheme();
  const full = score >= 1;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.26, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: wash(habit.color) }}>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${score * 100}%`, backgroundColor: hue(habit.color), opacity: full ? 1 : 0.4 }} />
      <View>
        <Glyph name={habit.icon} size={size * 0.55} weight={full ? "fill" : "duotone"} color={full ? onHue(habit.color) : hueInk(habit.color)} />
      </View>
    </View>
  );
}

/** A small square that fills up, for rows of days. */
export function Square({ score, color, waiting, size = 16 }: { score: number; color: string; waiting?: boolean; size?: number }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 4, overflow: "hidden",
        ...(waiting ? { borderWidth: 1, borderColor: c.input } : { backgroundColor: c.levels[0] }),
      }}
    >
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${score * 100}%`, backgroundColor: color }} />
    </View>
  );
}
