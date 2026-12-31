import { useState } from "react";
import { Pressable, View } from "react-native";
import { KIND_HINTS, toFields, toHabit, type HabitFields } from "@core/habit-form";
import { PRESETS } from "@core/presets";
import type { Habit, ISODate } from "@core/types";
import { suggestedLink, type LinkSource } from "@/core/phone";
import { newId } from "@/lib/id";
import { fillLinked, usePhoneLive } from "@/lib/phone-live";
import { usePhone } from "@/lib/phone-store";
import { useStore } from "@/lib/store";
import { ColorPicker, DateField, DayPicker, Field, IconPicker, Input, PercentSlider, Segments, SwitchRow, TimeField } from "@/ui/form";
import { PlusIcon, XIcon } from "@/ui/icons";
import { Button, Text } from "@/ui/kit";
import { Sheet, SheetFooter, SheetHeader } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";
import { AppsField } from "./app-picker";
import { HabitTile } from "./habit-tile";

export function HabitSheet({ open, onClose, habit, today }: { open: boolean; onClose: () => void; habit?: Habit; today: ISODate }) {
  return (
    <Sheet open={open} onClose={onClose} label={habit ? "Edit habit" : "New habit"}>
      <HabitForm habit={habit} today={today} onDone={onClose} />
    </Sheet>
  );
}

function HabitForm({ habit, today, onDone }: { habit?: Habit; today: ISODate; onDone: () => void }) {
  const { c } = useTheme();
  const saveHabit = useStore((s) => s.saveHabit);
  const existing = useStore((s) => s.habits);
  const saved = usePhone((s) => (habit ? s.links[habit.id] : undefined));
  const [draft, setDraft] = useState(() => toFields(habit ?? null, today));
  const [linked, setLinked] = useState(saved !== undefined);
  const [picked, setPicked] = useState<LinkSource | null>(saved ?? null);
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<HabitFields>) => setDraft((d) => ({ ...d, ...patch }));

  const source = picked ?? suggestedLink({ limitMinutes: draft.hasLimit ? 1 : null });
  const presets = habit ? [] : PRESETS.filter((p) => !existing.some((h) => h.name === p.habit.name));
  const limit = Number(draft.limit);
  const errors = {
    name: draft.name.trim() ? undefined : "Give your habit a name.",
    days: draft.days.length > 0 ? undefined : "Pick at least one day.",
    limit: draft.kind === "avoid" && draft.hasLimit && !(Number.isInteger(limit) && limit >= 1 && limit <= 1440) ? "Enter minutes from 1 to 1440." : undefined,
    apps: draft.kind === "avoid" && linked && source.from === "apps" && source.apps.length === 0 ? "Pick at least one app." : undefined,
  };

  const save = () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    const next = toHabit(draft, habit?.id ?? newId(), habit?.archived);
    saveHabit(next);
    const { setLink } = usePhone.getState();
    setLink(next.id, next.kind === "avoid" && linked ? { ...source, since: saved?.since ?? today } : null);
    fillLinked(today);
    onDone();
  };

  return (
    <>
      <SheetHeader title={habit ? "Edit habit" : "New habit"} onClose={onDone}>
        {habit ? undefined : "Start from an idea, or make your own."}
      </SheetHeader>

      {presets.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {presets.map((preset) => (
            <Pressable
              key={preset.key}
              accessibilityRole="button"
              onPress={() => setDraft(toFields(preset.habit, today))}
              style={({ pressed }) => ({
                flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: c.input, borderRadius: 12, paddingVertical: 5, paddingLeft: 5, paddingRight: 12,
                backgroundColor: pressed ? c.muted : "transparent",
              })}
            >
              <HabitTile habit={preset.habit} size={30} />
              <Text size="sm" weight="medium">{preset.habit.name}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 12 }}>
        <IconPicker value={draft.icon} color={draft.color} onChange={(icon) => set({ icon })} />
        <View style={{ flex: 1 }}>
          <Field label="Name" error={tried ? errors.name : undefined}>
            <Input label="Name" invalid={tried && !!errors.name} value={draft.name} maxLength={80} placeholder="Read before bed" onChangeText={(name) => set({ name })} />
          </Field>
        </View>
      </View>

      <Field label="How it works" hint={KIND_HINTS[draft.kind]}>
        <Segments
          label="How it works"
          value={draft.kind}
          onChange={(kind) => set({ kind })}
          options={[{ value: "check", label: "Do it" }, { value: "window", label: "On time" }, { value: "avoid", label: "Stay away" }]}
        />
      </Field>

      {draft.kind === "window" && (
        <>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Field label="From"><TimeField label="From" value={draft.start} onChange={(start) => set({ start })} /></Field>
            </View>
            <View style={{ flex: 1 }}>
              <Field label="To"><TimeField label="To" value={draft.end} onChange={(end) => set({ end })} /></Field>
            </View>
          </View>
          <SwitchRow label="Earlier also counts" value={draft.earlyCounts} onChange={(earlyCounts) => set({ earlyCounts })} />
        </>
      )}

      {draft.kind === "check" && <PartsEditor parts={draft.parts} onChange={(parts) => set({ parts })} />}

      {draft.kind === "avoid" && (
        <>
          <SwitchRow label="Allow some time each day" value={draft.hasLimit} onChange={(hasLimit) => set({ hasLimit })} />
          {draft.hasLimit && (
            <Field label="Daily limit in minutes" error={tried ? errors.limit : undefined}>
              <Input label="Daily limit in minutes" invalid={tried && !!errors.limit} keyboardType="number-pad" value={draft.limit} onChangeText={(text) => set({ limit: text })} />
            </Field>
          )}
          <SwitchRow
            label="Let my phone fill this in"
            hint="It counts your screen time, so you do not have to log it."
            value={linked}
            onChange={setLinked}
          />
          {linked && <SourceField source={source} onChange={setPicked} error={tried ? errors.apps : undefined} />}
        </>
      )}

      <Field label="Days" error={errors.days}>
        <DayPicker value={draft.days} onChange={(days) => set({ days })} />
      </Field>

      <Field label={`Aim for ${draft.target}% of the time`}>
        <PercentSlider label="Target percent" value={draft.target} onChange={(target) => set({ target })} />
      </Field>

      <ColorPicker value={draft.color} onChange={(color) => set({ color })} />
      <Field label="Start date" hint="Days before this do not count.">
        <DateField label="Start date" value={draft.startDate} onChange={(startDate) => set({ startDate })} />
      </Field>

      <SheetFooter save={habit ? "Save changes" : "Add habit"} onSave={save} problem={tried && Object.values(errors).find(Boolean)} />
    </>
  );
}

/** What the phone should count for a habit. */
function SourceField({ source, onChange, error }: { source: LinkSource; onChange: (source: LinkSource) => void; error?: string }) {
  const access = usePhoneLive((s) => s.access);
  const missing = !access.usage ? "Turn on screen time on the Phone page first." : source.from === "feeds" && access.guard !== "on" ? "Turn on blocking on the Phone page, so the app can see when Reels or Shorts are open." : undefined;
  return (
    <Field label="Count" error={error} hint={missing}>
      <Segments
        label="Count"
        value={source.from}
        onChange={(from) => onChange(from === "apps" ? { from, apps: [] } : { from })}
        options={[{ value: "all", label: "All apps" }, { value: "apps", label: "Some apps" }, { value: "feeds", label: "Reels, Shorts" }]}
      />
      {source.from === "apps" && <AppsField title="Apps to count" value={source.apps} onChange={(apps) => onChange({ from: "apps", apps })} />}
    </Field>
  );
}

function PartsEditor({ parts, onChange }: { parts: string[]; onChange: (parts: string[]) => void }) {
  return (
    <Field label="Times a day" hint={parts.length === 0 ? "One tick a day. Add names to track several, such as each prayer." : undefined}>
      {parts.map((part, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 6 }}>
          <Input
            label={`Name of time ${i + 1}`}
            value={part}
            maxLength={30}
            autoFocus={part === ""}
            onChangeText={(text) => onChange(parts.map((p, j) => (j === i ? text : p)))}
            style={{ flex: 1 }}
          />
          <Button icon={XIcon} variant="ghost" accessibilityLabel={`Remove ${part || `time ${i + 1}`}`} onPress={() => onChange(parts.filter((_, j) => j !== i))} />
        </View>
      ))}
      <Button icon={PlusIcon} variant="outline" disabled={parts.length >= 20} style={{ alignSelf: "flex-start" }} onPress={() => onChange([...parts, ""])}>
        Add a time
      </Button>
    </Field>
  );
}
