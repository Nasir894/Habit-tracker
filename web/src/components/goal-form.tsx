"use client";

import { PlusIcon, XIcon } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";
import { isISODate } from "@/core/dates";
import { trackerYear } from "@/core/text";
import type { Goal, GoalStep, ISODate } from "@/core/types";
import { ColorPicker, Field, FieldGroup, IconPicker } from "@/components/pickers";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { newId } from "@/lib/id";
import { useStore } from "@/lib/store";

export function GoalDialog({
  open,
  onOpenChange,
  goal,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal?: Goal;
  today: ISODate;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <GoalForm goal={goal} today={today} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function GoalForm({ goal, today, onDone }: { goal?: Goal; today: ISODate; onDone: () => void }) {
  const saveGoal = useStore((s) => s.saveGoal);
  const deleteGoal = useStore((s) => s.deleteGoal);
  const [kind, setKind] = useState<Goal["kind"]>(goal?.kind ?? "number");
  const [title, setTitle] = useState(goal?.title ?? "");
  const [icon, setIcon] = useState(goal?.icon ?? "Target");
  const [color, setColor] = useState(goal?.color ?? "blue");
  const [dueDate, setDueDate] = useState(goal?.dueDate ?? `${trackerYear(today)}-12-31`);
  const [target, setTarget] = useState(goal?.kind === "number" ? String(goal.target) : "");
  const [unit, setUnit] = useState(goal?.kind === "number" ? goal.unit : "");
  const [steps, setSteps] = useState<GoalStep[]>(goal?.kind === "steps" ? goal.steps : [{ id: newId(), title: "" }]);
  const [tried, setTried] = useState(false);

  const startDate = goal?.startDate ?? today;
  const amount = Number(target);
  const errors = {
    title: !title.trim() ? "Give your goal a name." : undefined,
    due: !isISODate(dueDate) || dueDate < startDate ? "Pick a day after the goal starts." : undefined,
    target: kind === "number" && !(Number.isFinite(amount) && amount > 0) ? "Enter a number above 0." : undefined,
  };
  const show = (error?: string) => (tried ? error : undefined);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (errors.title || errors.due || errors.target) return;
    const base = { id: goal?.id ?? newId(), title: title.trim(), icon, color, startDate, dueDate };
    if (kind === "number") {
      saveGoal({ ...base, kind, target: amount, unit: unit.trim(), log: goal?.kind === "number" ? goal.log : {} });
    } else {
      saveGoal({ ...base, kind, steps: steps.map((s) => ({ ...s, title: s.title.trim() })).filter((s) => s.title) });
    }
    onDone();
  };

  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      <DialogHeader>
        <DialogTitle>{goal ? "Edit goal" : "New goal"}</DialogTitle>
        <DialogDescription>Something bigger that you reach a little each day.</DialogDescription>
      </DialogHeader>

      <div className="flex items-start gap-3">
        <IconPicker value={icon} color={color} onChange={setIcon} />
        <div className="flex-1">
          <Field label="Goal" error={show(errors.title)}>
            {(props) => <Input {...props} value={title} maxLength={120} placeholder="Read 24 books" onChange={(e) => setTitle(e.target.value)} />}
          </Field>
        </div>
      </div>

      {!goal && (
        <FieldGroup label="How you will reach it">
          <ToggleGroup
            type="single"
            variant="outline"
            value={kind}
            onValueChange={(value) => value && setKind(value as Goal["kind"])}
            className="grid w-full grid-cols-2"
          >
            <ToggleGroupItem value="number">Reach a number</ToggleGroupItem>
            <ToggleGroupItem value="steps">Finish steps</ToggleGroupItem>
          </ToggleGroup>
        </FieldGroup>
      )}

      {kind === "number" ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Target" error={show(errors.target)}>
            {(props) => <Input {...props} type="number" inputMode="decimal" min={0} step="any" value={target} placeholder="6000" onChange={(e) => setTarget(e.target.value)} />}
          </Field>
          <Field label="Counted in">
            {(props) => <Input {...props} value={unit} maxLength={30} placeholder="pages" onChange={(e) => setUnit(e.target.value)} />}
          </Field>
        </div>
      ) : (
        <FieldGroup label="Steps">
          <div className="grid gap-2">
            {steps.map((step, i) => (
              <div key={step.id} className="flex gap-1.5">
                <Input
                  aria-label={`Step ${i + 1}`}
                  value={step.title}
                  maxLength={160}
                  placeholder={`Step ${i + 1}`}
                  onChange={(e) => setSteps(steps.map((s) => (s.id === step.id ? { ...s, title: e.target.value } : s)))}
                />
                <Button type="button" size="icon" variant="ghost" aria-label={`Remove step ${i + 1}`} onClick={() => setSteps(steps.filter((s) => s.id !== step.id))}>
                  <XIcon aria-hidden />
                </Button>
              </div>
            ))}
          </div>
          <Button type="button" size="sm" variant="outline" className="justify-self-start" onClick={() => setSteps([...steps, { id: newId(), title: "" }])}>
            <PlusIcon aria-hidden />
            Add a step
          </Button>
        </FieldGroup>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Finish by" error={show(errors.due)}>
          {(props) => <Input {...props} type="date" min={startDate} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />}
        </Field>
        <ColorPicker value={color} onChange={setColor} />
      </div>

      <DialogFooter>
        {goal && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:text-destructive sm:mr-auto"
            onClick={() => {
              deleteGoal(goal.id);
              onDone();
            }}
          >
            Delete goal
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">{goal ? "Save changes" : "Add goal"}</Button>
      </DialogFooter>
    </form>
  );
}
