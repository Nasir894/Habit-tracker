import { useState } from "react";
import { Pressable, View } from "react-native";
import { goalAmount, goalPace, goalProgress } from "@core/goals";
import { dueText, formatAmount } from "@core/text";
import type { Goal, ISODate, NumberGoal, StepsGoal } from "@core/types";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { GoalAmountInput, GoalSheet } from "@/parts/goal-form";
import { HabitTile } from "@/parts/habit-tile";
import { Tick } from "@/ui/form";
import { PencilSimpleIcon, PlusIcon } from "@/ui/icons";
import { Button, Card, Empty, Heading, Meter, Screen, Section, Text } from "@/ui/kit";
import { useTheme } from "@/ui/theme";

export default function GoalsPage() {
  const today = useToday();
  const goals = useStore((s) => s.goals);
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const reached = goals.filter((g) => goalProgress(g) >= 1);
  const active = goals.filter((g) => goalProgress(g) < 1).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const add = <Button icon={PlusIcon} onPress={() => setEditing("new")}>New goal</Button>;
  const card = (goal: Goal) => <GoalCard key={goal.id} goal={goal} today={today} onEdit={() => setEditing(goal)} />;

  return (
    <Screen back="More" title="Goals" action={goals.length > 0 && add} subtitle="Bigger things to reach this year, with what they need from you today.">
      {goals.length === 0 ? (
        <Empty title="No goals yet" action={add}>Set one, such as reading 6,000 pages, and see how much to do each day to get there.</Empty>
      ) : (
        <View style={{ gap: 12 }}>{active.map(card)}</View>
      )}
      {reached.length > 0 && <Section title="Reached">{reached.map(card)}</Section>}
      <GoalSheet open={editing !== null} onClose={() => setEditing(null)} goal={editing && editing !== "new" ? editing : undefined} today={today} />
    </Screen>
  );
}

function GoalCard({ goal, today, onEdit }: { goal: Goal; today: ISODate; onEdit: () => void }) {
  const { hue, wash } = useTheme();
  const progress = goalProgress(goal);
  return (
    <Card style={{ padding: 16 }}>
      <View style={{ flexDirection: "row", gap: 13, marginBottom: 14 }}>
        <HabitTile habit={goal} score={progress} />
        <View style={{ flex: 1 }}>
          <Heading>{goal.title}</Heading>
          <Text size="sm" muted>{dueText(goal, today)}</Text>
        </View>
        <Button icon={PencilSimpleIcon} size="sm" variant="ghost" style={{ alignSelf: "flex-start" }} accessibilityLabel={`Edit ${goal.title}`} onPress={onEdit} />
      </View>
      <Meter share={progress} color={hue(goal.color)} track={wash(goal.color, 0.18)} />
      {goal.kind === "number" ? <NumberBody goal={goal} today={today} /> : <StepsBody goal={goal} today={today} />}
    </Card>
  );
}

function NumberBody({ goal, today }: { goal: NumberGoal; today: ISODate }) {
  const { c } = useTheme();
  const pace = goalPace(goal, today);
  const amount = goalAmount(goal);
  return (
    <>
      <Text size="sm" style={{ marginTop: 8 }}>
        <Text size="sm" weight="semibold">{amount.toLocaleString("en-GB")}</Text> of {goal.target.toLocaleString("en-GB")} {goal.unit}
      </Text>
      {amount < goal.target && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, backgroundColor: c.muted, paddingLeft: 14, paddingRight: 8, paddingVertical: 8, marginTop: 14 }}>
          <Text size="sm" style={{ flex: 1 }}>
            {pace.today >= pace.perDay ? "You are on pace for today." : <>Today needs <Text size="sm" weight="semibold">{formatAmount(pace.perDay)} {goal.unit}</Text></>}
          </Text>
          <GoalAmountInput goal={goal} date={today} />
        </View>
      )}
    </>
  );
}

function StepsBody({ goal, today }: { goal: StepsGoal; today: ISODate }) {
  const { hue, onHue } = useTheme();
  const toggleStep = useStore((s) => s.toggleStep);
  const done = goal.steps.filter((s) => s.doneOn).length;
  if (goal.steps.length === 0) return <Text size="sm" muted style={{ marginTop: 10 }}>Edit this goal to add its first step.</Text>;
  return (
    <>
      <Text size="sm" style={{ marginTop: 8, marginBottom: 6 }}>
        <Text size="sm" weight="semibold">{done}</Text> of {goal.steps.length} steps
      </Text>
      {goal.steps.map((step) => (
        <Pressable
          key={step.id}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!step.doneOn }}
          accessibilityLabel={step.title}
          onPress={() => toggleStep(goal.id, step.id, today)}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}
        >
          <Tick on={!!step.doneOn} color={hue(goal.color)} ink={onHue(goal.color)} />
          <Text muted={!!step.doneOn} style={[{ flex: 1 }, !!step.doneOn && { textDecorationLine: "line-through" }]}>{step.title}</Text>
        </Pressable>
      ))}
    </>
  );
}
