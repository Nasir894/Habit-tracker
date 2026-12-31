import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { formatDate, periodOf } from "@core/dates";
import { activeHabits, recentDays, scoreOf, statusOf, streaks, tally } from "@core/habits";
import { describeDays, describeHabit } from "@core/text";
import type { Habit, ISODate } from "@core/types";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { HabitSheet } from "@/parts/habit-form";
import { HabitTile, Square } from "@/parts/habit-tile";
import { ArrowCounterClockwiseIcon, FlameIcon, PlusIcon } from "@/ui/icons";
import { Button, Card, Empty, Meter, Rows, Screen, Section, Text } from "@/ui/kit";
import { useTheme } from "@/ui/theme";

const openHabit = (id: string) => router.push({ pathname: "/habit", params: { id } });

export default function HabitsPage() {
  const today = useToday();
  const all = useStore((s) => s.habits);
  const saveHabit = useStore((s) => s.saveHabit);
  const [adding, setAdding] = useState(false);
  const habits = activeHabits(all);
  const paused = all.filter((h) => h.archived);
  const add = <Button icon={PlusIcon} onPress={() => setAdding(true)}>New habit</Button>;

  return (
    <Screen title="Habits" action={habits.length > 0 && add} subtitle={`How each habit is going in ${formatDate(today, { month: "long" })}. Open one to see its history or fix a past day.`}>
      {habits.length === 0 ? (
        <Empty title="No habits yet" action={add}>Pick something small that you can do every day.</Empty>
      ) : (
        <View style={{ gap: 12 }}>{habits.map((habit) => <HabitCard key={habit.id} habit={habit} today={today} />)}</View>
      )}

      {paused.length > 0 && (
        <Section title="Paused">
          <Card>
            <Rows>
              {paused.map((habit) => (
                <View key={habit.id} style={{ flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 16, paddingVertical: 11 }}>
                  <HabitTile habit={habit} />
                  <Pressable accessibilityRole="link" onPress={() => openHabit(habit.id)} style={{ flex: 1 }}>
                    <Text weight="semibold">{habit.name}</Text>
                  </Pressable>
                  <Button size="sm" variant="outline" icon={ArrowCounterClockwiseIcon} onPress={() => saveHabit({ ...habit, archived: false })}>Resume</Button>
                </View>
              ))}
            </Rows>
          </Card>
        </Section>
      )}
      <HabitSheet open={adding} onClose={() => setAdding(false)} today={today} />
    </Screen>
  );
}

function HabitCard({ habit, today }: { habit: Habit; today: ISODate }) {
  const { c, hue, wash } = useTheme();
  const entries = useStore((s) => s.entries[habit.id]);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const month = periodOf(today, "month");
  const { percent } = tally(habit, entries, month.start, month.end, today);
  const { current } = streaks(habit, entries, today);
  const met = percent !== null && percent >= habit.target;

  return (
    <Pressable accessibilityRole="link" onPress={() => openHabit(habit.id)}>
      {({ pressed }) => (
        <Card style={{ padding: 16, gap: 14, borderColor: pressed ? c.mutedForeground : c.border }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 13 }}>
            <HabitTile habit={habit} score={scoreOf(habit, entries?.[today])} />
            <View style={{ flex: 1 }}>
              <Text weight="semibold">{habit.name}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 10 }}>
                <Text size="sm" muted>
                  {describeHabit(habit)}
                  {habit.days.length < 7 && `, ${describeDays(habit.days, weekStartsOn).replace(/^Week/, "week")}`}
                </Text>
                {current > 1 && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <FlameIcon size={16} weight="fill" color={c.reward} />
                    <Text size="sm" muted>{current} in a row</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
          <View style={{ gap: 7 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text size="sm" weight="semibold">{percent === null ? "Not started" : `${Math.round(percent)}%`}</Text>
              <Text size="sm" muted>{met ? "Above your" : "Target"} {habit.target}%{met && " target"}</Text>
            </View>
            <Meter share={(percent ?? 0) / 100} mark={habit.target / 100} color={hue(habit.color)} track={wash(habit.color, 0.18)} />
          </View>
          <RecentSquares habit={habit} today={today} />
        </Card>
      )}
    </Pressable>
  );
}

function RecentSquares({ habit, today }: { habit: Habit; today: ISODate }) {
  const { hue } = useTheme();
  const entries = useStore((s) => s.entries[habit.id]);
  const days = recentDays(today, 14);
  const done = days.filter((d) => statusOf(habit, entries?.[d], d) === "done").length;
  return (
    <View accessible accessibilityLabel={`${done} of the last 14 days fully done`} style={{ flexDirection: "row", gap: 4 }}>
      {days.map((date) => {
        const status = statusOf(habit, entries?.[date], date);
        return (
          <Square key={date} color={hue(habit.color)} waiting={status === "off" || (status === "open" && date === today)} score={status === "off" ? 0 : scoreOf(habit, entries?.[date])} />
        );
      })}
    </View>
  );
}
