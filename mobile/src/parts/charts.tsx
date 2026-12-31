import { useState } from "react";
import { Pressable, View } from "react-native";
import { eachDay, formatDate, formatTime, fromMinutes, periodOf, weekdayOf } from "@core/dates";
import { recentDays, scoreOf, statusOf, summarizeDay, windowBounds, windowMinutes } from "@core/habits";
import type { Entry, Habit, HabitColor, ISODate, Weekday, WindowHabit } from "@core/types";
import { Text } from "@/ui/kit";
import { tapPoint } from "@/ui/point";
import { mix, useTheme, type Theme } from "@/ui/theme";

export interface MonthRate {
  /** "2027-01" */
  key: string;
  percent: number | null;
  detail: string;
}

const PLOT = 150;

/** Success rate per month, with an optional target line. Tapping a month shows its numbers below. */
export function MonthBars({ months, target, color, current }: { months: MonthRate[]; target?: number; color?: HabitColor; current: string }) {
  const { c, hue } = useTheme();
  const [picked, setPicked] = useState(current);
  const month = months.find((m) => m.key === picked) ?? months[0];
  const fill = color ? hue(color) : c.primary;
  return (
    <View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ height: PLOT, justifyContent: "space-between", alignItems: "flex-end" }} importantForAccessibility="no-hide-descendants">
          {["100%", "50%", "0%"].map((label, i) => (
            <Text key={label} size="xs" muted maxFontSizeMultiplier={1.1} style={{ marginTop: i === 0 ? -8 : 0, marginBottom: i === 2 ? -8 : 0 }}>{label}</Text>
          ))}
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ height: PLOT }}>
            {[0, 50, 100].map((at) => (
              <View key={at} style={{ position: "absolute", left: 0, right: 0, height: 1, bottom: `${at}%`, backgroundColor: at === 0 ? c.input : c.border }} />
            ))}
            <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, flexDirection: "row" }}>
              {months.map((m) => (
                <Pressable
                  key={m.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: m.key === month.key }}
                  accessibilityLabel={`${formatDate(`${m.key}-01`, { month: "long" })}: ${percentText(m.percent)}. ${m.detail}`}
                  onPress={() => setPicked(m.key)}
                  style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", borderRadius: 4, backgroundColor: m.key === month.key ? c.muted : "transparent" }}
                >
                  {m.percent !== null && (
                    <View style={{ width: "60%", height: `${m.percent}%`, minHeight: m.percent > 0 ? 3 : 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: fill }} />
                  )}
                </Pressable>
              ))}
            </View>
            {target !== undefined && (
              <View style={{ position: "absolute", left: 0, right: 0, bottom: `${target}%`, height: 0, borderTopWidth: 1.5, borderStyle: "dashed", borderColor: c.mutedForeground, pointerEvents: "none" }}>
                <View style={{ position: "absolute", right: 0, bottom: 3, backgroundColor: c.card, borderRadius: 3, paddingHorizontal: 4 }}>
                  <Text size="xs" muted maxFontSizeMultiplier={1.1}>Target {target}%</Text>
                </View>
              </View>
            )}
          </View>
          <View style={{ flexDirection: "row", marginTop: 5 }} importantForAccessibility="no-hide-descendants">
            {months.map((m) => (
              <Text key={m.key} size="xs" center muted={m.key !== month.key} weight={m.key === month.key ? "semibold" : "regular"} maxFontSizeMultiplier={1.1} style={{ flex: 1 }}>
                {formatDate(`${m.key}-01`, { month: "narrow" })}
              </Text>
            ))}
          </View>
        </View>
      </View>
      <View style={{ marginTop: 12 }}>
        <Text weight="semibold">{formatDate(`${month.key}-01`, { month: "long", year: "numeric" })}: {percentText(month.percent)}</Text>
        <Text size="sm" muted>{month.detail}</Text>
      </View>
    </View>
  );
}

function percentText(percent: number | null): string {
  return percent === null ? "no data yet" : `${Math.round(percent)}%`;
}

/** The logged time on each of the last 30 days, against the window you aim for. */
export function TimeDots({ habit, entries, today }: { habit: WindowHabit; entries: Record<ISODate, Entry> | undefined; today: ISODate }) {
  const { c, hue, wash } = useTheme();
  const [picked, setPicked] = useState<ISODate | null>(null);
  const days = recentDays(today, 30);
  const [start, end] = windowBounds(habit);
  const points = days.flatMap((date, i) => {
    const entry = entries?.[date];
    return entry?.time ? [{ date, i, time: entry.time, at: windowMinutes(habit, entry.time), hit: scoreOf(habit, entry) === 1 }] : [];
  });
  if (points.length === 0) return <Text size="sm" muted center style={{ paddingVertical: 36 }}>Your logged times will show up here.</Text>;

  // Leave room around the window, and stretch the scale to fit every dot.
  const low = Math.floor(Math.min(start - 45, ...points.map((p) => p.at - 15)) / 30) * 30;
  const high = Math.ceil(Math.max(end + 45, ...points.map((p) => p.at + 15)) / 30) * 30;
  const y = (at: number) => ((at - low) / (high - low)) * 100;
  const shown = points.find((p) => p.date === picked) ?? points.at(-1)!;
  const color = hue(habit.color);
  const dot = (hit: boolean, size: number) => ({
    width: size, height: size, borderRadius: size / 2, ...(hit ? { backgroundColor: color } : { borderWidth: 2, borderColor: color, backgroundColor: c.card }),
  });

  return (
    <View>
      <View style={{ flexDirection: "row", gap: 16, marginBottom: 12 }}>
        {[true, false].map((hit) => (
          <View key={String(hit)} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={dot(hit, 10)} />
            <Text size="sm" muted>{hit ? "Counted" : "Did not count"}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ height: 180, width: 62 }} importantForAccessibility="no-hide-descendants">
          {[start, end].map((at) => (
            <Text key={at} size="xs" muted maxFontSizeMultiplier={1.1} style={{ position: "absolute", right: 0, top: `${y(at)}%`, marginTop: -8 }}>{formatTime(fromMinutes(at))}</Text>
          ))}
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ height: 180, borderBottomWidth: 1, borderBottomColor: c.input }}>
            <View
              style={{
                position: "absolute", left: 0, right: 0, top: `${y(start)}%`, height: `${y(end) - y(start)}%`,
                borderTopWidth: 1, borderBottomWidth: 1, borderColor: wash(habit.color, 0.45), backgroundColor: wash(habit.color, 0.12),
              }}
            />
            {points.map((p) => {
              const on = p.date === shown.date;
              const size = on ? 14 : 10;
              return (
                <Pressable
                  key={p.date}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${dayName(p.date)}: ${formatTime(p.time)}, ${p.hit ? "counted" : "did not count"}`}
                  hitSlop={6}
                  onPress={() => setPicked(p.date)}
                  style={{ position: "absolute", left: `${((p.i + 0.5) / days.length) * 100}%`, top: `${y(p.at)}%`, width: 20, height: 20, marginLeft: -10, marginTop: -10, alignItems: "center", justifyContent: "center" }}
                >
                  <View style={dot(p.hit, size)} />
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 5 }}>
            <Text size="xs" muted>{formatDate(days[0], { day: "numeric", month: "short" })}</Text>
            <Text size="xs" muted>Today</Text>
          </View>
        </View>
      </View>
      <Text weight="semibold" style={{ marginTop: 12 }}>{dayName(shown.date)}: {formatTime(shown.time)}</Text>
    </View>
  );
}

function dayName(date: ISODate): string {
  return formatDate(date, { weekday: "short", day: "numeric", month: "long" });
}

interface Cell {
  /** Undefined means an empty square: a future day or a day with nothing planned. */
  color?: string;
  text: string;
  upcoming?: boolean;
}

type Entries = Record<string, Record<ISODate, Entry>>;

/** What one day looks like in the year, for one habit or for all of them. */
export function describeSquare(theme: Theme, date: ISODate, habits: Habit[], entries: Entries, habit: Habit | null, today: ISODate): Cell {
  const { c, hue, level } = theme;
  if (habit) {
    const status = statusOf(habit, entries[habit.id]?.[date], date);
    if (status === "off") return { text: "Not planned" };
    if (status === "done") return { color: hue(habit.color), text: "Done" };
    if (status === "partial") return { color: mix(hue(habit.color), c.card, 0.45), text: "Partly done" };
    if (status === "missed") return { color: c.levels[0], text: "Missed" };
    return date >= today ? { text: "Still to come", upcoming: true } : { color: c.levels[0], text: "Not logged" };
  }
  const { planned, done, logged, score } = summarizeDay(habits, entries, date);
  if (score === null) return { text: "Nothing planned" };
  if (date > today || (date === today && logged === 0)) return { text: "Still to come", upcoming: true };
  return { color: level(score), text: `${done} of ${planned} habits done` };
}

const GAP = 3;

/** One month of the year as squares. The whole month takes the tap and works out which day was meant. */
export function MonthSquares({
  month, habits, entries, habit, today, weekStartsOn, selected, onPick,
}: {
  /** Its first day. */
  month: ISODate;
  habits: Habit[];
  entries: Entries;
  habit: Habit | null;
  today: ISODate;
  weekStartsOn: Weekday;
  selected: ISODate | null;
  onPick: (date: ISODate) => void;
}) {
  const theme = useTheme();
  const { c } = theme;
  const [width, setWidth] = useState(0);
  const range = periodOf(month, "month");
  const lead = (weekdayOf(range.start) - weekStartsOn + 7) % 7;
  const days = eachDay(range.start, range.end);
  const step = (width + GAP) / 7;
  const cells = days.map((date) => describeSquare(theme, date, habits, entries, habit, today));
  const filled = cells.filter((cell) => cell.text === "Done" || /^(\d+) of \1 /.test(cell.text)).length;
  return (
    <View style={{ width: "46%" }}>
      <Text size="sm" weight="semibold" style={{ marginBottom: 7 }}>{formatDate(range.start, { month: "long" })}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${formatDate(range.start, { month: "long" })}: ${filled} full ${filled === 1 ? "day" : "days"}`}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onPress={(e) => {
          const { x, y } = tapPoint(e);
          const day = days[Math.floor(y / step) * 7 + Math.min(6, Math.floor(x / step)) - lead];
          if (day) onPick(day);
        }}
        style={{ height: Math.ceil((lead + days.length) / 7) * step }}
      >
        {width > 0 &&
          days.map((date, i) => {
            const cell = cells[i];
            const at = lead + i;
            const on = date === selected;
            return (
              <View
                key={date}
                style={{
                  position: "absolute", pointerEvents: "none", left: (at % 7) * step, top: Math.floor(at / 7) * step, width: step - GAP, height: step - GAP, borderRadius: 4,
                  backgroundColor: cell.color,
                  borderWidth: on || date === today ? 2 : cell.color ? 0 : 1,
                  borderColor: on || date === today ? c.foreground : cell.upcoming ? c.input : c.border,
                }}
              />
            );
          })}
      </Pressable>
    </View>
  );
}

export function YearLegend({ habit }: { habit: Habit | null }) {
  const { c, hue } = useTheme();
  const square = (color: string) => <View key={color} style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: color }} />;
  if (!habit) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Text size="sm" muted>Nothing done</Text>
        {c.levels.map(square)}
        <Text size="sm" muted>Everything done</Text>
      </View>
    );
  }
  const keys: [string, string][] = [[hue(habit.color), "Done"]];
  if (habit.kind === "check" && habit.parts.length > 1) keys.push([mix(hue(habit.color), c.card, 0.45), "Partly done"]);
  keys.push([c.levels[0], "Missed or not logged"]);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4 }}>
      {keys.map(([color, label]) => (
        <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {square(color)}
          <Text size="sm" muted>{label}</Text>
        </View>
      ))}
    </View>
  );
}
