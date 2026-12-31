import { useState } from "react";
import { Pressable, View } from "react-native";
import { PRESETS } from "@core/presets";
import type { Habit, Reward } from "@core/types";
import { useToday } from "@/lib/hooks";
import { newId } from "@/lib/id";
import { useStore } from "@/lib/store";
import { Field, Input } from "@/ui/form";
import { CheckIcon } from "@/ui/icons";
import { Button, Heading, Screen, Text } from "@/ui/kit";
import { useTheme } from "@/ui/theme";
import { HabitTile } from "./habit-tile";
import { useRestore } from "./restore";

const SUGGESTED = ["bed", "prayer", "reels", "phone"];

/** The first visit: pick habits to start with, and promise yourself one reward. */
export function Welcome() {
  const { c } = useTheme();
  const start = useStore((s) => s.start);
  const today = useToday();
  const [chosen, setChosen] = useState(SUGGESTED);
  const [prize, setPrize] = useState("");
  const { choose, question } = useRestore();

  const picked = PRESETS.filter((p) => chosen.includes(p.key));
  const rewardFor = picked[0];

  const begin = () => {
    const habits = picked.map((p) => ({ ...p.habit, id: newId(), startDate: today }) as Habit);
    const rewards: Reward[] =
      prize.trim() && habits[0]
        ? [{
            id: newId(), title: prize.trim(), icon: "Gift", habitId: habits[0].id, repeats: true, createdOn: today,
            claims: {}, rule: { type: "rate", percent: habits[0].target, period: "month" },
          }]
        : [];
    start(habits, rewards);
  };

  return (
    <Screen>
      <SquareField />
      <Heading size="3xl" style={{ marginTop: 22, fontSize: 36, lineHeight: 40 }}>365 days. Fill in the good ones.</Heading>
      <Text size="lg" muted style={{ marginTop: 12 }}>
        Each day of 2027 is one square. Keep your habits and it fills with colour. Keep enough of them and you earn a reward.
      </Text>

      <Heading size="xl" style={{ marginTop: 32, marginBottom: 12 }}>What do you want to keep up?</Heading>
      <View style={{ gap: 8 }}>
        {PRESETS.map((preset) => {
          const on = chosen.includes(preset.key);
          return (
            <Pressable
              key={preset.key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${preset.habit.name}. ${preset.about}`}
              onPress={() => setChosen((now) => (on ? now.filter((k) => k !== preset.key) : [...now, preset.key]))}
              style={{
                flexDirection: "row", alignItems: "center", gap: 14, padding: 10, paddingRight: 16, borderRadius: 14, borderWidth: 1,
                backgroundColor: c.card, borderColor: on ? c.mutedForeground : c.card,
              }}
            >
              <HabitTile habit={preset.habit} score={on ? 1 : 0} />
              <View style={{ flex: 1 }}>
                <Text weight="semibold">{preset.habit.name}</Text>
                <Text size="sm" muted>{preset.about}</Text>
              </View>
              {on && <CheckIcon size={20} weight="bold" color={c.foreground} />}
            </Pressable>
          );
        })}
      </View>

      {rewardFor && (
        <View style={{ marginTop: 24 }}>
          <Field label={`"${rewardFor.habit.name}" on ${rewardFor.habit.target}% of days in a month earns you (optional)`} hint="You can add more rewards later.">
            <Input label="Your reward" value={prize} maxLength={80} placeholder="New shoes, dinner out, a free Sunday" onChangeText={setPrize} />
          </Field>
        </View>
      )}

      <Button size="lg" style={{ marginTop: 24 }} onPress={begin}>
        {picked.length === 0 ? "Start empty" : `Start with ${picked.length} ${picked.length === 1 ? "habit" : "habits"}`}
      </Button>
      <Text size="sm" muted center style={{ marginTop: 12 }}>No account. Everything stays on this phone.</Text>
      <Button variant="ghost" style={{ marginTop: 14 }} onPress={choose}>I have a backup from the web app</Button>
      {question}
    </Screen>
  );
}

/** A small preview of a filled-in stretch of the year. Purely decorative. */
function SquareField() {
  const { c } = useTheme();
  const levels = [1, 2, 0, 3, 2, 4, 4, 0, 3, 4, 2, 4, 1, 4, 2, 4, 4, 3, 4, 4, 0, 4, 4, 4, 2, 4, 5, 4, 4, 1, 3, 4, 4, 4, 4, 4];
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", flexWrap: "wrap", gap: 5, width: 12 * 25, marginTop: 14 }}>
      {levels.map((level, i) => (
        <View key={i} style={{ width: 20, height: 20, borderRadius: 5, backgroundColor: level === 5 ? c.reward : c.levels[level] }} />
      ))}
    </View>
  );
}
