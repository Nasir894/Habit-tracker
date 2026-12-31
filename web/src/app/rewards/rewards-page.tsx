"use client";

import { CheckIcon, PencilSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import { pickData } from "@/core/actions";
import { BADGES, badgeProgress } from "@/core/badges";
import { formatDate, formatDuration } from "@/core/dates";
import { activeHabits } from "@/core/habits";
import type { RewardRound } from "@/core/rewards";
import { type RewardView, roundName } from "@/core/rewards";
import type { ISODate, Reward } from "@/core/types";
import { Glyph } from "@/components/glyph";
import { Empty, PageHeader } from "@/components/page-header";
import { RewardDialog } from "@/components/reward-form";
import { RewardMeter } from "@/components/reward-meter";
import { Button } from "@/components/ui/button";
import { celebrate } from "@/lib/confetti";
import { useToday } from "@/lib/hooks";
import { useRewardViews } from "@/lib/rewards";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function RewardsPage() {
  const today = useToday();
  const views = useRewardViews(today);
  const hasHabits = activeHabits(useStore((s) => s.habits)).length > 0;
  const [editing, setEditing] = useState<Reward | "new" | null>(null);

  const ready = views.flatMap((view) => view.ready.map((round) => ({ view, round })));
  const claimed = views
    .flatMap((view) => view.rounds.filter((r) => r.state === "claimed").map((round) => ({ view, round, on: view.reward.claims[round.key] })))
    .sort((a, b) => b.on.localeCompare(a.on));
  const running = views.filter((v) => v.current && v.current.state !== "claimed");
  // Earned again next time round, so it still belongs with the active ones.
  const waiting = views.filter((v) => v.current?.state === "claimed" && v.reward.repeats);

  const add = (
    <Button onClick={() => setEditing("new")} disabled={!hasHabits}>
      <PlusIcon weight="bold" aria-hidden />
      New reward
    </Button>
  );

  return (
    <>
      <PageHeader title="Rewards" action={views.length > 0 && add}>
        Things you promised yourself for keeping your habits.
      </PageHeader>

      {ready.length > 0 && (
        <section className="mb-8 grid gap-4 sm:grid-cols-2" aria-label="Ready to claim">
          {ready.map(({ view, round }) => (
            <ReadyCard key={`${view.reward.id}-${round.key}`} view={view} round={round} today={today} />
          ))}
        </section>
      )}

      {views.length === 0 ? (
        <Empty title="No rewards yet" action={add}>
          {hasHabits
            ? "Pick a habit, set a target such as 70% of the month, and decide what you get for it."
            : "Add a habit first, then promise yourself a reward for keeping it."}
        </Empty>
      ) : (
        <section>
          <h2 className="mb-3 text-lg font-bold">In progress</h2>
          {running.length + waiting.length === 0 ? (
            <p className="text-muted-foreground">Everything is unlocked. Add another reward to keep going.</p>
          ) : (
            <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[...running, ...waiting].map((view) => (
                <RunningCard key={view.reward.id} view={view} onEdit={() => setEditing(view.reward)} />
              ))}
            </div>
          )}
        </section>
      )}

      {claimed.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-bold">Claimed</h2>
          <ul className="divide-y rounded-xl border bg-card">
            {claimed.map(({ view, round, on }) => (
              <li key={`${view.reward.id}-${round.key}`} className="flex items-center gap-3.5 px-4 py-3">
                <Glyph name={view.reward.icon} className="size-6 text-reward" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{view.reward.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {view.habit.name}, {roundName(view, round)}
                  </p>
                </div>
                <time dateTime={on} className="text-sm whitespace-nowrap text-muted-foreground">
                  {formatDate(on, { day: "numeric", month: "short" })}
                </time>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Badges today={today} />

      <RewardDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        reward={editing && editing !== "new" ? editing : undefined}
        today={today}
      />
    </>
  );
}

function ReadyCard({ view, round, today }: { view: RewardView; round: RewardRound; today: ISODate }) {
  const setClaim = useStore((s) => s.setClaim);
  const { reward, habit } = view;
  const claim = () => {
    setClaim(reward.id, round.key, today);
    celebrate(true);
    toast.success(`Enjoy it: ${reward.title}`, {
      action: { label: "Undo", onClick: () => setClaim(reward.id, round.key, null) },
    });
  };
  return (
    <article className="flex items-center gap-4 rounded-xl bg-reward-soft p-5 text-reward-ink">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-reward text-[#2b1d00]">
        <Glyph name={reward.icon} weight="fill" className="size-8" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-xl leading-tight font-bold break-words">{reward.title}</h3>
        <p className="mt-1 text-sm">
          {habit.name}, {roundName(view, round)}
        </p>
      </div>
      <Button onClick={claim} className="bg-reward text-[#2b1d00] hover:bg-reward/85">
        Claim
      </Button>
    </article>
  );
}

function RunningCard({ view, onEdit }: { view: RewardView; onEdit: () => void }) {
  const { reward, habit, current } = view;
  const { rule } = reward;
  const claimed = current!.state === "claimed";
  return (
    <article className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-reward-soft text-reward-ink">
          <Glyph name={reward.icon} className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug font-bold break-words">{reward.title}</h3>
          <p className="text-sm text-muted-foreground">
            {habit.name}, {rule.type === "rate" ? `${rule.percent}% of the ${rule.period}` : `${rule.length} in a row`}
          </p>
        </div>
        <Button size="icon-sm" variant="ghost" aria-label={`Edit ${reward.title}`} onClick={onEdit}>
          <PencilSimpleIcon aria-hidden />
        </Button>
      </div>
      {claimed ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <CheckIcon weight="bold" className="size-4 text-primary" aria-hidden />
          Earned for {roundName(view, current!)}. It starts again after that.
        </p>
      ) : (
        <RewardMeter view={view} round={current!} />
      )}
    </article>
  );
}

function Badges({ today }: { today: ISODate }) {
  const state = useStore();
  const progress = badgeProgress(pickData(state), today);
  const earned = BADGES.filter((b) => state.badges[b.id]).length;
  return (
    <section className="mt-10">
      <h2 className="text-lg font-bold">Badges</h2>
      <p className="mb-4 text-muted-foreground">
        {earned} of {BADGES.length} earned
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {BADGES.map((badge) => {
          const on = state.badges[badge.id];
          const at = progress[badge.id];
          const count = badge.id === "focus-10h" ? `${formatDuration(at)} of 10h` : `${at} of ${badge.goal}`;
          return (
            <li key={badge.id} className={cn("flex flex-col rounded-xl border p-4", on ? "bg-card" : "border-dashed border-input")}>
              <span
                className={cn(
                  "mb-3 flex size-11 items-center justify-center rounded-lg",
                  on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                <Glyph name={badge.icon} weight={on ? "fill" : "duotone"} className="size-6" />
              </span>
              <p className="font-semibold">{badge.name}</p>
              <p className="text-sm text-muted-foreground">{badge.how}</p>
              <p className="mt-auto pt-3 text-sm">
                {on ? (
                  <span className="font-medium text-primary">Earned {formatDate(on, { day: "numeric", month: "short", year: "numeric" })}</span>
                ) : (
                  <span className="text-muted-foreground">{badge.goal > 1 ? count : "Not yet"}</span>
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
