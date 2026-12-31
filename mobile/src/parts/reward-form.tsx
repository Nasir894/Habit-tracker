import { useState } from "react";
import { View } from "react-native";
import { activeHabits, unitName, unitsPerDay } from "@core/habits";
import { rewardRounds, roundName } from "@core/rewards";
import type { ISODate, Period, Reward } from "@core/types";
import { newId } from "@/lib/id";
import { useStore } from "@/lib/store";
import { Field, IconPicker, Input, PercentSlider, Segments, Select, SwitchRow } from "@/ui/form";
import { Text } from "@/ui/kit";
import { Sheet, SheetFooter, SheetHeader } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";

export function RewardSheet({ open, onClose, reward, today }: { open: boolean; onClose: () => void; reward?: Reward; today: ISODate }) {
  return (
    <Sheet open={open} onClose={onClose} label="Reward">
      <RewardForm reward={reward} today={today} onDone={onClose} />
    </Sheet>
  );
}

function RewardForm({ reward, today, onDone }: { reward?: Reward; today: ISODate; onDone: () => void }) {
  const { c } = useTheme();
  const allHabits = useStore((s) => s.habits);
  const entries = useStore((s) => s.entries);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const { saveReward, deleteReward } = useStore.getState();
  const habits = allHabits.filter((h) => !h.archived || h.id === reward?.habitId);

  const [title, setTitle] = useState(reward?.title ?? "");
  const [icon, setIcon] = useState(reward?.icon ?? "Gift");
  const [habitId, setHabitId] = useState(reward?.habitId ?? activeHabits(allHabits)[0]?.id ?? "");
  const [type, setType] = useState(reward?.rule.type ?? "rate");
  const [percent, setPercent] = useState(reward?.rule.type === "rate" ? reward.rule.percent : 70);
  const [period, setPeriod] = useState<Period>(reward?.rule.type === "rate" ? reward.rule.period : "month");
  const [length, setLength] = useState(reward?.rule.type === "streak" ? String(reward.rule.length) : "30");
  const [repeats, setRepeats] = useState(reward?.repeats ?? true);
  const [tried, setTried] = useState(false);

  const habit = habits.find((h) => h.id === habitId);
  const days = Number(length);
  const lengthError = type === "streak" && !(Number.isInteger(days) && days >= 1 && days <= 366) ? "Enter a number from 1 to 366." : undefined;
  const problem = title.trim() ? lengthError : "Say what you will get.";
  const next: Reward = {
    id: reward?.id ?? "preview",
    title: title.trim(),
    icon,
    habitId,
    rule: type === "rate" ? { type, percent, period } : { type, length: days },
    repeats: type === "rate" && repeats,
    createdOn: reward?.createdOn ?? today,
    claims: reward?.claims ?? {},
  };
  const round = habit && !lengthError ? rewardRounds(next, habit, entries[habit.id], today, weekStartsOn)[0] : undefined;

  const save = () => {
    setTried(true);
    if (!title.trim() || !habit || lengthError) return;
    saveReward({ ...next, id: reward?.id ?? newId() });
    onDone();
  };

  return (
    <>
      <SheetHeader title={reward ? "Edit reward" : "New reward"} onClose={onDone}>Promise yourself something real for keeping a habit.</SheetHeader>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <IconPicker value={icon} onChange={setIcon} />
        <View style={{ flex: 1 }}>
          <Field label="Reward" error={tried && !title.trim() ? problem : undefined}>
            <Input label="Reward" value={title} maxLength={80} placeholder="New shoes" onChangeText={setTitle} />
          </Field>
        </View>
      </View>

      <Field label="For keeping">
        <Select label="For keeping" value={habitId} onChange={setHabitId} options={habits.map((h) => ({ value: h.id, label: h.name }))} />
      </Field>

      <Field label="Unlocks when you reach">
        <Segments label="Unlocks when you reach" value={type} onChange={setType} options={[{ value: "rate", label: "A success rate" }, { value: "streak", label: "Days in a row" }]} />
      </Field>

      {type === "rate" ? (
        <>
          <Field label={`${percent}% of the ${period}`}>
            <PercentSlider label="Percent needed" value={percent} onChange={setPercent} />
            <Segments label="Period" value={period} onChange={setPeriod} options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }, { value: "year", label: "Year" }]} />
          </Field>
          <SwitchRow label={`Earn it again every ${period}`} value={repeats} onChange={setRepeats} />
        </>
      ) : (
        <Field label="Days in a row" error={lengthError} hint="Counts from the day you add the reward.">
          <Input label="Days in a row" keyboardType="number-pad" value={length} onChangeText={setLength} />
        </Field>
      )}

      {habit && round && type === "rate" && (
        <View style={{ borderRadius: 12, backgroundColor: c.rewardSoft, paddingHorizontal: 14, paddingVertical: 11 }}>
          <Text size="sm" color={c.rewardInk}>
            For {roundName({ reward: next, habit, rounds: [], ready: [] }, round)} that means {round.needed} {unitName(habit, round.needed)}
            {unitsPerDay(habit) > 1 ? " in total" : ""}. You have {round.done} so far.
          </Text>
        </View>
      )}

      <SheetFooter
        save={reward ? "Save changes" : "Add reward"}
        onSave={save}
        problem={tried && problem}
        remove={reward && "Delete reward"}
        onRemove={() => {
          deleteReward(reward!.id);
          onDone();
        }}
      />
    </>
  );
}
