import { useState } from "react";
import { View } from "react-native";
import { BLOCK_IDEAS, blockMinutes, type BlockDraft } from "@core/blocks";
import { formatDate, formatDuration } from "@core/dates";
import { EVERY_DAY } from "@core/presets";
import { isBlockedDuring, setBlockedDuring } from "@/core/phone";
import { newId } from "@/lib/id";
import { usePhone } from "@/lib/phone-store";
import { useStore } from "@/lib/store";
import { ColorPicker, DayPicker, Field, IconPicker, Input, Segments, SwitchRow, TimeField } from "@/ui/form";
import { Button } from "@/ui/kit";
import { Sheet, SheetFooter, SheetHeader } from "@/ui/overlay";

export function BlockSheet({ draft, onClose }: { draft: BlockDraft | null; onClose: () => void }) {
  return (
    <Sheet open={draft !== null} onClose={onClose} label="Time block">
      {draft && <BlockForm initial={draft} onDone={onClose} />}
    </Sheet>
  );
}

function BlockForm({ initial, onDone }: { initial: BlockDraft; onDone: () => void }) {
  const { saveBlock, deleteBlock } = useStore.getState();
  const setRules = usePhone((s) => s.setRules);
  const [draft, setDraft] = useState(initial);
  const [closesPhone, setClosesPhone] = useState(() => initial.id !== undefined && isBlockedDuring(usePhone.getState().rules, initial.id));
  const [tried, setTried] = useState(false);
  // Remembers the day a one-off block was for, while the repeat option is tried out.
  const [day] = useState(initial.date);
  const set = (patch: Partial<BlockDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const repeats = draft.date === undefined;
  const noDays = repeats && draft.days.length === 0;
  const problem = !draft.title.trim() ? "Give this block a name." : noDays ? "Pick at least one day." : undefined;

  const save = () => {
    setTried(true);
    if (problem) return;
    const { date, ...rest } = draft;
    const id = draft.id ?? newId();
    saveBlock({ ...rest, id, title: draft.title.trim(), ...(date ? { date, days: [] } : {}) });
    setRules((rules) => (closesPhone === isBlockedDuring(rules, id) ? rules : setBlockedDuring(rules, id, closesPhone)));
    onDone();
  };

  return (
    <>
      <SheetHeader title={draft.id ? "Edit time block" : "New time block"} onClose={onDone}>
        {`${formatDuration(blockMinutes(draft))}${draft.end <= draft.start ? ", ending the next day" : ""}`}
      </SheetHeader>

      {!draft.id && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {BLOCK_IDEAS.map((idea) => (
            <Button key={idea.title} size="sm" variant="outline" onPress={() => set(idea)}>{idea.title}</Button>
          ))}
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 12 }}>
        <IconPicker value={draft.icon} color={draft.color} onChange={(icon) => set({ icon })} />
        <View style={{ flex: 1 }}>
          <Field label="Name" error={tried && !draft.title.trim() ? problem : undefined}>
            <Input label="Name" value={draft.title} maxLength={80} placeholder="Deep work" onChangeText={(title) => set({ title })} />
          </Field>
        </View>
      </View>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="From"><TimeField label="From" value={draft.start} onChange={(start) => set({ start })} /></Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="To"><TimeField label="To" value={draft.end} onChange={(end) => set({ end })} /></Field>
        </View>
      </View>

      <Field label="When" error={tried && noDays ? "Pick at least one day." : undefined}>
        <Segments
          label="When"
          value={repeats ? "weekly" : "once"}
          onChange={(value) => set(value === "weekly" ? { date: undefined, days: draft.days.length > 0 ? draft.days : EVERY_DAY } : { date: day })}
          options={[
            { value: "once", label: day ? `Only ${formatDate(day, { weekday: "short", day: "numeric", month: "short" })}` : "One day", disabled: !day },
            { value: "weekly", label: "Every week" },
          ]}
        />
        {repeats && <DayPicker value={draft.days} onChange={(days) => set({ days })} />}
      </Field>

      <SwitchRow label="Close my phone during this block" hint="Only calls and the apps you allow stay open." value={closesPhone} onChange={setClosesPhone} />
      <ColorPicker value={draft.color} onChange={(color) => set({ color })} />

      <SheetFooter
        save={draft.id ? "Save changes" : "Add block"}
        onSave={save}
        problem={tried && problem}
        remove={draft.id ? (repeats ? "Delete on all days" : "Delete") : undefined}
        onRemove={() => {
          deleteBlock(draft.id!);
          setRules((rules) => (isBlockedDuring(rules, draft.id!) ? setBlockedDuring(rules, draft.id!, false) : rules));
          onDone();
        }}
      />
    </>
  );
}
