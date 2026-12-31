"use client";

import { ArrowLeftIcon, CaretLeftIcon, CaretRightIcon, PauseIcon, PencilSimpleIcon, PlayIcon, TrashIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { addDays, eachDay, formatDate, periodOf, weekdayOf, weekdayOrder } from "@/core/dates";
import { scoreOf, statusOf, streaks, tally, unitName, type Tally } from "@/core/habits";
import type { Habit, ISODate } from "@/core/types";
import { MonthBars } from "@/components/charts/month-bars";
import { TimeDots } from "@/components/charts/time-dots";
import { Confirm } from "@/components/confirm";
import { HabitDialog } from "@/components/habit-form";
import { describeHabit, HabitRow } from "@/components/habit-row";
import { HabitTile } from "@/components/habit-tile";
import { Empty } from "@/components/page-header";
import { describeDays, weekdayName } from "@/components/pickers";
import { Button } from "@/components/ui/button";
import { hue } from "@/lib/colors";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { trackerYear } from "@/lib/year";

export function HabitPage() {
  const id = useSearchParams().get("id");
  const habit = useStore((s) => s.habits.find((h) => h.id === id));
  if (!habit) {
    return (
      <Empty title="This habit is not here" action={<Button asChild><Link href="/habits">See your habits</Link></Button>}>
        It may have been deleted.
      </Empty>
    );
  }
  return <HabitDetail key={habit.id} habit={habit} />;
}

function HabitDetail({ habit }: { habit: Habit }) {
  const router = useRouter();
  const today = useToday();
  const entries = useStore((s) => s.entries[habit.id]);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const { saveHabit, deleteHabit } = useStore.getState();
  const [editing, setEditing] = useState(false);

  const month = periodOf(today, "month");
  const thisMonth = tally(habit, entries, month.start, month.end, today);
  const year = trackerYear(today);
  const allTime = tally(habit, entries, habit.startDate, today, today);
  const streak = streaks(habit, entries, today);
  const months = Array.from({ length: 12 }, (_, i) => {
    const range = periodOf(`${year}-${String(i + 1).padStart(2, "0")}-01`, "month");
    const t = tally(habit, entries, range.start, range.end, today);
    return { key: range.key, percent: t.percent, detail: countText(habit, t) };
  });

  return (
    <>
      <Link href="/habits" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon weight="bold" className="size-4" aria-hidden />
        Habits
      </Link>
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <HabitTile habit={habit} score={scoreOf(habit, entries?.[today])} className="size-14 [&_svg]:size-8" />
        <div className="min-w-0 flex-1 basis-52">
          <h1 className="text-3xl leading-tight font-bold tracking-tight">{habit.name}</h1>
          <p className="text-muted-foreground">
            {describeHabit(habit)}. {describeDays(habit.days, weekStartsOn)}.
          </p>
        </div>
        <div className="flex gap-1.5">
          <Button variant="outline" onClick={() => setEditing(true)}>
            <PencilSimpleIcon aria-hidden />
            Edit
          </Button>
          <Button variant="outline" onClick={() => saveHabit({ ...habit, archived: !habit.archived })}>
            {habit.archived ? <PlayIcon aria-hidden /> : <PauseIcon aria-hidden />}
            {habit.archived ? "Resume" : "Pause"}
          </Button>
          <Confirm
            title={`Delete ${habit.name}?`}
            description="This removes every day you logged for it, and any reward tied to it. Pause it instead if you want to keep the history."
            action="Delete habit"
            onConfirm={() => {
              router.push("/habits");
              deleteHabit(habit.id);
            }}
          >
            <Button size="icon" variant="outline" aria-label="Delete habit">
              <TrashIcon aria-hidden />
            </Button>
          </Confirm>
        </div>
      </header>

      <dl className="mb-6 grid grid-cols-2 overflow-hidden rounded-xl border bg-card sm:grid-cols-4 [&>div]:px-5 [&>div]:py-4 max-sm:[&>div:nth-child(even)]:border-l max-sm:[&>div:nth-child(n+3)]:border-t sm:[&>div+div]:border-l">
        <Stat label={formatDate(today, { month: "long" })} value={percentText(thisMonth)} note={countText(habit, thisMonth)} />
        <Stat label="Current streak" value={String(streak.current)} note={streak.current === 1 ? "day in a row" : "days in a row"} />
        <Stat label="Best streak" value={String(streak.best)} note={streak.best === 1 ? "day in a row" : "days in a row"} />
        <Stat label="Since you started" value={percentText(allTime)} note={countText(habit, allTime)} />
      </dl>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <MonthCalendar habit={habit} today={today} />
        <div className="grid gap-6">
          {habit.kind === "window" && (
            <ChartCard title="Your times, last 30 days">
              <TimeDots habit={habit} entries={entries} today={today} />
            </ChartCard>
          )}
          <ChartCard title={`Success rate by month, ${year}`}>
            <MonthBars months={months} target={habit.target} color={habit.color} current={month.key} />
          </ChartCard>
        </div>
      </div>

      <HabitDialog open={editing} onOpenChange={setEditing} habit={habit} today={today} />
    </>
  );
}

function percentText(t: Tally): string {
  return t.percent === null ? "–" : `${Math.round(t.percent)}%`;
}

function countText(habit: Habit, t: Tally): string {
  return t.possible === 0 ? "Nothing to count yet" : `${t.done} of ${t.possible} ${unitName(habit, t.possible)}`;
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-3xl leading-none font-semibold">{value}</dd>
      <dd className="mt-1.5 text-sm text-muted-foreground">{note}</dd>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="mb-6 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

const STATUS_TEXT = { done: "done", partial: "partly done", missed: "missed", open: "not logged", off: "not planned" };

/** One month at a time. Picking a day shows the controls to change it. */
function MonthCalendar({ habit, today }: { habit: Habit; today: ISODate }) {
  const entries = useStore((s) => s.entries[habit.id]);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const [selected, setSelected] = useState<ISODate>(today);
  const [shown, setShown] = useState(periodOf(today, "month").start);
  const month = periodOf(shown, "month");
  const lead = (weekdayOf(month.start) - weekStartsOn + 7) % 7;
  const canEdit = selected <= today && statusOf(habit, entries?.[selected], selected) !== "off";

  return (
    <section className="overflow-hidden rounded-xl border bg-card" style={hue(habit.color)}>
      <div className="flex items-center justify-between p-4 pb-2 sm:p-5 sm:pb-2">
        <h2 className="text-lg font-bold" aria-live="polite">
          {formatDate(month.start, { month: "long", year: "numeric" })}
        </h2>
        <div className="flex">
          <Button size="icon" variant="ghost" aria-label="Month before" onClick={() => setShown(periodOf(addDays(month.start, -1), "month").start)}>
            <CaretLeftIcon weight="bold" aria-hidden />
          </Button>
          <Button size="icon" variant="ghost" aria-label="Month after" onClick={() => setShown(addDays(month.end, 1))}>
            <CaretRightIcon weight="bold" aria-hidden />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 px-4 pb-4 sm:gap-1.5 sm:px-5">
        {weekdayOrder(weekStartsOn).map((day) => (
          <span key={day} className="pb-1 text-center text-xs text-muted-foreground">
            {weekdayName(day)}
          </span>
        ))}
        {eachDay(month.start, month.end).map((date, i) => {
          const status = statusOf(habit, entries?.[date], date);
          const waiting = status === "off" || date > today || (date === today && status === "open");
          const score = waiting ? 0 : scoreOf(habit, entries?.[date]);
          return (
            <button
              key={date}
              type="button"
              aria-pressed={date === selected}
              aria-label={`${formatDate(date, { day: "numeric", month: "long" })}, ${date > today && status !== "off" ? "still to come" : STATUS_TEXT[status]}`}
              onClick={() => setSelected(date)}
              style={{ gridColumnStart: i === 0 ? lead + 1 : undefined }}
              className={cn(
                "relative flex aspect-square max-h-14 w-full items-center justify-center overflow-hidden rounded-md text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                waiting ? "border border-border text-muted-foreground" : "bg-(--level-0)",
                status === "off" && "opacity-55",
                date === selected && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
              )}
            >
              <span className="absolute inset-x-0 bottom-0 bg-(--hue)" style={{ height: `${score * 100}%`, opacity: score === 1 ? 1 : 0.45 }} />
              <span className={cn("relative", score === 1 && "font-semibold text-(--on-hue)")}>{Number(date.slice(8))}</span>
            </button>
          );
        })}
      </div>
      <div className="border-t">
        <p className="px-4 pt-3 text-sm font-medium sm:px-5">{formatDate(selected, { weekday: "long", day: "numeric", month: "long" })}</p>
        {canEdit ? (
          <ul>
            <HabitRow habit={habit} date={selected} today={today} />
          </ul>
        ) : (
          <p className="px-4 pt-1 pb-4 text-sm text-muted-foreground sm:px-5">
            {selected > today ? "This day has not come yet." : selected < habit.startDate ? "This is before the habit started." : "Not planned for this day."}
          </p>
        )}
      </div>
    </section>
  );
}
