"use client";

import { CaretLeftIcon, CaretRightIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { type BlockDraft, newBlock } from "@/core/blocks";
import { addDays, clockOf, dayOf, eachDay, formatDate, periodOf, toMinutes } from "@/core/dates";
import type { ISODate } from "@/core/types";
import { BlockDialog } from "@/components/block-form";
import { BlockGrid } from "@/components/block-grid";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useNow, useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function BlocksPage() {
  const today = useToday();
  const now = useNow();
  const blocks = useStore((s) => s.blocks);
  const kept = useStore((s) => s.keptBlocks);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const [picked, setPicked] = useState<ISODate | null>(null);
  const [draft, setDraft] = useState<BlockDraft | null>(null);

  const date = picked ?? today;
  const week = periodOf(date, "week", weekStartsOn);
  const days = eachDay(week.start, week.end);
  const grid = {
    blocks,
    kept,
    today,
    nowMinutes: { date: dayOf(now), at: toMinutes(clockOf(now)) },
    onAdd: (day: ISODate, start: string, end: string) => setDraft(newBlock(day, start, end)),
    onEdit: setDraft,
  };

  return (
    <>
      <PageHeader
        title="Time blocks"
        action={
          <Button onClick={() => setDraft(newBlock(date))}>
            <PlusIcon weight="bold" aria-hidden />
            New block
          </Button>
        }
      >
        Give each part of your day one job. Tap a free spot to add a block.
      </PageHeader>

      <div className="mb-3 flex items-center gap-1">
        <Button size="icon" variant="ghost" aria-label="Week before" onClick={() => setPicked(addDays(date, -7))}>
          <CaretLeftIcon weight="bold" aria-hidden />
        </Button>
        <p className="min-w-44 text-center font-semibold" aria-live="polite">
          {formatDate(week.start, { day: "numeric", month: "short" })} to{" "}
          {formatDate(week.end, { day: "numeric", month: "short", year: "numeric" })}
        </p>
        <Button size="icon" variant="ghost" aria-label="Week after" onClick={() => setPicked(addDays(date, 7))}>
          <CaretRightIcon weight="bold" aria-hidden />
        </Button>
        {date !== today && (
          <Button size="sm" variant="ghost" onClick={() => setPicked(null)}>
            Today
          </Button>
        )}
      </div>

      <div className="mb-3 grid grid-cols-7 gap-1 lg:hidden" role="group" aria-label="Day">
        {days.map((day) => (
          <button
            key={day}
            type="button"
            aria-pressed={day === date}
            aria-label={formatDate(day, { weekday: "long", day: "numeric", month: "long" })}
            onClick={() => setPicked(day)}
            className={cn(
              "flex h-14 flex-col items-center justify-center rounded-lg text-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              day === date ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground",
            )}
          >
            {formatDate(day, { weekday: "short" })}
            <span className="font-heading text-lg leading-tight font-bold">{Number(day.slice(8))}</span>
          </button>
        ))}
      </div>

      <div className="hidden lg:block">
        <BlockGrid days={days} {...grid} />
      </div>
      <div className="lg:hidden">
        <BlockGrid days={[date]} {...grid} />
      </div>

      <BlockDialog draft={draft} onClose={() => setDraft(null)} />
    </>
  );
}
