import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { type BlockDraft, blockMinutes, blocksOn, MAX_FOCUS, newBlock } from "@core/blocks";
import { addDays, clockOf, formatDate, formatTime, toMinutes } from "@core/dates";
import { goalPace, goalProgress } from "@core/goals";
import { activeHabits, isLogged, isPlanned, scoreOf, summarizeDay } from "@core/habits";
import { describeDay, formatAmount } from "@core/text";
import type { Habit, ISODate, NumberGoal } from "@core/types";
import { useNow, useRewardViews, useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { showDay, useShownDay } from "@/lib/view";
import { BlockSheet } from "@/parts/block-form";
import { DayRibbon } from "@/parts/day-ribbon";
import { GoalAmountInput } from "@/parts/goal-form";
import { HabitSheet } from "@/parts/habit-form";
import { HabitRow } from "@/parts/habit-row";
import { Square } from "@/parts/habit-tile";
import { PhoneNudge } from "@/parts/phone-setup";
import { RewardMeter } from "@/parts/reward-meter";
import { Input, Tick } from "@/ui/form";
import { Glyph } from "@/ui/glyph";
import { ArrowRightIcon, CaretLeftIcon, CaretRightIcon, CheckIcon, GiftIcon, PlayIcon, PlusIcon, XIcon } from "@/ui/icons";
import { Button, Empty, Heading, Panel, Rows, Screen, Text } from "@/ui/kit";
import { useTheme } from "@/ui/theme";

export default function TodayPage() {
  const { c } = useTheme();
  const today = useToday();
  const now = useNow();
  const date = useShownDay((s) => s.date) ?? today;
  const go = (to: ISODate) => showDay(to === today ? null : to);

  const allHabits = useStore((s) => s.habits);
  const entries = useStore((s) => s.entries);
  const blocks = useStore((s) => s.blocks);
  const dayEndsAt = useStore((s) => s.settings.dayEndsAt);

  const habits = activeHabits(allHabits);
  const planned = habits.filter((h) => isPlanned(h, date));
  const yesterday = addDays(today, -1);
  const unfinished = date === today ? habits.filter((h) => isPlanned(h, yesterday) && !isLogged(h, entries[h.id]?.[yesterday])) : [];
  const readyRewards = useRewardViews(today).reduce((n, v) => n + v.ready.length, 0);

  return (
    <Screen>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 16 }}>
        <View style={{ flex: 1 }}>
          <Heading size="2xl" style={{ fontSize: 27 }}>{formatDate(date, { weekday: "long", day: "numeric", month: "long" })}</Heading>
          {date === today ? (
            <Text muted>{describeDay(date, today)}</Text>
          ) : (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => go(today)}>
              <Text weight="semibold" color={c.primary}>Back to today</Text>
            </Pressable>
          )}
        </View>
        <Button icon={CaretLeftIcon} variant="outline" accessibilityLabel="Day before" onPress={() => go(addDays(date, -1))} />
        <Button icon={CaretRightIcon} variant="outline" accessibilityLabel="Day after" onPress={() => go(addDays(date, 1))} />
      </View>

      <DayRibbon date={date} blocks={blocks} habits={habits} now={date === today ? toMinutes(clockOf(now)) : null} dayEndsAt={dayEndsAt} />

      <View style={{ gap: 18, marginTop: 18 }}>
        {readyRewards > 0 && (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push("/rewards")}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: c.rewardSoft, opacity: pressed ? 0.8 : 1 })}
          >
            <GiftIcon size={24} weight="fill" color={c.rewardInk} />
            <Text weight="semibold" color={c.rewardInk} style={{ flex: 1 }}>
              {readyRewards === 1 ? "You earned a reward" : `You earned ${readyRewards} rewards`}
            </Text>
            <ArrowRightIcon size={20} weight="bold" color={c.rewardInk} />
          </Pressable>
        )}
        {date === today && <PhoneNudge />}

        {unfinished.length > 0 && (
          <Panel title="Still open from yesterday">
            <Rows>{unfinished.map((habit) => <HabitRow key={habit.id} habit={habit} date={yesterday} today={today} />)}</Rows>
          </Panel>
        )}
        <HabitPanel habits={planned} anyHabits={habits.length > 0} date={date} today={today} />
        <DayGoals key={date} date={date} today={today} />
        <BlockList date={date} today={today} />
        {date === today && <NextReward today={today} />}
      </View>
    </Screen>
  );
}

function HabitPanel({ habits, anyHabits, date, today }: { habits: Habit[]; anyHabits: boolean; date: ISODate; today: ISODate }) {
  const { hue } = useTheme();
  const entries = useStore((s) => s.entries);
  const [adding, setAdding] = useState(false);

  if (habits.length === 0) {
    return (
      <>
        <Empty title={anyHabits ? "Nothing planned" : "No habits yet"} action={!anyHabits && <Button onPress={() => setAdding(true)}>Add a habit</Button>}>
          {anyHabits ? "None of your habits are planned for this day." : "Add your first habit and start filling in squares."}
        </Empty>
        <HabitSheet open={adding} onClose={() => setAdding(false)} today={today} />
      </>
    );
  }
  if (date > today) {
    return (
      <Panel title="Habits">
        <Text muted style={{ paddingHorizontal: 16, paddingBottom: 16 }}>You can check in when this day comes. Goals and time blocks can be planned now.</Text>
      </Panel>
    );
  }

  const day = summarizeDay(habits, entries, date);
  return (
    <Panel
      title="Habits"
      aside={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}>
          <Text size="sm" muted>{day.done} of {day.planned} done</Text>
          {habits.length <= 8 && (
            <View style={{ flexDirection: "row", gap: 4 }} importantForAccessibility="no-hide-descendants">
              {habits.map((habit) => <Square key={habit.id} score={scoreOf(habit, entries[habit.id]?.[date])} color={hue(habit.color)} />)}
            </View>
          )}
        </View>
      }
    >
      <Rows>{habits.map((habit) => <HabitRow key={habit.id} habit={habit} date={date} today={today} />)}</Rows>
    </Panel>
  );
}

function DayGoals({ date, today }: { date: ISODate; today: ISODate }) {
  const { hueInk } = useTheme();
  const goals = useStore((s) => s.dayGoals[date]) ?? [];
  const before = useStore((s) => s.dayGoals[addDays(date, -1)]) ?? [];
  const bigGoals = useStore((s) => s.goals);
  const { addDayGoals, toggleDayGoal, removeDayGoal } = useStore.getState();
  const [title, setTitle] = useState("");

  const leftOver = before.filter((g) => !g.done && !goals.some((x) => x.title === g.title));
  const numberGoals = bigGoals.filter(
    (g): g is NumberGoal => g.kind === "number" && g.startDate <= date && g.dueDate >= date && (goalProgress(g) < 1 || g.log[date] !== undefined),
  );
  const add = () => {
    if (!title.trim()) return;
    addDayGoals(date, [title.trim()]);
    setTitle("");
  };

  return (
    <Panel title={date === today ? "Goals for today" : "Goals for this day"}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 4 }}>
        {date <= today &&
          numberGoals.map((goal) => {
            const pace = goalPace(goal, date);
            return (
              <View key={goal.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 5 }}>
                <Glyph name={goal.icon} size={24} color={hueInk(goal.color)} />
                <View style={{ flex: 1 }}>
                  <Text weight="medium" numberOfLines={1}>{goal.title}</Text>
                  <Text size="sm" muted>{pace.today >= pace.perDay ? "On pace for today" : `${formatAmount(pace.perDay)} ${goal.unit} today`}</Text>
                </View>
                <GoalAmountInput goal={goal} date={date} />
              </View>
            );
          })}
        {goals.map((goal) => (
          <View key={goal.id} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: goal.done }}
              accessibilityLabel={goal.title}
              onPress={() => toggleDayGoal(date, goal.id)}
              style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}
            >
              <Tick on={goal.done} />
              <Text muted={goal.done} style={[{ flex: 1 }, goal.done && { textDecorationLine: "line-through" }]}>{goal.title}</Text>
            </Pressable>
            <Button icon={XIcon} size="sm" variant="ghost" accessibilityLabel={`Remove ${goal.title}`} onPress={() => removeDayGoal(date, goal.id)} />
          </View>
        ))}
        <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
          <Input
            label="New goal for the day"
            value={title}
            maxLength={160}
            placeholder="One thing to get done"
            onChangeText={setTitle}
            onSubmitEditing={add}
            submitBehavior="submit"
            returnKeyType="done"
            style={{ flex: 1 }}
          />
          <Button icon={PlusIcon} variant="secondary" accessibilityLabel="Add goal" onPress={add} />
        </View>
        {leftOver.length > 0 && (
          <Pressable accessibilityRole="button" onPress={() => addDayGoals(date, leftOver.map((g) => g.title))} style={{ minHeight: 40, justifyContent: "center" }}>
            <Text size="sm" weight="semibold">
              Bring over {leftOver.length} unfinished from {date === today ? "yesterday" : "the day before"}
            </Text>
          </Pressable>
        )}
      </View>
    </Panel>
  );
}

function BlockList({ date, today }: { date: ISODate; today: ISODate }) {
  const { hue, onHue, wash, hueInk } = useTheme();
  const blocks = blocksOn(useStore((s) => s.blocks), date);
  const kept = useStore((s) => s.keptBlocks[date]) ?? [];
  const running = useStore((s) => s.focus);
  const { setBlockKept, startFocus } = useStore.getState();
  const [draft, setDraft] = useState<BlockDraft | null>(null);

  return (
    <Panel title="Time blocks" aside={<Button size="sm" variant="ghost" icon={PlusIcon} onPress={() => setDraft(newBlock(date))}>Add</Button>}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 4 }}>
        {blocks.length === 0 && <Text muted>Plan a few hours, such as no phone from 10 PM.</Text>}
        {blocks.map((block) => {
          const isKept = kept.includes(block.id);
          const minutes = blockMinutes(block);
          return (
            <View key={block.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54 }}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isKept, disabled: date > today }}
                accessibilityLabel={`${block.title} kept`}
                disabled={date > today}
                hitSlop={4}
                onPress={() => setBlockKept(block.id, date, !isKept)}
                style={{ width: 42, height: 42, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: isKept ? hue(block.color) : wash(block.color) }}
              >
                {isKept ? <CheckIcon size={21} weight="bold" color={onHue(block.color)} /> : <Glyph name={block.icon} size={23} color={hueInk(block.color)} />}
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${block.title}`} onPress={() => setDraft(block)} style={{ flex: 1, paddingVertical: 4 }}>
                <Text weight="medium" numberOfLines={1}>{block.title}</Text>
                <Text size="sm" muted>{formatTime(block.start)} to {formatTime(block.end)}</Text>
              </Pressable>
              {date === today && !isKept && !running && minutes <= MAX_FOCUS && (
                <Button
                  icon={PlayIcon}
                  variant="ghost"
                  accessibilityLabel={`Start a focus session for ${block.title}`}
                  onPress={() => {
                    startFocus({ title: block.title, minutes, endsAt: Date.now() + minutes * 60_000, blockId: block.id, date });
                    router.push("/focus");
                  }}
                />
              )}
            </View>
          );
        })}
      </View>
      <BlockSheet draft={draft} onClose={() => setDraft(null)} />
    </Panel>
  );
}

/** The reward closest to being unlocked. */
function NextReward({ today }: { today: ISODate }) {
  const { c } = useTheme();
  const next = useRewardViews(today)
    .filter((v) => v.current?.state === "locked")
    .sort((a, b) => b.current!.done / b.current!.needed - a.current!.done / a.current!.needed)[0];
  if (!next) return null;
  return (
    <Panel title="Next reward" aside={<Button size="sm" variant="ghost" onPress={() => router.push("/rewards")}>See all</Button>}>
      <View style={{ flexDirection: "row", gap: 13, paddingHorizontal: 16, paddingBottom: 16 }}>
        <View style={{ width: 46, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: c.rewardSoft }}>
          <Glyph name={next.reward.icon} size={26} color={c.rewardInk} />
        </View>
        <View style={{ flex: 1 }}>
          <Text weight="semibold">{next.reward.title}</Text>
          <RewardMeter view={next} round={next.current!} />
        </View>
      </View>
    </Panel>
  );
}
