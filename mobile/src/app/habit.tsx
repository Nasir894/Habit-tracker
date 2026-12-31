import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { addDays, eachDay, formatDate, periodOf, weekdayOf, weekdayOrder } from "@core/dates";
import { scoreOf, statusOf, streaks, tally, unitName, type Tally } from "@core/habits";
import { describeDays, describeHabit, trackerYear, weekdayName } from "@core/text";
import type { Habit, ISODate } from "@core/types";
import { useToday } from "@/lib/hooks";
import { usePhone } from "@/lib/phone-store";
import { useStore } from "@/lib/store";
import { MonthBars, TimeDots } from "@/parts/charts";
import { HabitSheet } from "@/parts/habit-form";
import { HabitRow } from "@/parts/habit-row";
import { HabitTile } from "@/parts/habit-tile";
import { CaretLeftIcon, CaretRightIcon, PauseIcon, PencilSimpleIcon, PlayIcon, TrashIcon } from "@/ui/icons";
import { Button, Card, Empty, Heading, Panel, Screen, Text } from "@/ui/kit";
import { Confirm } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";

const leave = () => (router.canGoBack() ? router.back() : router.replace("/habits"));

export default function HabitPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const habit = useStore((s) => s.habits.find((h) => h.id === id));
  if (!habit) {
    return (
      <Screen back="Back">
        <Empty title="This habit is not here" action={<Button onPress={leave}>Go back</Button>}>It may have been deleted.</Empty>
      </Screen>
    );
  }
  return <HabitDetail key={habit.id} habit={habit} />;
}

function HabitDetail({ habit }: { habit: Habit }) {
  const { c } = useTheme();
  const today = useToday();
  const entries = useStore((s) => s.entries[habit.id]);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const { saveHabit, deleteHabit } = useStore.getState();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const month = periodOf(today, "month");
  const thisMonth = tally(habit, entries, month.start, month.end, today);
  const year = trackerYear(today);
  const allTime = tally(habit, entries, habit.startDate, today, today);
  const streak = streaks(habit, entries, today);
  const months = Array.from({ length: 12 }, (_, i) => {
    const range = periodOf(`${year}-${String(i + 1).padStart(2, "0")}-01`, "month");
    const t = tally(habit, entries, range.start, range.end, today);
    return { key: range.key, percent: t.percent, detail: countText(habit, t) };
  });
  const inARow = (n: number) => (n === 1 ? "day in a row" : "days in a row");
  const stats = [
    { label: formatDate(today, { month: "long" }), value: percentText(thisMonth), note: countText(habit, thisMonth) },
    { label: "Current streak", value: String(streak.current), note: inARow(streak.current) },
    { label: "Best streak", value: String(streak.best), note: inARow(streak.best) },
    { label: "Since you started", value: percentText(allTime), note: countText(habit, allTime) },
  ];

  return (
    <Screen back="Back">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <HabitTile habit={habit} score={scoreOf(habit, entries?.[today])} size={58} />
        <View style={{ flex: 1 }}>
          <Heading size="2xl">{habit.name}</Heading>
          <Text muted>{describeHabit(habit)}. {describeDays(habit.days, weekStartsOn)}.</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginVertical: 16 }}>
        <Button variant="outline" icon={PencilSimpleIcon} style={{ flex: 1 }} onPress={() => setEditing(true)}>Edit</Button>
        <Button variant="outline" icon={habit.archived ? PlayIcon : PauseIcon} style={{ flex: 1 }} onPress={() => saveHabit({ ...habit, archived: !habit.archived })}>
          {habit.archived ? "Resume" : "Pause"}
        </Button>
        <Button variant="outline" icon={TrashIcon} accessibilityLabel="Delete habit" onPress={() => setDeleting(true)} />
      </View>

      <View style={{ gap: 18 }}>
        <Card style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {stats.map((stat, i) => (
            <View
              key={stat.label}
              style={{ width: "50%", paddingHorizontal: 16, paddingVertical: 14, borderColor: c.border, borderLeftWidth: i % 2, borderTopWidth: i > 1 ? 1 : 0 }}
            >
              <Text size="sm" muted>{stat.label}</Text>
              <Text size="3xl" weight="semibold">{stat.value}</Text>
              <Text size="sm" muted>{stat.note}</Text>
            </View>
          ))}
        </Card>
        <MonthCalendar habit={habit} today={today} />
        {habit.kind === "window" && (
          <Panel title="Your times, last 30 days">
            <View style={{ padding: 16, paddingTop: 6 }}><TimeDots habit={habit} entries={entries} today={today} /></View>
          </Panel>
        )}
        <Panel title={`Success rate by month, ${year}`}>
          <View style={{ padding: 16, paddingTop: 14 }}><MonthBars months={months} target={habit.target} color={habit.color} current={month.key} /></View>
        </Panel>
      </View>

      <HabitSheet open={editing} onClose={() => setEditing(false)} habit={habit} today={today} />
      <Confirm
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete ${habit.name}?`}
        description="This removes every day you logged for it, and any reward tied to it. Pause it instead if you want to keep the history."
        action="Delete habit"
        onConfirm={() => {
          leave();
          deleteHabit(habit.id);
          usePhone.getState().setLink(habit.id, null);
        }}
      />
    </Screen>
  );
}

function percentText(t: Tally): string {
  return t.percent === null ? "–" : `${Math.round(t.percent)}%`;
}

function countText(habit: Habit, t: Tally): string {
  return t.possible === 0 ? "Nothing to count yet" : `${t.done} of ${t.possible} ${unitName(habit, t.possible)}`;
}

const STATUS_TEXT = { done: "done", partial: "partly done", missed: "missed", open: "not logged", off: "not planned" };

/** One month at a time. Picking a day shows the controls to change it. */
function MonthCalendar({ habit, today }: { habit: Habit; today: ISODate }) {
  const { c, hue, onHue } = useTheme();
  const entries = useStore((s) => s.entries[habit.id]);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const [selected, setSelected] = useState<ISODate>(today);
  const [shown, setShown] = useState(periodOf(today, "month").start);
  const month = periodOf(shown, "month");
  const lead = (weekdayOf(month.start) - weekStartsOn + 7) % 7;
  const canEdit = selected <= today && statusOf(habit, entries?.[selected], selected) !== "off";
  const width = `${100 / 7}%` as const;

  return (
    <Panel
      title={formatDate(month.start, { month: "long", year: "numeric" })}
      aside={
        <View style={{ flexDirection: "row" }}>
          <Button icon={CaretLeftIcon} variant="ghost" accessibilityLabel="Month before" onPress={() => setShown(periodOf(addDays(month.start, -1), "month").start)} />
          <Button icon={CaretRightIcon} variant="ghost" accessibilityLabel="Month after" onPress={() => setShown(addDays(month.end, 1))} />
        </View>
      }
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 13, paddingBottom: 13 }}>
        {weekdayOrder(weekStartsOn).map((day) => (
          <Text key={day} size="xs" muted center maxFontSizeMultiplier={1.1} style={{ width, paddingBottom: 4 }}>{weekdayName(day)}</Text>
        ))}
        {Array.from({ length: lead }, (_, i) => <View key={`lead-${i}`} style={{ width }} />)}
        {eachDay(month.start, month.end).map((date) => {
          const status = statusOf(habit, entries?.[date], date);
          const waiting = status === "off" || date > today || (date === today && status === "open");
          const score = waiting ? 0 : scoreOf(habit, entries?.[date]);
          const on = date === selected;
          return (
            <Pressable
              key={date}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${formatDate(date, { day: "numeric", month: "long" })}, ${date > today && status !== "off" ? "still to come" : STATUS_TEXT[status]}`}
              onPress={() => setSelected(date)}
              style={{ width, aspectRatio: 1, padding: 2 }}
            >
              <View style={{ flex: 1, borderRadius: 11, padding: 2, borderWidth: 2, borderColor: on ? c.foreground : "transparent" }}>
                <View
                  style={{
                    flex: 1, borderRadius: 7, overflow: "hidden", alignItems: "center", justifyContent: "center", opacity: status === "off" ? 0.55 : 1,
                    ...(waiting ? { borderWidth: 1, borderColor: c.border } : { backgroundColor: c.levels[0] }),
                  }}
                >
                  <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${score * 100}%`, backgroundColor: hue(habit.color), opacity: score === 1 ? 1 : 0.45 }} />
                  <Text size="sm" weight={score === 1 ? "semibold" : "medium"} maxFontSizeMultiplier={1.1} color={score === 1 ? onHue(habit.color) : waiting ? c.mutedForeground : c.foreground}>
                    {Number(date.slice(8))}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={{ borderTopWidth: 1, borderTopColor: c.border }}>
        <Text size="sm" weight="medium" style={{ paddingHorizontal: 16, paddingTop: 12 }}>{formatDate(selected, { weekday: "long", day: "numeric", month: "long" })}</Text>
        {canEdit ? (
          <HabitRow habit={habit} date={selected} today={today} />
        ) : (
          <Text size="sm" muted style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 }}>
            {selected > today ? "This day has not come yet." : selected < habit.startDate ? "This is before the habit started." : "Not planned for this day."}
          </Text>
        )}
      </View>
    </Panel>
  );
}
