"use client";

import { useState, type FormEvent } from "react";
import { blockMinutes } from "@/core/blocks";
import { formatDate, formatDuration } from "@/core/dates";
import { EVERY_DAY } from "@/core/presets";
import type { Block, ISODate } from "@/core/types";
import { ColorPicker, DayPicker, Field, FieldGroup, IconPicker } from "@/components/pickers";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { newId } from "@/lib/id";
import { useStore } from "@/lib/store";

export type BlockDraft = Omit<Block, "id"> & { id?: string };

export function newBlock(date: ISODate, start = "09:00", end = "10:00"): BlockDraft {
  return { title: "", icon: "Timer", color: "aqua", start, end, days: [], date };
}

const IDEAS: Pick<Block, "title" | "icon" | "color" | "start" | "end">[] = [
  { title: "Deep work", icon: "Laptop", color: "blue", start: "09:00", end: "11:00" },
  { title: "No phone", icon: "DeviceMobileSlash", color: "violet", start: "22:00", end: "23:30" },
  { title: "Exercise", icon: "Barbell", color: "green", start: "18:00", end: "19:00" },
  { title: "Reading", icon: "BookOpen", color: "magenta", start: "21:00", end: "21:30" },
];

export function BlockDialog({ draft, onClose }: { draft: BlockDraft | null; onClose: () => void }) {
  return (
    <Dialog open={draft !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>{draft && <BlockForm initial={draft} onDone={onClose} />}</DialogContent>
    </Dialog>
  );
}

function BlockForm({ initial, onDone }: { initial: BlockDraft; onDone: () => void }) {
  const saveBlock = useStore((s) => s.saveBlock);
  const deleteBlock = useStore((s) => s.deleteBlock);
  const [draft, setDraft] = useState(initial);
  const [tried, setTried] = useState(false);
  // Remembers the day a one-off block was for, while the repeat option is tried out.
  const [day] = useState(initial.date);
  const set = (patch: Partial<BlockDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const repeats = draft.date === undefined;
  const noDays = repeats && draft.days.length === 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!draft.title.trim() || noDays) return;
    const { date, ...rest } = draft;
    saveBlock({ ...rest, id: draft.id ?? newId(), title: draft.title.trim(), ...(date ? { date, days: [] } : {}) });
    onDone();
  };

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <DialogHeader>
        <DialogTitle>{draft.id ? "Edit time block" : "New time block"}</DialogTitle>
        <DialogDescription>
          {formatDuration(blockMinutes(draft))}
          {draft.end <= draft.start && ", ending the next day"}
        </DialogDescription>
      </DialogHeader>

      {!draft.id && (
        <div className="flex flex-wrap gap-2">
          {IDEAS.map((idea) => (
            <Button key={idea.title} type="button" size="sm" variant="outline" onClick={() => set(idea)}>
              {idea.title}
            </Button>
          ))}
        </div>
      )}

      <div className="flex items-start gap-3">
        <IconPicker value={draft.icon} color={draft.color} onChange={(icon) => set({ icon })} />
        <div className="flex-1">
          <Field label="Name" error={tried && !draft.title.trim() ? "Give this block a name." : undefined}>
            {(props) => <Input {...props} value={draft.title} maxLength={80} placeholder="Deep work" onChange={(e) => set({ title: e.target.value })} />}
          </Field>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="From">
          {(props) => <Input {...props} type="time" value={draft.start} onChange={(e) => e.target.value && set({ start: e.target.value })} />}
        </Field>
        <Field label="To">
          {(props) => <Input {...props} type="time" value={draft.end} onChange={(e) => e.target.value && set({ end: e.target.value })} />}
        </Field>
      </div>

      <FieldGroup label="When" hint={tried && noDays ? "Pick at least one day." : undefined}>
        <ToggleGroup
          type="single"
          variant="outline"
          value={repeats ? "weekly" : "once"}
          onValueChange={(value) => {
            if (value === "weekly") set({ date: undefined, days: draft.days.length > 0 ? draft.days : EVERY_DAY });
            if (value === "once" && day) set({ date: day });
          }}
          className="grid w-full grid-cols-2"
        >
          <ToggleGroupItem value="once" disabled={!day}>
            {day ? `Only ${formatDate(day, { weekday: "short", day: "numeric", month: "short" })}` : "One day"}
          </ToggleGroupItem>
          <ToggleGroupItem value="weekly">Every week</ToggleGroupItem>
        </ToggleGroup>
        {repeats && <DayPicker value={draft.days} onChange={(days) => set({ days })} />}
      </FieldGroup>

      <ColorPicker value={draft.color} onChange={(color) => set({ color })} />

      <DialogFooter>
        {draft.id && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:text-destructive sm:mr-auto"
            onClick={() => {
              deleteBlock(draft.id!);
              onDone();
            }}
          >
            {repeats ? "Delete on all days" : "Delete"}
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">{draft.id ? "Save changes" : "Add block"}</Button>
      </DialogFooter>
    </form>
  );
}
