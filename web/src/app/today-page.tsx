"use client";

import { ArrowRightIcon, CaretLeftIcon, CaretRightIcon, CheckIcon, FlameIcon, GiftIcon, PlayIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { blockMinutes, blocksOn } from "@/core/blocks";
import { addDays, clockOf, daysBetween, formatDate, formatTime, isISODate, toMinutes } from "@/core/dates";
import { goalPace, goalProgress } from "@/core/goals";
import { activeHabits, isLogged, isPlanned, scoreOf, summarizeDay, summarizeYear } from "@/core/habits";
import type { Habit, ISODate, NumberGoal } from "@/core/types";
import { BlockDialog, newBlock, type BlockDraft } from "@/components/block-form";
import { ActivityGraph } from "@/components/charts/activity-graph";
import { DayRibbon } from "@/components/day-ribbon";
import { Glyph } from "@/components/glyph";
import { HabitDialog } from "@/components/habit-form";
import { HabitRow } from "@/components/habit-row";
import { GoalAmountInput } from "@/components/goal-amount-input";
import { Empty } from "@/components/page-header";
import { RewardMeter } from "@/components/reward-meter";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { hue } from "@/lib/colors";
import { MAX_FOCUS } from "@/lib/focus";
import { formatAmount } from "@/lib/format";
import { useNow, useToday } from "@/lib/hooks";
import { useRewardViews } from "@/lib/rewards";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { FIRST_YEAR, trackerYear } from "@/lib/year";

export function TodayPage() {
  const router = useRouter();
  const param = useSearchParams().get("d");
  const today = useToday();
  const date = isISODate(param) ? param : today;
  const go = (to: ISODate) => router.replace(to === today ? "/" : `/?d=${to}`, { scroll: false });

  const allHabits = useStore((s) => s.habits);
  const entries = useStore((s) => s.entries);

  const habits = useMemo(() => activeHabits(allHabits), [allHabits]);
  const planned = habits.filter((h) => isPlanned(h, date));
  const yesterday = addDays(today, -1);
  const unfinished =
    date === today ? habits.filter((h) => isPlanned(h, yesterday) && !isLogged(h, entries[h.id]?.[yesterday])) : [];
  const readyRewards = useRewardViews(today).reduce((n, v) => n + v.ready.length, 0);

  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {formatDate(date, { weekday: "long", day: "numeric", month: "long" })}
          </h1>
          <p className="mt-1 text-muted-foreground">{describeDay(date, today)}</p>
        </div>
        <div className="flex items-center gap-1">
          {date !== today && (
            <Button size="sm" variant="ghost" onClick={() => go(today)}>
              Back to today
            </Button>
          )}
          <Button size="icon" variant="outline" aria-label="Day before" onClick={() => go(addDays(date, -1))}>
            <CaretLeftIcon weight="bold" aria-hidden />
          </Button>
          <Button size="icon" variant="outline" aria-label="Day after" onClick={() => go(addDays(date, 1))}>
            <CaretRightIcon weight="bold" aria-hidden />
          </Button>
        </div>
      </header>

      {habits.length > 0 && <YearActivity habits={habits} date={date} today={today} onPick={go} />}

      {readyRewards > 0 && (
        <Link
          href="/rewards"
          className="mt-5 flex items-center gap-3 rounded-xl bg-reward-soft px-4 py-3.5 font-semibold text-reward-ink outline-none transition-[filter] hover:brightness-97 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <GiftIcon weight="fill" className="size-6" aria-hidden />
          {readyRewards === 1 ? "You earned a reward" : `You earned ${readyRewards} rewards`}
          <ArrowRightIcon weight="bold" className="ml-auto size-5" aria-hidden />
        </Link>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="grid gap-6">
          {unfinished.length > 0 && (
            <Panel title="Still open from yesterday">
              <ul className="divide-y">
                {unfinished.map((habit) => (
                  <HabitRow key={habit.id} habit={habit} date={yesterday} today={today} />
                ))}
              </ul>
            </Panel>
          )}
          <HabitPanel habits={planned} anyHabits={habits.length > 0} date={date} today={today} />
        </div>
        <div className="grid gap-6">
          <DayGoals date={date} today={today} />
          <BlockList date={date} today={today} />
          {date === today && <NextReward today={today} />}
        </div>
      </div>
    </>
  );
}

function describeDay(date: ISODate, today: ISODate): string {
  const offset = daysBetween(today, date);
  const near = offset === 0 ? "Today" : offset === -1 ? "Yesterday" : offset === 1 ? "Tomorrow" : null;
  const toStart = daysBetween(date, `${FIRST_YEAR}-01-01`);
  const place =
    toStart > 0
      ? `${toStart} ${toStart === 1 ? "day" : "days"} until ${FIRST_YEAR}`
      : `Day ${daysBetween(`${date.slice(0, 4)}-01-01`, date) + 1} of ${date.slice(0, 4)}`;
  return near ? `${near}. ${place}.` : `${place}.`;
}

/** The year so far. Picking a square shows that day below. */
function YearActivity({ habits, date, today, onPick }: { habits: Habit[]; date: ISODate; today: ISODate; onPick: (date: ISODate) => void }) {
  const entries = useStore((s) => s.entries);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const year = trackerYear(date);
  const { kept, run } = summarizeYear(habits, entries, year, today);
  return (
    <Panel
      title={kept === 0 ? `Your ${year}, day by day` : `${formatAmount(kept)} ${kept === 1 ? "habit" : "habits"} kept in ${year}`}
      aside={
        <Button asChild size="sm" variant="ghost">
          <Link href="/year">See the year</Link>
        </Button>
      }
    >
      <div className="px-4 pb-4 sm:px-5">
        <ActivityGraph
          year={year}
          habits={habits}
          entries={entries}
          today={today}
          selected={date}
          weekStartsOn={weekStartsOn}
          onPick={onPick}
          note={
            run > 1 ? (
              <span className="flex items-center gap-1.5">
                <FlameIcon weight="fill" className="size-4 text-reward" aria-hidden />
                {run} good days in a row
              </span>
            ) : today < `${year}-01-01` ? (
              "The first square opens on 1 January"
            ) : (
              "More colour, better day"
            )
          }
        />
      </div>
    </Panel>
  );
}

function Panel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <div className="flex min-h-14 items-center justify-between gap-3 px-4 pt-3 pb-2 sm:px-5">
        <h2 className="text-lg font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function HabitPanel({ habits, anyHabits, date, today }: { habits: Habit[]; anyHabits: boolean; date: ISODate; today: ISODate }) {
  const entries = useStore((s) => s.entries);
  const [adding, setAdding] = useState(false);

  if (habits.length === 0) {
    return (
      <>
        <Empty
          title={anyHabits ? "Nothing planned" : "No habits yet"}
          action={anyHabits ? undefined : <Button onClick={() => setAdding(true)}>Add a habit</Button>}
        >
          {anyHabits ? "None of your habits are planned for this day." : "Add your first habit and start filling in squares."}
        </Empty>
        <HabitDialog open={adding} onOpenChange={setAdding} today={today} />
      </>
    );
  }

  if (date > today) {
    return (
      <Panel title="Habits">
        <p className="px-4 pb-4 text-muted-foreground sm:px-5">
          You can check in when this day comes. Goals and time blocks can be planned now.
        </p>
      </Panel>
    );
  }

  const day = summarizeDay(habits, entries, date);
  return (
    <Panel
      title="Habits"
      aside={
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">
            {day.done} of {day.planned} done
          </span>
          <span className="flex gap-1" aria-hidden>
            {habits.map((habit) => (
              <span key={habit.id} className="relative size-4 overflow-hidden rounded-[4px] bg-(--level-0)" style={hue(habit.color)}>
                <span
                  className="absolute inset-x-0 bottom-0 bg-(--hue) transition-[height] duration-500"
                  style={{ height: `${scoreOf(habit, entries[habit.id]?.[date]) * 100}%` }}
                />
              </span>
            ))}
          </span>
        </div>
      }
    >
      <ul className="divide-y">
        {habits.map((habit) => (
          <HabitRow key={habit.id} habit={habit} date={date} today={today} />
        ))}
      </ul>
    </Panel>
  );
}

function DayGoals({ date, today }: { date: ISODate; today: ISODate }) {
  const goals = useStore((s) => s.dayGoals[date]) ?? [];
  const before = useStore((s) => s.dayGoals[addDays(date, -1)]) ?? [];
  const bigGoals = useStore((s) => s.goals);
  const { addDayGoals, toggleDayGoal, removeDayGoal } = useStore.getState();
  const [title, setTitle] = useState("");

  const leftOver = before.filter((g) => !g.done && !goals.some((x) => x.title === g.title));
  const numberGoals = bigGoals.filter(
    (g): g is NumberGoal => g.kind === "number" && g.startDate <= date && g.dueDate >= date && (goalProgress(g) < 1 || g.log[date] !== undefined),
  );

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    addDayGoals(date, [title.trim()]);
    setTitle("");
  };

  return (
    <Panel title={date === today ? "Goals for today" : "Goals for this day"}>
      <div className="grid gap-1 px-4 pb-4 sm:px-5">
        {date <= today &&
          numberGoals.map((goal) => {
            const pace = goalPace(goal, date);
            return (
              <div key={goal.id} className="flex items-center gap-3 py-1.5" style={hue(goal.color)}>
                <Glyph name={goal.icon} className="size-5 shrink-0 text-[color-mix(in_oklab,var(--hue)_70%,var(--foreground))]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{goal.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {pace.today >= pace.perDay ? "On pace for today" : `${formatAmount(pace.perDay)} ${goal.unit} today`}
                  </p>
                </div>
                <GoalAmountInput goal={goal} date={date} className="w-20" />
              </div>
            );
          })}
        {goals.map((goal) => (
          <div key={goal.id} className="group flex items-center gap-3 py-1.5">
            <Checkbox
              id={goal.id}
              checked={goal.done}
              onCheckedChange={() => toggleDayGoal(date, goal.id)}
              className="size-5 rounded-[6px]"
            />
            <label htmlFor={goal.id} className={cn("min-w-0 flex-1 break-words", goal.done && "text-muted-foreground line-through")}>
              {goal.title}
            </label>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Remove ${goal.title}`}
              className="text-muted-foreground lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100"
              onClick={() => removeDayGoal(date, goal.id)}
            >
              <XIcon aria-hidden />
            </Button>
          </div>
        ))}
        <form onSubmit={add} className="mt-1 flex gap-2">
          <Input
            aria-label="New goal for the day"
            value={title}
            maxLength={160}
            placeholder="One thing to get done"
            onChange={(e) => setTitle(e.target.value)}
          />
          <Button type="submit" size="icon" variant="secondary" aria-label="Add goal">
            <PlusIcon weight="bold" aria-hidden />
          </Button>
        </form>
        {leftOver.length > 0 && (
          <Button variant="link" className="mt-1 h-auto justify-start p-0" onClick={() => addDayGoals(date, leftOver.map((g) => g.title))}>
            Bring over {leftOver.length} unfinished from {date === today ? "yesterday" : "the day before"}
          </Button>
        )}
      </div>
    </Panel>
  );
}

function BlockList({ date, today }: { date: ISODate; today: ISODate }) {
  const router = useRouter();
  const blocks = blocksOn(useStore((s) => s.blocks), date);
  const kept = useStore((s) => s.keptBlocks[date]) ?? [];
  const running = useStore((s) => s.focus);
  const habits = activeHabits(useStore((s) => s.habits));
  const dayEndsAt = useStore((s) => s.settings.dayEndsAt);
  const now = useNow();
  const { setBlockKept, startFocus } = useStore.getState();
  const [draft, setDraft] = useState<BlockDraft | null>(null);

  return (
    <Panel
      title="Time blocks"
      aside={
        <Button size="sm" variant="ghost" onClick={() => setDraft(newBlock(date))}>
          <PlusIcon weight="bold" aria-hidden />
          Add
        </Button>
      }
    >
      <div className="px-4 pt-1 pb-3 sm:px-5">
        <DayRibbon
          date={date}
          blocks={blocks}
          habits={habits}
          keptIds={kept}
          now={date === today ? toMinutes(clockOf(now)) : null}
          dayEndsAt={dayEndsAt}
        />
      </div>
      {blocks.length === 0 ? (
        <p className="px-4 pb-4 text-muted-foreground sm:px-5">Plan a few hours, such as no phone from 10 PM.</p>
      ) : (
        <ul className="grid gap-0.5 px-2 pb-3 sm:px-3">
          {blocks.map((block) => {
            const isKept = kept.includes(block.id);
            const minutes = blockMinutes(block);
            return (
              <li key={block.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5" style={hue(block.color)}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isKept}
                  aria-label={`${block.title} kept`}
                  disabled={date > today}
                  onClick={() => setBlockKept(block.id, date, !isKept)}
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    isKept ? "bg-(--hue) text-(--on-hue)" : "bg-(--hue)/14 text-[color-mix(in_oklab,var(--hue)_70%,var(--foreground))]",
                  )}
                >
                  {isKept ? <CheckIcon weight="bold" className="size-4.5" aria-hidden /> : <Glyph name={block.icon} className="size-5" />}
                </button>
                <button type="button" onClick={() => setDraft(block)} className="min-w-0 flex-1 rounded-sm text-left outline-none focus-visible:underline">
                  <span className="block truncate font-medium">{block.title}</span>
                  <span className="block text-sm text-muted-foreground">
                    {formatTime(block.start)} to {formatTime(block.end)}
                  </span>
                </button>
                {date === today && !isKept && !running && minutes <= MAX_FOCUS && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Start a focus session for ${block.title}`}
                    onClick={() => {
                      startFocus({ title: block.title, minutes, endsAt: Date.now() + minutes * 60_000, blockId: block.id, date });
                      router.push("/focus");
                    }}
                  >
                    <PlayIcon weight="fill" aria-hidden />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <BlockDialog draft={draft} onClose={() => setDraft(null)} />
    </Panel>
  );
}

/** The reward closest to being unlocked. */
function NextReward({ today }: { today: ISODate }) {
  const next = useRewardViews(today)
    .filter((v) => v.current?.state === "locked")
    .sort((a, b) => b.current!.done / b.current!.needed - a.current!.done / a.current!.needed)[0];
  if (!next) return null;
  return (
    <Panel
      title="Next reward"
      aside={
        <Button asChild size="sm" variant="ghost">
          <Link href="/rewards">See all</Link>
        </Button>
      }
    >
      <div className="flex items-start gap-3 px-4 pb-4 sm:px-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-reward-soft text-reward-ink">
          <Glyph name={next.reward.icon} className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{next.reward.title}</p>
          <RewardMeter view={next} round={next.current!} />
        </div>
      </div>
    </Panel>
  );
}
