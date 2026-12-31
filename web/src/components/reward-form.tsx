"use client";

import { useState, type FormEvent } from "react";
import { activeHabits, unitName, unitsPerDay } from "@/core/habits";
import { rewardRounds } from "@/core/rewards";
import type { ISODate, Period, Reward } from "@/core/types";
import { SwitchRow } from "@/components/habit-form";
import { Field, FieldGroup, IconPicker } from "@/components/pickers";
import { roundName } from "@/components/reward-meter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { newId } from "@/lib/id";
import { useStore } from "@/lib/store";

export function RewardDialog({
  open,
  onOpenChange,
  reward,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reward?: Reward;
  today: ISODate;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <RewardForm reward={reward} today={today} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function RewardForm({ reward, today, onDone }: { reward?: Reward; today: ISODate; onDone: () => void }) {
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

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!title.trim() || !habit || lengthError) return;
    saveReward({ ...next, id: reward?.id ?? newId() });
    onDone();
  };

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <DialogHeader>
        <DialogTitle>{reward ? "Edit reward" : "New reward"}</DialogTitle>
        <DialogDescription>Promise yourself something real for keeping a habit.</DialogDescription>
      </DialogHeader>

      <div className="flex items-start gap-3">
        <IconPicker value={icon} onChange={setIcon} />
        <div className="flex-1">
          <Field label="Reward" error={tried && !title.trim() ? "Say what you will get." : undefined}>
            {(props) => <Input {...props} value={title} maxLength={80} placeholder="New shoes" onChange={(e) => setTitle(e.target.value)} />}
          </Field>
        </div>
      </div>

      <Field label="For keeping">
        {(props) => (
          <Select value={habitId} onValueChange={setHabitId}>
            <SelectTrigger {...props} className="w-full">
              <SelectValue placeholder="Pick a habit" />
            </SelectTrigger>
            <SelectContent>
              {habits.map((h) => (
                <SelectItem key={h.id} value={h.id}>
                  {h.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>

      <FieldGroup label="Unlocks when you reach">
        <ToggleGroup type="single" variant="outline" value={type} onValueChange={(v) => v && setType(v as typeof type)} className="grid w-full grid-cols-2">
          <ToggleGroupItem value="rate">A success rate</ToggleGroupItem>
          <ToggleGroupItem value="streak">Days in a row</ToggleGroupItem>
        </ToggleGroup>
      </FieldGroup>

      {type === "rate" ? (
        <>
          <FieldGroup label={`${percent}% of the ${period}`}>
            <Slider aria-label="Percent needed" min={10} max={100} step={5} value={[percent]} onValueChange={([v]) => setPercent(v)} className="py-2" />
            <ToggleGroup type="single" variant="outline" value={period} onValueChange={(v) => v && setPeriod(v as Period)} className="grid w-full grid-cols-3">
              <ToggleGroupItem value="week">Week</ToggleGroupItem>
              <ToggleGroupItem value="month">Month</ToggleGroupItem>
              <ToggleGroupItem value="year">Year</ToggleGroupItem>
            </ToggleGroup>
          </FieldGroup>
          <SwitchRow label={`Earn it again every ${period}`} checked={repeats} onChange={setRepeats} />
        </>
      ) : (
        <Field label="Days in a row" error={lengthError} hint="Counts from the day you add the reward.">
          {(props) => <Input {...props} type="number" inputMode="numeric" min={1} max={366} value={length} onChange={(e) => setLength(e.target.value)} />}
        </Field>
      )}

      {habit && round && type === "rate" && (
        <p className="rounded-lg bg-reward-soft px-3.5 py-2.5 text-sm text-reward-ink">
          For {roundName({ reward: next, habit, rounds: [], ready: [] }, round)} that means {round.needed}{" "}
          {unitName(habit, round.needed)}
          {unitsPerDay(habit) > 1 ? " in total" : ""}. You have {round.done} so far.
        </p>
      )}

      <DialogFooter>
        {reward && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:text-destructive sm:mr-auto"
            onClick={() => {
              deleteReward(reward.id);
              onDone();
            }}
          >
            Delete reward
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">{reward ? "Save changes" : "Add reward"}</Button>
      </DialogFooter>
    </form>
  );
}
