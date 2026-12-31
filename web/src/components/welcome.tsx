"use client";

import { CheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { PRESETS } from "@/core/presets";
import type { Habit, Reward } from "@/core/types";
import { HabitTile } from "@/components/habit-tile";
import { Field } from "@/components/pickers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hue } from "@/lib/colors";
import { useToday } from "@/lib/hooks";
import { newId } from "@/lib/id";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const SUGGESTED = ["bed", "prayer", "reels", "phone"];

/** The first visit: pick habits to start with, and promise yourself one reward. */
export function Welcome() {
  const start = useStore((s) => s.start);
  const today = useToday();
  const [chosen, setChosen] = useState(SUGGESTED);
  const [prize, setPrize] = useState("");

  const picked = PRESETS.filter((p) => chosen.includes(p.key));
  const rewardFor = picked[0];

  const begin = () => {
    const habits = picked.map((p) => ({ ...p.habit, id: newId(), startDate: today }) as Habit);
    const rewards: Reward[] =
      prize.trim() && habits[0]
        ? [{
            id: newId(), title: prize.trim(), icon: "Gift", habitId: habits[0].id, repeats: true, createdOn: today,
            claims: {}, rule: { type: "rate", percent: habits[0].target, period: "month" },
          }]
        : [];
    start(habits, rewards);
  };

  return (
    <div className="mx-auto grid min-h-dvh max-w-6xl items-center gap-10 px-5 py-10 md:grid-cols-[1fr_1.1fr] md:gap-16 md:px-10">
      <header>
        <SquareField />
        <h1 className="mt-8 text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
          365 days. Fill in the good ones.
        </h1>
        <p className="mt-4 max-w-md text-lg text-muted-foreground">
          Each day of 2027 is one square. Keep your habits and it fills with colour. Keep enough of them and you earn a reward.
        </p>
      </header>

      <form
        className="grid gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          begin();
        }}
      >
        <fieldset className="grid gap-2">
          <legend className="mb-3 font-heading text-xl font-bold">What do you want to keep up?</legend>
          {PRESETS.map((preset) => {
            const on = chosen.includes(preset.key);
            return (
              <button
                key={preset.key}
                type="button"
                role="checkbox"
                aria-checked={on}
                style={hue(preset.habit.color)}
                onClick={() => setChosen((c) => (on ? c.filter((k) => k !== preset.key) : [...c, preset.key]))}
                className={cn(
                  "flex items-center gap-3.5 rounded-xl border bg-card p-2.5 pr-4 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  on ? "border-foreground/30" : "border-transparent hover:border-input",
                )}
              >
                <HabitTile habit={preset.habit} score={on ? 1 : 0} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{preset.habit.name}</span>
                  <span className="block text-sm text-muted-foreground">{preset.about}</span>
                </span>
                {on && <CheckIcon weight="bold" className="size-5" aria-hidden />}
              </button>
            );
          })}
        </fieldset>

        {rewardFor && (
          <Field
            label={`"${rewardFor.habit.name}" on ${rewardFor.habit.target}% of days in a month earns you (optional)`}
            hint="You can add more rewards later."
          >
            {(props) => (
              <Input {...props} value={prize} maxLength={80} placeholder="New shoes, dinner out, a free Sunday" onChange={(e) => setPrize(e.target.value)} className="h-11 bg-card" />
            )}
          </Field>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" size="lg" className="h-12 px-7 text-base">
            {picked.length === 0 ? "Start empty" : `Start with ${picked.length} ${picked.length === 1 ? "habit" : "habits"}`}
          </Button>
          <p className="max-w-60 text-sm text-muted-foreground">No account. Everything stays in this browser.</p>
        </div>
      </form>
    </div>
  );
}

/** A small preview of a filled-in stretch of the year. Purely decorative. */
function SquareField() {
  const levels = [1, 2, 0, 3, 2, 4, 4, 0, 3, 4, 2, 4, 1, 4, 2, 4, 4, 3, 4, 4, 0, 4, 4, 4, 2, 4, 5, 4, 4, 1, 3, 4, 4, 4, 4, 4];
  return (
    <div className="grid w-fit grid-cols-12 gap-1.5" aria-hidden>
      {levels.map((level, i) => (
        <span
          key={i}
          className="size-5 animate-in rounded-[5px] fill-mode-backwards fade-in-0 zoom-in-50 sm:size-6"
          style={{ backgroundColor: level === 5 ? "var(--reward)" : `var(--level-${level})`, animationDelay: `${i * 18}ms`, animationDuration: "300ms" }}
        />
      ))}
    </div>
  );
}
