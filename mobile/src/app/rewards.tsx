import { useState } from "react";
import { View } from "react-native";
import { pickData } from "@core/actions";
import { BADGES, badgeProgress } from "@core/badges";
import { formatDate, formatDuration } from "@core/dates";
import { activeHabits } from "@core/habits";
import { roundName, type RewardRound, type RewardView } from "@core/rewards";
import type { ISODate, Reward } from "@core/types";
import { useRewardViews, useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { RewardSheet } from "@/parts/reward-form";
import { RewardMeter } from "@/parts/reward-meter";
import { Glyph } from "@/ui/glyph";
import { CheckIcon, PencilSimpleIcon, PlusIcon } from "@/ui/icons";
import { Button, Card, Empty, Heading, Rows, Screen, Section, Text } from "@/ui/kit";
import { celebrate, toast } from "@/ui/overlay";
import { ON_REWARD, useTheme } from "@/ui/theme";

export default function RewardsPage() {
  const { c } = useTheme();
  const today = useToday();
  const views = useRewardViews(today);
  const hasHabits = activeHabits(useStore((s) => s.habits)).length > 0;
  const [editing, setEditing] = useState<Reward | "new" | null>(null);

  const ready = views.flatMap((view) => view.ready.map((round) => ({ view, round })));
  const claimed = views
    .flatMap((view) => view.rounds.filter((r) => r.state === "claimed").map((round) => ({ view, round, on: view.reward.claims[round.key] })))
    .sort((a, b) => b.on.localeCompare(a.on));
  const running = views.filter((v) => v.current && v.current.state !== "claimed");
  // Earned again next time round, so it still belongs with the active ones.
  const waiting = views.filter((v) => v.current?.state === "claimed" && v.reward.repeats);
  const add = <Button icon={PlusIcon} disabled={!hasHabits} onPress={() => setEditing("new")}>New reward</Button>;

  return (
    <Screen back="More" title="Rewards" action={views.length > 0 && add} subtitle="Things you promised yourself for keeping your habits.">
      {ready.length > 0 && (
        <View style={{ gap: 12, marginBottom: 26 }}>
          {ready.map(({ view, round }) => <ReadyCard key={`${view.reward.id}-${round.key}`} view={view} round={round} today={today} />)}
        </View>
      )}

      {views.length === 0 ? (
        <Empty title="No rewards yet" action={add}>
          {hasHabits
            ? "Pick a habit, set a target such as 70% of the month, and decide what you get for it."
            : "Add a habit first, then promise yourself a reward for keeping it."}
        </Empty>
      ) : (
        <View style={{ gap: 12 }}>
          <Heading>In progress</Heading>
          {running.length + waiting.length === 0 && <Text muted>Everything is unlocked. Add another reward to keep going.</Text>}
          {[...running, ...waiting].map((view) => <RunningCard key={view.reward.id} view={view} onEdit={() => setEditing(view.reward)} />)}
        </View>
      )}

      {claimed.length > 0 && (
        <Section title="Claimed">
          <Card>
            <Rows>
              {claimed.map(({ view, round, on }) => (
                <View key={`${view.reward.id}-${round.key}`} style={{ flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 16, paddingVertical: 12 }}>
                  <Glyph name={view.reward.icon} size={26} color={c.reward} />
                  <View style={{ flex: 1 }}>
                    <Text weight="semibold">{view.reward.title}</Text>
                    <Text size="sm" muted>{view.habit.name}, {roundName(view, round)}</Text>
                  </View>
                  <Text size="sm" muted>{formatDate(on, { day: "numeric", month: "short" })}</Text>
                </View>
              ))}
            </Rows>
          </Card>
        </Section>
      )}

      <Badges today={today} />
      <RewardSheet open={editing !== null} onClose={() => setEditing(null)} reward={editing && editing !== "new" ? editing : undefined} today={today} />
    </Screen>
  );
}

function ReadyCard({ view, round, today }: { view: RewardView; round: RewardRound; today: ISODate }) {
  const { c } = useTheme();
  const setClaim = useStore((s) => s.setClaim);
  const { reward, habit } = view;
  const claim = () => {
    setClaim(reward.id, round.key, today);
    celebrate(true);
    toast.show({ text: `Enjoy it: ${reward.title}`, action: { label: "Undo", onPress: () => setClaim(reward.id, round.key, null) } });
  };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 16, backgroundColor: c.rewardSoft, padding: 16 }}>
      <View style={{ width: 54, height: 54, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: c.reward }}>
        <Glyph name={reward.icon} size={32} weight="fill" color={ON_REWARD} />
      </View>
      <View style={{ flex: 1 }}>
        <Heading size="xl" color={c.rewardInk}>{reward.title}</Heading>
        <Text size="sm" color={c.rewardInk}>{habit.name}, {roundName(view, round)}</Text>
      </View>
      <Button variant="reward" accessibilityLabel={`Claim ${reward.title}`} onPress={claim}>Claim</Button>
    </View>
  );
}

function RunningCard({ view, onEdit }: { view: RewardView; onEdit: () => void }) {
  const { c } = useTheme();
  const { reward, habit, current } = view;
  const { rule } = reward;
  return (
    <Card style={{ padding: 16 }}>
      <View style={{ flexDirection: "row", gap: 13 }}>
        <View style={{ width: 46, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: c.rewardSoft }}>
          <Glyph name={reward.icon} size={26} color={c.rewardInk} />
        </View>
        <View style={{ flex: 1 }}>
          <Heading>{reward.title}</Heading>
          <Text size="sm" muted>{habit.name}, {rule.type === "rate" ? `${rule.percent}% of the ${rule.period}` : `${rule.length} in a row`}</Text>
        </View>
        <Button icon={PencilSimpleIcon} size="sm" variant="ghost" style={{ alignSelf: "flex-start" }} accessibilityLabel={`Edit ${reward.title}`} onPress={onEdit} />
      </View>
      {current!.state === "claimed" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14 }}>
          <CheckIcon size={16} weight="bold" color={c.primary} />
          <Text size="sm" muted style={{ flex: 1 }}>Earned for {roundName(view, current!)}. It starts again after that.</Text>
        </View>
      ) : (
        <RewardMeter view={view} round={current!} />
      )}
    </Card>
  );
}

function Badges({ today }: { today: ISODate }) {
  const { c } = useTheme();
  const state = useStore();
  const progress = badgeProgress(pickData(state), today);
  const earned = BADGES.filter((b) => state.badges[b.id]).length;
  const lines = Array.from({ length: Math.ceil(BADGES.length / 2) }, (_, i) => BADGES.slice(i * 2, i * 2 + 2));
  return (
    <View style={{ marginTop: 32 }}>
      <Heading>Badges</Heading>
      <Text muted style={{ marginBottom: 12 }}>{earned} of {BADGES.length} earned</Text>
      <View style={{ gap: 10 }}>
        {lines.map((line) => (
          <View key={line[0].id} style={{ flexDirection: "row", gap: 10 }}>
            {line.map((badge) => {
              const on = state.badges[badge.id];
              const at = progress[badge.id];
              const count = badge.id === "focus-10h" ? `${formatDuration(at)} of 10h` : `${at} of ${badge.goal}`;
              return (
                <View key={badge.id} style={{ flex: 1, borderRadius: 16, borderWidth: 1, padding: 14, borderStyle: on ? "solid" : "dashed", borderColor: on ? c.border : c.input, backgroundColor: on ? c.card : "transparent" }}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, marginBottom: 10, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.primary : c.muted }}>
                    <Glyph name={badge.icon} size={26} weight={on ? "fill" : "duotone"} color={on ? c.onPrimary : c.mutedForeground} />
                  </View>
                  <Text weight="semibold">{badge.name}</Text>
                  <Text size="sm" muted style={{ marginBottom: 10 }}>{badge.how}</Text>
                  <Text size="sm" weight={on ? "medium" : "regular"} color={on ? c.primary : c.mutedForeground} style={{ marginTop: "auto" }}>
                    {on ? `Earned ${formatDate(on, { day: "numeric", month: "short", year: "numeric" })}` : badge.goal > 1 ? count : "Not yet"}
                  </Text>
                </View>
              );
            })}
            {line.length === 1 && <View style={{ flex: 1 }} />}
          </View>
        ))}
      </View>
    </View>
  );
}
