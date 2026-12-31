"use client";

import { useState } from "react";
import type { ISODate, NumberGoal } from "@/core/types";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/** How much of a number goal was done on one day. Saves on Enter or when you leave the field. */
export function GoalAmountInput({ goal, date, className }: { goal: NumberGoal; date: ISODate; className?: string }) {
  const logGoal = useStore((s) => s.logGoal);
  const saved = goal.log[date]?.toString() ?? "";
  const [text, setText] = useState<string | null>(null);

  const commit = () => {
    if (text === null) return;
    const amount = Number(text);
    if (Number.isFinite(amount) && amount >= 0) logGoal(goal.id, date, amount);
    setText(null);
  };

  return (
    <Input
      type="number"
      inputMode="decimal"
      min={0}
      step="any"
      aria-label={`${goal.unit || "Amount"} done for ${goal.title}`}
      placeholder="0"
      value={text ?? saved}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={cn("text-right tabular-nums", className)}
    />
  );
}
