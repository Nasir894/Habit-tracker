"use client";

import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatDate, minDate, periodOf } from "@/core/dates";
import { activeHabits, GOOD_DAY, streaks, summarizeYear, tally } from "@/core/habits";
import type { Habit, ISODate } from "@/core/types";
import { ActivityGraph } from "@/components/charts/activity-graph";
import { MonthBars, type MonthRate } from "@/components/charts/month-bars";
import { HabitTile } from "@/components/habit-tile";
import { PageHeader } from "@/components/page-header";
import { Stat, Stats } from "@/components/stat";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { countText, percentText } from "@/lib/format";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { trackerYear } from "@/lib/year";

function monthsOf(year: number) {
  return Array.from({ length: 12 }, (_, i) => periodOf(`${year}-${String(i + 1).padStart(2, "0")}-01`, "month"));
}

export function YearPage() {
  const router = useRouter();
  const today = useToday();
  const allHabits = useStore((s) => s.habits);
  const habits = useMemo(() => activeHabits(allHabits), [allHabits]);
  const entries = useStore((s) => s.entries);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const [year, setYear] = useState(() => trackerYear(today));
  const [habitId, setHabitId] = useState("all");
  const habit = habits.find((h) => h.id === habitId) ?? null;

  const scope = habit ? [habit] : habits;
  const rates: MonthRate[] = monthsOf(year).map((month) => {
    const tallies = scope.map((h) => tally(h, entries[h.id], month.start, month.end, today)).filter((t) => t.percent !== null);
    // Every habit weighs the same, so five prayers a day do not drown out one bedtime.
    const percent = tallies.length === 0 ? null : tallies.reduce((sum, t) => sum + t.percent!, 0) / tallies.length;
    return { key: month.key, percent, detail: habit ? habit.name : "All habits" };
  });

  return (
    <>
      <PageHeader
        title={`${year}, day by day`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={habit ? habit.id : "all"} onValueChange={setHabitId}>
              <SelectTrigger aria-label="Habit to show" className="w-52 bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All habits</SelectItem>
                {habits.map((h) => (
                  <SelectItem key={h.id} value={h.id}>
                    {h.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex">
              <Button size="icon" variant="ghost" aria-label={`Show ${year - 1}`} onClick={() => setYear(year - 1)}>
                <CaretLeftIcon weight="bold" aria-hidden />
              </Button>
              <Button size="icon" variant="ghost" aria-label={`Show ${year + 1}`} onClick={() => setYear(year + 1)}>
                <CaretRightIcon weight="bold" aria-hidden />
              </Button>
            </div>
          </div>
        }
      >
        Each square is a day, with more colour for a better one. Pick one to open it.
      </PageHeader>

      <section className="mb-6 rounded-xl border bg-card p-4 sm:p-6">
        <ActivityGraph
          year={year}
          habits={habits}
          entries={entries}
          habit={habit}
          today={today}
          selected={today}
          weekStartsOn={weekStartsOn}
          onPick={(date) => router.push(date === today ? "/" : `/?d=${date}`)}
        />
      </section>

      {habit ? <HabitStats habit={habit} year={year} today={today} /> : <DayStats habits={habits} year={year} today={today} />}

      <section className="rounded-xl border bg-card p-4 sm:p-6">
        <h2 className="mb-6 text-lg font-bold">Success rate by month</h2>
        <MonthBars months={rates} target={habit?.target} color={habit?.color} current={today.slice(0, 7)} />
      </section>

      {habits.length > 0 && <MonthTable habits={habits} year={year} today={today} />}
    </>
  );
}

function DayStats({ habits, year, today }: { habits: Habit[]; year: number; today: ISODate }) {
  const entries = useStore((s) => s.entries);
  const { kept, good, full, run, best } = summarizeYear(habits, entries, year, today);
  if (kept === 0) return null;
  const inRow = (count: number) => `good ${count === 1 ? "day" : "days"} in a row`;
  return (
    <Stats>
      <Stat label="Good days" value={good} note={`${GOOD_DAY * 100}% or more done`} />
      <Stat label="Full days" value={full} note="every habit done" />
      <Stat label={today > `${year}-12-31` ? "Run at year end" : "Current run"} value={run} note={inRow(run)} />
      <Stat label="Longest run" value={best} note={inRow(best)} />
    </Stats>
  );
}

function HabitStats({ habit, year, today }: { habit: Habit; year: number; today: ISODate }) {
  const entries = useStore((s) => s.entries[habit.id]);
  const first = `${year}-01-01`;
  const last = minDate(today, `${year}-12-31`);
  const total = tally(habit, entries, first, last, today);
  if (total.possible === 0) return null;
  const { full } = summarizeYear([habit], { [habit.id]: entries ?? {} }, year, today);
  const streak = streaks(habit, entries, last, first);
  const inRow = (count: number) => `${count === 1 ? "day" : "days"} in a row`;
  return (
    <Stats>
      <Stat label="Success rate" value={percentText(total)} note={countText(habit, total)} />
      <Stat label="Full days" value={full} note="done completely" />
      <Stat label={today > last ? "Streak at year end" : "Current streak"} value={streak.current} note={inRow(streak.current)} />
      <Stat label="Longest streak" value={streak.best} note={inRow(streak.best)} />
    </Stats>
  );
}

/** The same numbers as the charts, readable without colour or hover. */
function MonthTable({ habits, year, today }: { habits: Habit[]; year: number; today: ISODate }) {
  const entries = useStore((s) => s.entries);
  const months = monthsOf(year);
  return (
    <section className="mt-6 rounded-xl border bg-card p-4 sm:p-6">
      <h2 className="mb-3 text-lg font-bold">Every habit, every month</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="min-w-48">Habit</TableHead>
            {months.map((m) => (
              <TableHead key={m.key} className="text-right">
                {formatDate(m.start, { month: "short" })}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {habits.map((habit) => (
            <TableRow key={habit.id}>
              <TableCell>
                <span className="flex items-center gap-2.5 font-medium">
                  <HabitTile habit={habit} className="size-7 rounded-md [&_svg]:size-4" />
                  {habit.name}
                </span>
              </TableCell>
              {months.map((m) => {
                const { percent } = tally(habit, entries[habit.id], m.start, m.end, today);
                return (
                  <TableCell key={m.key} className="text-right tabular-nums">
                    {percent === null ? <span className="text-muted-foreground">–</span> : `${Math.round(percent)}%`}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
