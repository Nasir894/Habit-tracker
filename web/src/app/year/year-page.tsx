"use client";

import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { eachDay, formatDate, periodOf } from "@/core/dates";
import { activeHabits, summarizeDay, tally } from "@/core/habits";
import { trackerYear } from "@/core/text";
import type { Entry, Habit, ISODate } from "@/core/types";
import { MonthBars, type MonthRate } from "@/components/charts/month-bars";
import { YearGrid, YearLegend } from "@/components/charts/year-grid";
import { HabitTile } from "@/components/habit-tile";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";

function monthsOf(year: number) {
  return Array.from({ length: 12 }, (_, i) => periodOf(`${year}-${String(i + 1).padStart(2, "0")}-01`, "month"));
}

export function YearPage() {
  const router = useRouter();
  const today = useToday();
  const habits = activeHabits(useStore((s) => s.habits));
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
        {summary(scope, entries, year, today)}
      </PageHeader>

      <section className="rounded-xl border bg-card p-4 sm:p-6">
        <div className="mb-6">
          <YearLegend habit={habit} />
        </div>
        <YearGrid
          year={year}
          habits={habits}
          entries={entries}
          habit={habit}
          today={today}
          weekStartsOn={weekStartsOn}
          onPick={(date) => router.push(date === today ? "/" : `/?d=${date}`)}
        />
      </section>

      <section className="mt-6 rounded-xl border bg-card p-4 sm:p-6">
        <h2 className="mb-6 text-lg font-bold">Success rate by month</h2>
        <MonthBars months={rates} target={habit?.target} color={habit?.color} current={today.slice(0, 7)} />
      </section>

      {habits.length > 0 && <MonthTable habits={habits} year={year} today={today} />}
    </>
  );
}

function summary(habits: Habit[], entries: Record<string, Record<ISODate, Entry>>, year: number, today: ISODate): string {
  const last = `${year}-12-31` < today ? `${year}-12-31` : today;
  const full = eachDay(`${year}-01-01`, last).filter((date) => {
    const day = summarizeDay(habits, entries, date);
    return day.planned > 0 && day.done === day.planned;
  }).length;
  if (full === 0) return "Every square is a day. It gets darker the more you get done. Pick one to open that day.";
  return `${full} full ${full === 1 ? "day" : "days"} so far. Pick a square to open that day.`;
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
