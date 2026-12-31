import { useState } from "react";
import { ScrollView, View } from "react-native";
import { eachDay, formatDate, periodOf } from "@core/dates";
import { activeHabits, isPlanned, scoreOf, summarizeDay, tally } from "@core/habits";
import { resultText, trackerYear } from "@core/text";
import type { Entry, Habit, ISODate } from "@core/types";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { openDay } from "@/lib/view";
import { describeSquare, MonthBars, MonthSquares, YearLegend } from "@/parts/charts";
import { HabitTile } from "@/parts/habit-tile";
import { Select } from "@/ui/form";
import { CaretLeftIcon, CaretRightIcon } from "@/ui/icons";
import { Button, Card, Panel, Screen, Text } from "@/ui/kit";
import { Sheet, SheetHeader } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";

function monthsOf(year: number) {
  return Array.from({ length: 12 }, (_, i) => periodOf(`${year}-${String(i + 1).padStart(2, "0")}-01`, "month"));
}

export default function YearPage() {
  const today = useToday();
  const habits = activeHabits(useStore((s) => s.habits));
  const entries = useStore((s) => s.entries);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const [year, setYear] = useState(() => trackerYear(today));
  const [habitId, setHabitId] = useState("all");
  const [picked, setPicked] = useState<ISODate | null>(null);
  const habit = habits.find((h) => h.id === habitId) ?? null;

  const scope = habit ? [habit] : habits;
  const rates = monthsOf(year).map((month) => {
    const tallies = scope.map((h) => tally(h, entries[h.id], month.start, month.end, today)).filter((t) => t.percent !== null);
    // Every habit weighs the same, so five prayers a day do not drown out one bedtime.
    const percent = tallies.length === 0 ? null : tallies.reduce((sum, t) => sum + t.percent!, 0) / tallies.length;
    return { key: month.key, percent, detail: habit ? habit.name : "All habits" };
  });

  return (
    <Screen
      back="More"
      title={`${year}, day by day`}
      subtitle={summary(scope, entries, year, today)}
      action={
        <View style={{ flexDirection: "row" }}>
          <Button icon={CaretLeftIcon} variant="ghost" accessibilityLabel={`Show ${year - 1}`} onPress={() => setYear(year - 1)} />
          <Button icon={CaretRightIcon} variant="ghost" accessibilityLabel={`Show ${year + 1}`} onPress={() => setYear(year + 1)} />
        </View>
      }
    >
      <View style={{ gap: 18 }}>
        <Select
          label="Habit to show"
          value={habit ? habit.id : "all"}
          onChange={setHabitId}
          options={[{ value: "all", label: "All habits" }, ...habits.map((h) => ({ value: h.id, label: h.name }))]}
        />
        <Card style={{ padding: 16, gap: 18 }}>
          <YearLegend habit={habit} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 20 }}>
            {monthsOf(year).map((month) => (
              <MonthSquares key={month.key} month={month.start} habits={habits} entries={entries} habit={habit} today={today} weekStartsOn={weekStartsOn} selected={picked} onPick={setPicked} />
            ))}
          </View>
        </Card>
        <Panel title="Success rate by month">
          <View style={{ padding: 16, paddingTop: 14 }}>
            <MonthBars key={`${year}-${habitId}`} months={rates} target={habit?.target} color={habit?.color} current={today.slice(0, 7)} />
          </View>
        </Panel>
        {habits.length > 0 && <MonthTable habits={habits} year={year} today={today} />}
      </View>
      <Sheet open={picked !== null} onClose={() => setPicked(null)} label="Day">
        {picked && <Day date={picked} habits={scope} habit={habit} today={today} onClose={() => setPicked(null)} />}
      </Sheet>
    </Screen>
  );
}

/** One square of the year, with what was logged for each habit. */
function Day({ date, habits, habit, today, onClose }: { date: ISODate; habits: Habit[]; habit: Habit | null; today: ISODate; onClose: () => void }) {
  const theme = useTheme();
  const entries = useStore((s) => s.entries);
  const planned = habits.filter((h) => isPlanned(h, date));
  return (
    <>
      <SheetHeader title={formatDate(date, { weekday: "long", day: "numeric", month: "long" })} onClose={onClose}>
        {describeSquare(theme, date, habits, entries, habit, today).text}
      </SheetHeader>
      {date <= today && planned.length > 0 && (
        <View style={{ gap: 12 }}>
          {planned.map((h) => (
            <View key={h.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <HabitTile habit={h} score={scoreOf(h, entries[h.id]?.[date])} size={38} />
              <Text weight="medium" style={{ flex: 1 }}>{h.name}</Text>
              <Text size="sm" muted>{resultText(h, entries[h.id]?.[date]) ?? "Not logged"}</Text>
            </View>
          ))}
        </View>
      )}
      <Button size="lg" onPress={() => { onClose(); openDay(date); }}>Open this day</Button>
    </>
  );
}

function summary(habits: Habit[], entries: Record<string, Record<ISODate, Entry>>, year: number, today: ISODate): string {
  const last = `${year}-12-31` < today ? `${year}-12-31` : today;
  const full = eachDay(`${year}-01-01`, last).filter((date) => {
    const day = summarizeDay(habits, entries, date);
    return day.planned > 0 && day.done === day.planned;
  }).length;
  if (full === 0) return "Every square is a day. It gets darker the more you get done. Tap one to see that day.";
  return `${full} full ${full === 1 ? "day" : "days"} so far. Tap a square to see that day.`;
}

const ROW = 48;

/** The same numbers as the charts, readable without colour. The habits stay put while the months scroll. */
function MonthTable({ habits, year, today }: { habits: Habit[]; year: number; today: ISODate }) {
  const { c } = useTheme();
  const entries = useStore((s) => s.entries);
  const months = monthsOf(year);
  const line = { height: ROW, borderTopWidth: 1, borderTopColor: c.border } as const;
  return (
    <Panel title="Every habit, every month">
      <View style={{ flexDirection: "row", paddingBottom: 8 }}>
        <View style={{ width: 150, borderRightWidth: 1, borderRightColor: c.border }}>
          <View style={{ height: 34 }} />
          {habits.map((habit) => (
            <View key={habit.id} style={[line, { flexDirection: "row", alignItems: "center", gap: 9, paddingLeft: 16, paddingRight: 8 }]}>
              <HabitTile habit={habit} size={26} />
              <Text size="sm" weight="medium" numberOfLines={2} maxFontSizeMultiplier={1.1} style={{ flex: 1 }}>{habit.name}</Text>
            </View>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {months.map((m) => (
            <View key={m.key} style={{ width: 54 }}>
              <Text size="sm" muted center style={{ height: 34, lineHeight: 34 }}>{formatDate(m.start, { month: "short" })}</Text>
              {habits.map((habit) => {
                const { percent } = tally(habit, entries[habit.id], m.start, m.end, today);
                return (
                  <View key={habit.id} accessible accessibilityLabel={`${habit.name}, ${formatDate(m.start, { month: "long" })}: ${percent === null ? "no data" : `${Math.round(percent)}%`}`} style={[line, { alignItems: "center", justifyContent: "center" }]}>
                    <Text size="sm" muted={percent === null}>{percent === null ? "–" : `${Math.round(percent)}%`}</Text>
                  </View>
                );
              })}
            </View>
          ))}
        </ScrollView>
      </View>
    </Panel>
  );
}
