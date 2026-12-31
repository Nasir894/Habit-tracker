import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { blockMinutes, blocksOn } from "@core/blocks";
import { formatTime, fromMinutes, toMinutes } from "@core/dates";
import { isPlanned, windowBounds } from "@core/habits";
import type { Block, Habit, ISODate, WindowHabit } from "@core/types";
import { MoonIcon, SunIcon } from "@/ui/icons";
import { Text } from "@/ui/kit";
import { mix, useTheme } from "@/ui/theme";

/** Sky colour through a day, as [minutes since midnight, colour]. The same sky as in the web app. */
const SKY: [number, string][] = [
  [0, "#0c1a33"], [270, "#16294a"], [345, "#4d5f86"], [390, "#f0b48a"], [450, "#bcdcea"], [720, "#86c3e6"],
  [990, "#b4d8e6"], [1065, "#f5bd74"], [1110, "#d97f5c"], [1185, "#33456f"], [1290, "#13233f"], [1440, "#0c1a33"],
];
const SUNRISE = 360;
const SUNSET = 1110;

/** The sky colour at one moment, so both ends of the strip meet the gradient cleanly. */
function skyAt(minutes: number): string {
  const next = Math.max(1, SKY.findIndex(([at]) => at >= minutes));
  const [fromAt, from] = SKY[next - 1];
  const [toAt, to] = SKY[next];
  return mix(to, from, (minutes - fromAt) / (toAt - fromAt));
}

/** One day as a strip of sky, with its time blocks below and a marker for now. */
export function DayRibbon({
  date, blocks, habits, now, dayEndsAt,
}: {
  date: ISODate;
  blocks: Block[];
  habits: Habit[];
  /** Minutes since midnight, or null when `date` is not today. */
  now: number | null;
  dayEndsAt: number;
}) {
  const { c, hue, wash } = useTheme();
  const origin = dayEndsAt * 60;
  const place = (minutes: number) => (((minutes - origin + 1440) % 1440) / 1440) * 100;
  const stops = SKY.slice(0, -1).map(([at, color]) => [place(at), color] as const).sort((a, b) => a[0] - b[0]);
  const edge = skyAt(origin);

  const windows = habits.filter((h): h is WindowHabit => h.kind === "window" && isPlanned(h, date));
  const shown = blocksOn(blocks, date);
  const isDay = now !== null && now >= SUNRISE && now < SUNSET;
  // The sun and the moon each climb and set once over their own part of the day.
  const arc = now === null ? 0 : isDay ? (now - SUNRISE) / (SUNSET - SUNRISE) : ((now - SUNSET + 1440) % 1440) / (1440 - SUNSET + SUNRISE);

  return (
    <View accessible accessibilityLabel={`Your day from morning to night, with ${shown.length} time ${shown.length === 1 ? "block" : "blocks"}`}>
      <View style={{ height: 84, borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: "hidden" }}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="1" y2="0">
              {[[0, edge] as const, ...stops, [100, edge] as const].map(([at, color], i) => (
                <Stop key={i} offset={at / 100} stopColor={color} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#sky)" />
        </Svg>
        {windows.map((habit) => {
          const [from, to] = windowBounds(habit);
          return (
            <View
              key={habit.id}
              style={{
                position: "absolute", bottom: 0, height: 6, minWidth: 6, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: hue(habit.color),
                left: `${place(from)}%`, width: `${((to - from) / 1440) * 100}%`,
              }}
            />
          );
        })}
        {now !== null && (
          <>
            <View style={{ position: "absolute", top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: "#ffffffcc", left: `${place(now)}%` }} />
            <View style={{ position: "absolute", left: `${place(now)}%`, marginLeft: -14, marginBottom: -14, bottom: `${22 + Math.sin(arc * Math.PI) * 48}%` }}>
              {isDay ? <SunIcon size={28} weight="fill" color="#fff6d8" /> : <MoonIcon size={26} weight="fill" color="#f3f1e4" />}
            </View>
          </>
        )}
      </View>

      <View style={{ height: 36, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, overflow: "hidden", backgroundColor: c.card }}>
        {now !== null && <View style={{ position: "absolute", top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: c.foreground, opacity: 0.7, left: `${place(now)}%` }} />}
        {shown.map((block) => {
          const left = place(toMinutes(block.start));
          return (
            <View
              key={block.id}
              style={{
                position: "absolute", top: 6, height: 24, borderRadius: 7, borderWidth: 2, borderColor: c.card, overflow: "hidden", backgroundColor: wash(block.color, 0.3),
                left: `${left}%`, width: `${Math.min(100 - left, (blockMinutes(block) / 1440) * 100)}%`,
              }}
            >
              <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 4, backgroundColor: hue(block.color) }} />
            </View>
          );
        })}
        {shown.length === 0 && <Text size="xs" muted style={{ paddingHorizontal: 12, paddingTop: 10 }}>No time blocks yet</Text>}
      </View>

      <View style={{ height: 18, marginTop: 4 }}>
        {[360, 720, 1080, 1440].map((at) => (
          <View key={at} style={{ position: "absolute", left: `${place(at)}%`, width: 60, marginLeft: -30, alignItems: "center" }}>
            <Text size="xs" muted maxFontSizeMultiplier={1.1}>{formatTime(fromMinutes(at)).replace(":00", "")}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
