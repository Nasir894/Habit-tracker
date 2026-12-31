"use client";

import { PlayIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { blockMinutes, blocksOn } from "@/core/blocks";
import { formatDuration, formatTime } from "@/core/dates";
import type { FocusSession, ISODate } from "@/core/types";
import { Glyph } from "@/components/glyph";
import { PageHeader } from "@/components/page-header";
import { Field, FieldGroup } from "@/components/pickers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hue } from "@/lib/colors";
import { MAX_FOCUS } from "@/lib/focus";
import { useNow, useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const LENGTHS = [15, 25, 45, 60, 90, 120];

export function FocusPage() {
  const focus = useStore((s) => s.focus);
  const today = useToday();
  return focus ? <Running focus={focus} /> : <Setup today={today} />;
}

function Setup({ today }: { today: ISODate }) {
  const startFocus = useStore((s) => s.startFocus);
  const doneToday = useStore((s) => s.focusMinutes[today]) ?? 0;
  const kept = useStore((s) => s.keptBlocks[today]) ?? [];
  const blocks = blocksOn(useStore((s) => s.blocks), today).filter(
    (b) => !kept.includes(b.id) && blockMinutes(b) <= MAX_FOCUS,
  );
  const [minutes, setMinutes] = useState(25);
  const [title, setTitle] = useState("");

  const start = (name: string, length: number, blockId?: string) =>
    startFocus({ title: name, minutes: length, endsAt: Date.now() + length * 60_000, blockId, date: today });

  return (
    <>
      <PageHeader title="Focus">
        Put the phone down for a while. {doneToday > 0 ? `${formatDuration(doneToday)} done today.` : "Each minute fills one square."}
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <form
          className="grid gap-6 rounded-xl border bg-card p-5 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            start(title.trim() || "No phone", minutes);
          }}
        >
          <FieldGroup label="How long">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {LENGTHS.map((length) => (
                <button
                  key={length}
                  type="button"
                  aria-pressed={length === minutes}
                  onClick={() => setMinutes(length)}
                  className={cn(
                    "h-14 rounded-lg border font-heading text-lg font-bold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    length === minutes ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-accent",
                  )}
                >
                  {formatDuration(length)}
                </button>
              ))}
            </div>
          </FieldGroup>
          <Field label="What for (optional)">
            {(props) => <Input {...props} value={title} maxLength={80} placeholder="Study, family dinner, rest" onChange={(e) => setTitle(e.target.value)} />}
          </Field>
          <Button type="submit" size="lg" className="h-12 text-base">
            <PlayIcon weight="fill" aria-hidden />
            Start {formatDuration(minutes)}
          </Button>
        </form>

        {blocks.length > 0 && (
          <section className="rounded-xl border bg-card p-5">
            <h2 className="mb-2 text-lg font-bold">From today&apos;s blocks</h2>
            <ul className="grid gap-1">
              {blocks.map((block) => (
                <li key={block.id} className="flex items-center gap-3 py-1.5" style={hue(block.color)}>
                  <Glyph name={block.icon} className="size-6 text-[color-mix(in_oklab,var(--hue)_70%,var(--foreground))]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{block.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatTime(block.start)}, {formatDuration(blockMinutes(block))}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => start(block.title, blockMinutes(block), block.id)}>
                    Start
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

function Running({ focus }: { focus: FocusSession }) {
  const endFocus = useStore((s) => s.endFocus);
  const now = useNow(1000).getTime();
  const seconds = Math.max(0, Math.ceil((focus.endsAt - now) / 1000));
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const done = focus.minutes - seconds / 60;

  // Long blocks would need hundreds of squares, so one square stands for more minutes.
  const perSquare = Math.max(1, Math.ceil(focus.minutes / 120));
  const squares = Math.ceil(focus.minutes / perSquare);

  useEffect(() => {
    const before = document.title;
    return () => {
      document.title = before;
    };
  }, []);
  useEffect(() => {
    document.title = `${clock} · ${focus.title}`;
  }, [clock, focus.title]);

  return (
    <div className="flex min-h-[75dvh] flex-col items-center justify-center text-center">
      <h1 className="text-xl font-bold text-muted-foreground">{focus.title}</h1>
      <p className="mt-2 font-heading text-7xl leading-none font-bold tracking-tight tabular-nums sm:text-8xl" role="timer">
        {clock}
      </p>
      <div className="mt-10 flex max-w-md flex-wrap justify-center gap-1.5" aria-hidden>
        {Array.from({ length: squares }, (_, i) => {
          const fill = Math.min(1, Math.max(0, done / perSquare - i));
          return (
            <span key={i} className="relative size-5 overflow-hidden rounded-[5px] bg-(--level-0)">
              <span className="absolute inset-x-0 bottom-0 bg-primary transition-[height] duration-1000 ease-linear" style={{ height: `${fill * 100}%` }} />
            </span>
          );
        })}
      </div>
      <p className="mt-8 max-w-sm text-muted-foreground">
        You can lock your phone or close this page. The time keeps running.
      </p>
      <Button variant="ghost" className="mt-4" onClick={() => endFocus(false)}>
        Stop without saving
      </Button>
    </div>
  );
}
