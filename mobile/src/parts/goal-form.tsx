import { useState } from "react";
import { View } from "react-native";
import { trackerYear } from "@core/text";
import type { Goal, GoalStep, ISODate, NumberGoal } from "@core/types";
import { newId } from "@/lib/id";
import { useStore } from "@/lib/store";
import { ColorPicker, DateField, Field, IconPicker, Input, Segments } from "@/ui/form";
import { PlusIcon, XIcon } from "@/ui/icons";
import { Button } from "@/ui/kit";
import { Sheet, SheetFooter, SheetHeader } from "@/ui/overlay";

export function GoalSheet({ open, onClose, goal, today }: { open: boolean; onClose: () => void; goal?: Goal; today: ISODate }) {
  return (
    <Sheet open={open} onClose={onClose} label="Goal">
      <GoalForm goal={goal} today={today} onDone={onClose} />
    </Sheet>
  );
}

function GoalForm({ goal, today, onDone }: { goal?: Goal; today: ISODate; onDone: () => void }) {
  const { saveGoal, deleteGoal } = useStore.getState();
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
  const amount = readAmount(target);
  const errors = {
    title: title.trim() ? undefined : "Give your goal a name.",
    due: dueDate < startDate ? "Pick a day after the goal starts." : undefined,
    target: kind === "number" && !(Number.isFinite(amount) && amount > 0) ? "Enter a number above 0." : undefined,
  };
  const show = (error?: string) => (tried ? error : undefined);

  const save = () => {
    setTried(true);
    if (errors.title || errors.due || errors.target) return;
    const base = { id: goal?.id ?? newId(), title: title.trim(), icon, color, startDate, dueDate };
    if (kind === "number") saveGoal({ ...base, kind, target: amount, unit: unit.trim(), log: goal?.kind === "number" ? goal.log : {} });
    else saveGoal({ ...base, kind, steps: steps.map((s) => ({ ...s, title: s.title.trim() })).filter((s) => s.title) });
    onDone();
  };

  return (
    <>
      <SheetHeader title={goal ? "Edit goal" : "New goal"} onClose={onDone}>Something bigger that you reach a little each day.</SheetHeader>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <IconPicker value={icon} color={color} onChange={setIcon} />
        <View style={{ flex: 1 }}>
          <Field label="Goal" error={show(errors.title)}>
            <Input label="Goal" value={title} maxLength={120} placeholder="Read 24 books" onChangeText={setTitle} />
          </Field>
        </View>
      </View>

      {!goal && (
        <Field label="How you will reach it">
          <Segments label="How you will reach it" value={kind} onChange={setKind} options={[{ value: "number", label: "Reach a number" }, { value: "steps", label: "Finish steps" }]} />
        </Field>
      )}

      {kind === "number" ? (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Field label="Target" error={show(errors.target)}>
              <Input label="Target" keyboardType="decimal-pad" value={target} placeholder="6000" onChangeText={setTarget} />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Counted in">
              <Input label="Counted in" value={unit} maxLength={30} placeholder="pages" onChangeText={setUnit} />
            </Field>
          </View>
        </View>
      ) : (
        <Field label="Steps">
          {steps.map((step, i) => (
            <View key={step.id} style={{ flexDirection: "row", gap: 6 }}>
              <Input
                label={`Step ${i + 1}`}
                value={step.title}
                maxLength={160}
                placeholder={`Step ${i + 1}`}
                onChangeText={(text) => setSteps(steps.map((s) => (s.id === step.id ? { ...s, title: text } : s)))}
                style={{ flex: 1 }}
              />
              <Button icon={XIcon} variant="ghost" accessibilityLabel={`Remove step ${i + 1}`} onPress={() => setSteps(steps.filter((s) => s.id !== step.id))} />
            </View>
          ))}
          <Button icon={PlusIcon} variant="outline" style={{ alignSelf: "flex-start" }} onPress={() => setSteps([...steps, { id: newId(), title: "" }])}>
            Add a step
          </Button>
        </Field>
      )}

      <Field label="Finish by" error={show(errors.due)}>
        <DateField label="Finish by" value={dueDate} min={startDate} onChange={setDueDate} />
      </Field>
      <ColorPicker value={color} onChange={setColor} />
      <SheetFooter
        save={goal ? "Save changes" : "Add goal"}
        onSave={save}
        problem={tried && (errors.title ?? errors.target ?? errors.due)}
        remove={goal && "Delete goal"}
        onRemove={() => {
          deleteGoal(goal!.id);
          onDone();
        }}
      />
    </>
  );
}

/** Some keyboards only offer a comma. */
function readAmount(text: string): number {
  return text.trim() === "" ? NaN : Number(text.replace(",", "."));
}

/** How much of a number goal was done on one day. Saves when you leave the field. */
export function GoalAmountInput({ goal, date }: { goal: NumberGoal; date: ISODate }) {
  const logGoal = useStore((s) => s.logGoal);
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    if (text === null) return;
    const amount = text.trim() === "" ? 0 : readAmount(text);
    if (Number.isFinite(amount) && amount >= 0) logGoal(goal.id, date, amount);
    setText(null);
  };
  return (
    <Input
      label={`${goal.unit || "Amount"} done for ${goal.title}`}
      keyboardType="decimal-pad"
      placeholder="0"
      value={text ?? goal.log[date]?.toString() ?? ""}
      onChangeText={setText}
      onBlur={commit}
      onSubmitEditing={commit}
      style={{ width: 88, textAlign: "right" }}
    />
  );
}
