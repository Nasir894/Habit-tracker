import { View } from "react-native";
import { unitName, unitsPerDay } from "@core/habits";
import { roundName, type RewardRound, type RewardView } from "@core/rewards";
import { Meter, Text } from "@/ui/kit";
import { mix, useTheme } from "@/ui/theme";

/** Progress towards one round of a reward, and how much room is left for misses. */
export function RewardMeter({ view, round }: { view: RewardView; round: RewardRound }) {
  const { c } = useTheme();
  const { habit, reward } = view;
  const isStreak = reward.rule.type === "streak";
  return (
    <View style={{ marginTop: 10, gap: 6 }}>
      <Meter share={round.done / round.needed} color={c.reward} track={mix(c.reward, c.card, 0.2)} />
      <Text size="sm" weight="semibold">
        {round.done} of {round.needed} {isStreak && unitsPerDay(habit) > 1 ? "days" : unitName(habit, round.needed)}
        {isStreak && <Text size="sm"> in a row</Text>}
      </Text>
      {!isStreak && (
        <Text size="sm" muted style={{ marginTop: -6 }}>
          {round.state === "out-of-reach"
            ? `Out of reach for ${roundName(view, round)}. The next chance starts after it.`
            : round.slack === 0
              ? "No room for a miss now."
              : `You can still miss ${round.slack} ${unitName(habit, round.slack)}.`}
        </Text>
      )}
    </View>
  );
}
