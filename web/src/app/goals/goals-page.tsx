"use client";

import { CheckIcon, PencilSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { daysBetween, formatDate } from "@/core/dates";
import { goalAmount, goalPace, goalProgress } from "@/core/goals";
import type { Goal, ISODate, NumberGoal, StepsGoal } from "@/core/types";
import { GoalAmountInput } from "@/components/goal-amount-input";
import { GoalDialog } from "@/components/goal-form";
import { HabitTile } from "@/components/habit-tile";
import { Empty, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { hue } from "@/lib/colors";
import { formatAmount } from "@/lib/format";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function GoalsPage() {
  const today = useToday();
  const goals = useStore((s) => s.goals);
  const [editing, setEditing] = useState<Goal | "new" | null>(null);

  const reached = goals.filter((g) => goalProgress(g) >= 1);
  const active = goals.filter((g) => goalProgress(g) < 1).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const add = (
    <Button onClick={() => setEditing("new")}>
      <PlusIcon weight="bold" aria-hidden />
      New goal
    </Button>
  );

  return (
    <>
      <PageHeader title="Goals" action={goals.length > 0 && add}>
        Bigger things to reach this year, with what they need from you today.
      </PageHeader>

      {goals.length === 0 ? (
        <Empty title="No goals yet" action={add}>
          Set one, such as reading 6,000 pages, and see how much to do each day to get there.
        </Empty>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {active.map((goal) => (
            <GoalCard key={goal.id} goal={goal} today={today} onEdit={() => setEditing(goal)} />
          ))}
        </div>
      )}

      {reached.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-bold">Reached</h2>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {reached.map((goal) => (
              <GoalCard key={goal.id} goal={goal} today={today} onEdit={() => setEditing(goal)} />
            ))}
          </div>
        </section>
      )}

      <GoalDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        goal={editing && editing !== "new" ? editing : undefined}
        today={today}
      />
    </>
  );
}

function dueText(goal: Goal, today: ISODate): string {
  const left = daysBetween(today, goal.dueDate);
  const due = formatDate(goal.dueDate, { day: "numeric", month: "short", year: "numeric" });
  if (goalProgress(goal) >= 1) return "Done";
  if (left < 0) return `Was due ${due}`;
  if (left === 0) return "Due today";
  return `By ${due}, ${left} ${left === 1 ? "day" : "days"} left`;
}

function GoalCard({ goal, today, onEdit }: { goal: Goal; today: ISODate; onEdit: () => void }) {
  const progress = goalProgress(goal);
  return (
    <article className="rounded-xl border bg-card p-4 sm:p-5" style={hue(goal.color)}>
      <div className="flex items-start gap-3.5">
        <HabitTile habit={goal} score={progress} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug font-bold break-words">{goal.title}</h3>
          <p className="text-sm text-muted-foreground">{dueText(goal, today)}</p>
        </div>
        <Button size="icon-sm" variant="ghost" aria-label={`Edit ${goal.title}`} onClick={onEdit}>
          <PencilSimpleIcon aria-hidden />
        </Button>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-(--hue)/18">
        <div className="h-full rounded-full bg-(--hue) transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
      </div>
      {goal.kind === "number" ? <NumberBody goal={goal} today={today} /> : <StepsBody goal={goal} today={today} />}
    </article>
  );
}

function NumberBody({ goal, today }: { goal: NumberGoal; today: ISODate }) {
  const pace = goalPace(goal, today);
  const amount = goalAmount(goal);
  const reached = amount >= goal.target;
  return (
    <>
      <p className="mt-2 text-sm">
        <span className="font-semibold">{amount.toLocaleString("en-GB")}</span> of {goal.target.toLocaleString("en-GB")} {goal.unit}
      </p>
      {!reached && (
        <div className="mt-4 flex items-center gap-3 rounded-lg bg-muted px-3.5 py-2.5">
          <p className="flex-1 text-sm">
            {pace.today >= pace.perDay ? (
              "You are on pace for today."
            ) : (
              <>
                Today needs <span className="font-semibold">{formatAmount(pace.perDay)} {goal.unit}</span>
              </>
            )}
          </p>
          <GoalAmountInput goal={goal} date={today} className="w-24 bg-card" />
        </div>
      )}
    </>
  );
}

function StepsBody({ goal, today }: { goal: StepsGoal; today: ISODate }) {
  const toggleStep = useStore((s) => s.toggleStep);
  const done = goal.steps.filter((s) => s.doneOn).length;
  if (goal.steps.length === 0) {
    return <p className="mt-3 text-sm text-muted-foreground">Edit this goal to add its first step.</p>;
  }
  return (
    <>
      <p className="mt-2 text-sm">
        <span className="font-semibold">{done}</span> of {goal.steps.length} steps
      </p>
      <ul className="mt-3 grid gap-0.5">
        {goal.steps.map((step) => (
          <li key={step.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={!!step.doneOn}
              onClick={() => toggleStep(goal.id, step.id, today)}
              className="flex w-full items-center gap-3 rounded-md px-1 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-[6px] border-2",
                  step.doneOn ? "border-(--hue) bg-(--hue) text-(--on-hue)" : "border-input",
                )}
              >
                {step.doneOn && <CheckIcon weight="bold" className="size-3" aria-hidden />}
              </span>
              <span className={cn("min-w-0 break-words", step.doneOn && "text-muted-foreground line-through")}>{step.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
