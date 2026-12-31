"use client";

import { PlusIcon, XIcon } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";
import { EVERY_DAY, PRESETS } from "@/core/presets";
import { isISODate } from "@/core/dates";
import type { Habit, HabitKind, ISODate } from "@/core/types";
import { HabitTile } from "@/components/habit-tile";
import { ColorPicker, DayPicker, Field, FieldGroup, IconPicker } from "@/components/pickers";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { newId } from "@/lib/id";
import { useStore } from "@/lib/store";

/** Every field of every kind, so switching kinds never loses what was typed. */
interface Draft {
  kind: HabitKind;
  name: string;
  icon: string;
  color: Habit["color"];
  days: Habit["days"];
  target: number;
  startDate: ISODate;
  start: string;
  end: string;
  earlyCounts: boolean;
  parts: string[];
  partUnit: string;
  hasLimit: boolean;
  /** Text as typed, so the field can be empty while editing. */
  limit: string;
}

type HabitLike = Omit<Partial<Habit>, "kind"> & Pick<Habit, "kind">;

function toDraft(habit: HabitLike | null, today: ISODate): Draft {
  const window = habit?.kind === "window" ? (habit as Partial<Extract<Habit, { kind: "window" }>>) : null;
  const check = habit?.kind === "check" ? (habit as Partial<Extract<Habit, { kind: "check" }>>) : null;
  const avoid = habit?.kind === "avoid" ? (habit as Partial<Extract<Habit, { kind: "avoid" }>>) : null;
  return {
    kind: habit?.kind ?? "check",
    name: habit?.name ?? "",
    icon: habit?.icon ?? "Star",
    color: habit?.color ?? "blue",
    days: habit?.days ?? EVERY_DAY,
    target: habit?.target ?? 70,
    startDate: habit?.startDate ?? today,
    start: window?.start ?? "23:30",
    end: window?.end ?? "00:00",
    earlyCounts: window?.earlyCounts ?? false,
    parts: check?.parts ?? [],
    partUnit: check?.partUnit ?? "",
    hasLimit: avoid?.limitMinutes != null,
    limit: String(avoid?.limitMinutes ?? 60),
  };
}

function toHabit(draft: Draft, id: string, archived?: boolean): Habit {
  const base = {
    id,
    name: draft.name.trim(),
    icon: draft.icon,
    color: draft.color,
    days: draft.days,
    target: draft.target,
    startDate: draft.startDate,
    ...(archived ? { archived } : {}),
  };
  if (draft.kind === "window") {
    return { ...base, kind: "window", start: draft.start, end: draft.end, earlyCounts: draft.earlyCounts };
  }
  if (draft.kind === "avoid") {
    return { ...base, kind: "avoid", limitMinutes: draft.hasLimit ? Number(draft.limit) : null };
  }
  const parts = [...new Set(draft.parts.map((p) => p.trim()).filter(Boolean))];
  return { ...base, kind: "check", parts, ...(draft.partUnit && parts.length > 0 ? { partUnit: draft.partUnit } : {}) };
}

export function HabitDialog({
  open,
  onOpenChange,
  habit,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Leave out to make a new habit. */
  habit?: Habit;
  today: ISODate;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <HabitForm habit={habit} today={today} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

const KIND_HINTS: Record<HabitKind, string> = {
  check: "Tick it off when you have done it.",
  window: "Log the time. It counts when it falls inside your window.",
  avoid: "Mark the day clean, or keep it under a daily limit.",
};

function HabitForm({ habit, today, onDone }: { habit?: Habit; today: ISODate; onDone: () => void }) {
  const saveHabit = useStore((s) => s.saveHabit);
  const existing = useStore((s) => s.habits);
  const [draft, setDraft] = useState(() => toDraft(habit ?? null, today));
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const presets = habit ? [] : PRESETS.filter((p) => !existing.some((h) => h.name === p.habit.name));
  const nameError = tried && !draft.name.trim() ? "Give your habit a name." : undefined;
  const daysError = draft.days.length === 0;
  const limit = Number(draft.limit);
  const limitError =
    draft.kind === "avoid" && draft.hasLimit && !(Number.isInteger(limit) && limit >= 1 && limit <= 1440)
      ? "Enter minutes from 1 to 1440."
      : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!draft.name.trim() || daysError || limitError || !isISODate(draft.startDate)) return;
    saveHabit(toHabit(draft, habit?.id ?? newId(), habit?.archived));
    onDone();
  };

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <DialogHeader>
        <DialogTitle>{habit ? "Edit habit" : "New habit"}</DialogTitle>
        <DialogDescription className={habit ? "sr-only" : undefined}>
          {habit ? "Change how this habit works" : "Start from an idea, or make your own."}
        </DialogDescription>
      </DialogHeader>

      {presets.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => setDraft(toDraft(preset.habit, today))}
              className="flex items-center gap-2 rounded-lg border border-input py-1 pr-3 pl-1 text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <HabitTile habit={preset.habit} className="size-7 rounded-md [&_svg]:size-4" />
              {preset.habit.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-start gap-3">
        <IconPicker value={draft.icon} color={draft.color} onChange={(icon) => set({ icon })} />
        <div className="flex-1">
          <Field label="Name" error={nameError}>
            {(props) => (
              <Input {...props} value={draft.name} maxLength={80} placeholder="Read before bed" onChange={(e) => set({ name: e.target.value })} />
            )}
          </Field>
        </div>
      </div>

      <FieldGroup label="How it works" hint={KIND_HINTS[draft.kind]}>
        <ToggleGroup
          type="single"
          variant="outline"
          value={draft.kind}
          onValueChange={(kind) => kind && set({ kind: kind as HabitKind })}
          className="grid w-full grid-cols-3"
        >
          <ToggleGroupItem value="check">Do it</ToggleGroupItem>
          <ToggleGroupItem value="window">On time</ToggleGroupItem>
          <ToggleGroupItem value="avoid">Stay away</ToggleGroupItem>
        </ToggleGroup>
      </FieldGroup>

      {draft.kind === "window" && (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="From">
              {(props) => <Input {...props} type="time" value={draft.start} onChange={(e) => e.target.value && set({ start: e.target.value })} />}
            </Field>
            <Field label="To">
              {(props) => <Input {...props} type="time" value={draft.end} onChange={(e) => e.target.value && set({ end: e.target.value })} />}
            </Field>
          </div>
          <SwitchRow label="Earlier also counts" checked={draft.earlyCounts} onChange={(earlyCounts) => set({ earlyCounts })} />
        </div>
      )}

      {draft.kind === "check" && <PartsEditor parts={draft.parts} onChange={(parts) => set({ parts })} />}

      {draft.kind === "avoid" && (
        <div className="grid gap-4">
          <SwitchRow label="Allow some time each day" checked={draft.hasLimit} onChange={(hasLimit) => set({ hasLimit })} />
          {draft.hasLimit && (
            <Field label="Daily limit in minutes" error={tried ? limitError : undefined}>
              {(props) => (
                <Input
                  {...props}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1440}
                  value={draft.limit}
                  onChange={(e) => set({ limit: e.target.value })}
                />
              )}
            </Field>
          )}
        </div>
      )}

      <FieldGroup label="Days" hint={daysError ? "Pick at least one day." : undefined}>
        <DayPicker value={draft.days} onChange={(days) => set({ days })} />
      </FieldGroup>

      <FieldGroup label={`Aim for ${draft.target}% of the time`}>
        <Slider
          aria-label="Target percent"
          min={10}
          max={100}
          step={5}
          value={[draft.target]}
          onValueChange={([target]) => set({ target })}
          className="py-2"
        />
      </FieldGroup>

      <div className="grid gap-5 sm:grid-cols-2">
        <ColorPicker value={draft.color} onChange={(color) => set({ color })} />
        <Field label="Start date" hint="Days before this do not count.">
          {(props) => <Input {...props} type="date" value={draft.startDate} onChange={(e) => e.target.value && set({ startDate: e.target.value })} />}
        </Field>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">{habit ? "Save changes" : "Add habit"}</Button>
      </DialogFooter>
    </form>
  );
}

export function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <Label className="flex items-center justify-between gap-4 rounded-md border border-input px-3 py-2.5">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} />
    </Label>
  );
}

function PartsEditor({ parts, onChange }: { parts: string[]; onChange: (parts: string[]) => void }) {
  return (
    <FieldGroup
      label="Times a day"
      hint={parts.length === 0 ? "One tick a day. Add names to track several, such as each prayer." : undefined}
    >
      {parts.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {parts.map((part, i) => (
            <div key={i} className="relative">
              <Input
                aria-label={`Name of time ${i + 1}`}
                value={part}
                maxLength={30}
                autoFocus={part === ""}
                onChange={(e) => onChange(parts.map((p, j) => (j === i ? e.target.value : p)))}
                className="pr-9"
              />
              <button
                type="button"
                aria-label={`Remove ${part || `time ${i + 1}`}`}
                onClick={() => onChange(parts.filter((_, j) => j !== i))}
                className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <XIcon className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}
      <Button type="button" variant="outline" size="sm" className="justify-self-start" disabled={parts.length >= 20} onClick={() => onChange([...parts, ""])}>
        <PlusIcon aria-hidden />
        Add a time
      </Button>
    </FieldGroup>
  );
}
