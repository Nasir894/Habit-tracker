"use client";

import { ArrowLeftIcon, CopyIcon, TrophyIcon, UserPlusIcon, XIcon } from "@phosphor-icons/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { formatDuration, periodOf } from "@/core/dates";
import { leaderboard, type BoardRow, type GroupMember, type GroupView, type Metric } from "@/core/groups";
import type { Membership } from "@/core/types";
import { Confirm } from "@/components/confirm";
import { JoinGroupForm, StartGroupForm } from "@/components/group-forms";
import { useSharedDays } from "@/components/group-sync";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { GroupError, groupsApi, inviteLink } from "@/lib/groups-api";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const PRIVACY =
  "Your group sees your name, the hours you block and keep, your focus time and your habit score. It never sees what your habits and blocks are called.";

export function GroupsPage() {
  const router = useRouter();
  const invite = useSearchParams().get("join") ?? "";
  const groups = useStore((s) => s.groups);
  const [chosen, setChosen] = useState<string>();
  const [adding, setAdding] = useState(false);
  const current = groups.find((g) => g.token === chosen) ?? groups[0];

  if (!current || adding || invite) {
    const done = (group: Membership) => {
      setChosen(group.token);
      setAdding(false);
      if (invite) router.replace("/groups");
    };
    return (
      <>
        {current && (
          <Button
            variant="ghost"
            size="sm"
            className="mb-3 -ml-3 text-muted-foreground"
            onClick={() => {
              setAdding(false);
              if (invite) router.replace("/groups");
            }}
          >
            <ArrowLeftIcon weight="bold" aria-hidden />
            Back to {current.group}
          </Button>
        )}
        <PageHeader title={current ? "Another group" : "Groups"}>
          Block your time together and see who keeps to it. {PRIVACY}
        </PageHeader>
        <div className={cn("grid max-w-4xl items-start gap-6", invite ? "max-w-md" : "md:grid-cols-2")}>
          {!invite && <StartGroupForm onDone={done} />}
          <JoinGroupForm key={invite} invite={invite} onDone={done} />
        </div>
      </>
    );
  }

  return <Group key={current.token} membership={current} onChoose={setChosen} onAdd={() => setAdding(true)} />;
}

/** The group as the server has it, asked for again every half minute while the page is open. */
function useGroup(token: string) {
  const [view, setView] = useState<GroupView | null>(null);
  const [error, setError] = useState<GroupError | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let live = true;
    const load = () => {
      if (document.visibilityState === "hidden") return;
      groupsApi.read(token).then(
        (next) => {
          if (!live) return;
          setView(next);
          setError(null);
        },
        (problem) => live && setError(problem),
      );
    };
    load();
    const timer = setInterval(load, 30_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [token, round]);

  return { view, error, reload: () => setRound((n) => n + 1) };
}

function Group({ membership, onChoose, onAdd }: { membership: Membership; onChoose: (token: string) => void; onAdd: () => void }) {
  const today = useToday();
  const groups = useStore((s) => s.groups);
  const removeGroup = useStore((s) => s.removeGroup);
  const mine = useSharedDays();
  const { view, error, reload } = useGroup(membership.token);
  const [inviting, setInviting] = useState(false);

  // Your own numbers come from this browser, so a block you just ticked shows at once.
  const members = useMemo(
    () => view?.members.map((m) => (m.id === view.me && mine ? { ...m, days: mine } : m)) ?? [],
    [view, mine],
  );

  if (error?.kind === "gone") {
    return (
      <>
        <PageHeader title={membership.group}>You are no longer in this group. Someone removed you, or it was closed.</PageHeader>
        <Button onClick={() => removeGroup(membership.token)}>Take it off my list</Button>
      </>
    );
  }

  const leave = async () => {
    try {
      await groupsApi.leave(membership.token);
    } catch (problem) {
      if (!(problem instanceof GroupError && problem.kind === "gone")) {
        toast.error("You are still in the group", { description: (problem as Error).message });
        return;
      }
    }
    removeGroup(membership.token);
    toast.success(`You left ${membership.group}`);
  };

  const remove = async (member: GroupMember) => {
    try {
      await groupsApi.remove(membership.token, member.id);
      toast.success(`${member.name} was removed`, { description: "The old invite no longer works." });
    } catch (problem) {
      toast.error(`${member.name} was not removed`, { description: (problem as Error).message });
    }
    reload();
  };

  const blocking = members.filter((m) => m.days.some((d) => d.date === today && d.planned > 0)).length;

  return (
    <>
      <PageHeader
        title={membership.group}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {groups.length > 1 && (
              <Select value={membership.token} onValueChange={onChoose}>
                <SelectTrigger aria-label="Group to show" className="w-48 bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((g) => (
                    <SelectItem key={g.token} value={g.token}>
                      {g.group}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button onClick={() => setInviting(true)} disabled={!view}>
              <UserPlusIcon weight="bold" aria-hidden />
              Invite
            </Button>
          </div>
        }
      >
        {!view
          ? "Getting everyone's numbers."
          : members.length === 1
            ? "It is just you so far. Send the invite to your friends."
            : `${blocking} of ${members.length} people blocked time today.`}
      </PageHeader>

      {error && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 sm:px-5">
          <p>
            {error.message}
            {view && " These are the last numbers we got."}
          </p>
          <Button size="sm" variant="outline" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {view ? (
        <Board members={members} me={view.me} onRemove={remove} />
      ) : (
        !error && <Skeleton className="h-80 w-full rounded-xl" />
      )}

      <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
        {PRIVACY} Blocks with the bed icon are left out, so nobody wins by sleeping.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="outline" onClick={onAdd}>
          Start or join another group
        </Button>
        <Confirm
          title={`Leave ${membership.group}?`}
          description="Your name and numbers are deleted from the group. Your own habits stay on this device. To come back you need the invite again."
          action="Leave group"
          onConfirm={() => void leave()}
        >
          <Button variant="ghost" className="text-destructive hover:text-destructive">
            Leave group
          </Button>
        </Confirm>
      </div>

      {view && <InviteDialog open={inviting} onOpenChange={setInviting} group={membership.group} code={view.code} />}
    </>
  );
}

const METRICS: { value: Metric; label: string }[] = [
  { value: "time", label: "Time blocked" },
  { value: "focus", label: "Focus" },
  { value: "habits", label: "Habits" },
];

const NOTHING: Record<Metric, string> = {
  time: "Nothing kept yet",
  focus: "No focus time yet",
  habits: "Nothing logged yet",
};

function Board({ members, me, onRemove }: { members: GroupMember[]; me: string; onRemove: (member: GroupMember) => void }) {
  const today = useToday();
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const [metric, setMetric] = useState<Metric>("time");
  const [period, setPeriod] = useState<"week" | "month">("week");
  const rows = leaderboard(members, metric, periodOf(today, period, weekStartsOn).start, today);
  const most = metric === "habits" ? 100 : Math.max(1, ...rows.map((r) => (metric === "time" ? r.planned : (r.value ?? 0))));
  const canRemove = members.find((m) => m.id === me)?.owner ?? false;

  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-5">
        <ToggleGroup type="single" variant="outline" aria-label="Compare" value={metric} onValueChange={(v) => v && setMetric(v as Metric)} className="grid w-full grid-cols-3 sm:w-auto">
          {METRICS.map((m) => (
            <ToggleGroupItem key={m.value} value={m.value}>
              {m.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup type="single" variant="outline" aria-label="Period" value={period} onValueChange={(v) => v && setPeriod(v as typeof period)} className="grid w-full grid-cols-2 sm:w-auto">
          <ToggleGroupItem value="week">This week</ToggleGroupItem>
          <ToggleGroupItem value="month">This month</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <ol className="divide-y">
        {rows.map((row) => (
          <Row
            key={row.member.id}
            row={row}
            metric={metric}
            most={most}
            you={row.member.id === me}
            blockedToday={row.member.days.find((d) => d.date === today)?.planned ?? 0}
            canRemove={canRemove}
            onRemove={() => onRemove(row.member)}
          />
        ))}
      </ol>
      {metric === "time" && (
        <div className="flex items-center gap-4 border-t px-4 py-3 text-sm text-muted-foreground sm:px-5">
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-[3px] bg-primary" aria-hidden /> Kept
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-[3px] bg-(--level-1)" aria-hidden /> Blocked
          </span>
        </div>
      )}
    </section>
  );
}

function Row({
  row,
  metric,
  most,
  you,
  blockedToday,
  canRemove,
  onRemove,
}: {
  row: BoardRow;
  metric: Metric;
  most: number;
  you: boolean;
  blockedToday: number;
  canRemove: boolean;
  onRemove: () => void;
}) {
  const { member, value, planned, rank } = row;
  const share = (amount: number) => `${(amount / most) * 100}%`;
  return (
    <li className={cn("grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-4 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto] sm:px-5", you && "bg-secondary/50")}>
      <span className="flex justify-center font-heading text-2xl leading-none font-bold tabular-nums">
        {rank === 1 ? <TrophyIcon weight="fill" className="size-7 text-reward" role="img" aria-label="1st" /> : (rank ?? <span className="text-muted-foreground" aria-label="No place yet">–</span>)}
      </span>
      <div className="min-w-0">
        <p className="truncate font-semibold">
          {member.name}
          {you && <span className="font-normal text-muted-foreground"> (you)</span>}
        </p>
        <p className="text-sm text-muted-foreground">
          {blockedToday > 0 ? `${formatDuration(blockedToday)} blocked today` : "No time blocked today"}
        </p>
      </div>
      <div className="flex items-center gap-2 text-right">
        <div>
          {value ? (
            <p className="text-lg leading-tight font-semibold">{metric === "habits" ? `${value}%` : formatDuration(value)}</p>
          ) : (
            <p className="text-sm text-muted-foreground">{NOTHING[metric]}</p>
          )}
          {metric === "time" && planned > 0 && <p className="text-sm text-muted-foreground">of {formatDuration(planned)}</p>}
        </div>
        {canRemove && you && <span className="-mr-2 size-8" aria-hidden />}
        {canRemove && !you && (
          <Confirm
            title={`Remove ${member.name}?`}
            description="Their numbers are deleted from the group. The invite code changes too, so they need a new invite to come back."
            action="Remove"
            onConfirm={onRemove}
          >
            <Button size="icon" variant="ghost" className="-mr-2 size-8 text-muted-foreground" aria-label={`Remove ${member.name}`}>
              <XIcon aria-hidden />
            </Button>
          </Confirm>
        )}
      </div>
      <div className="relative col-span-2 col-start-2 mt-2.5 h-2.5" aria-hidden>
        {metric === "time" && <span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-(--level-1)" style={{ width: share(planned) }} />}
        <span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-primary transition-[width] duration-500" style={{ width: share(value ?? 0) }} />
      </div>
    </li>
  );
}

function InviteDialog({ open, onOpenChange, group, code }: { open: boolean; onOpenChange: (open: boolean) => void; group: string; code: string }) {
  const link = inviteLink(code);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Invite link copied");
    } catch {
      toast.error("The link was not copied", { description: "Select it and copy it yourself." });
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite to {group}</DialogTitle>
          <DialogDescription>Send this link to people you trust. Anyone who has it can join.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Input readOnly value={link} aria-label="Invite link" onFocus={(e) => e.target.select()} />
          <Button onClick={() => void copy()}>
            <CopyIcon weight="bold" aria-hidden />
            Copy link
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Or read out the code: <span className="font-semibold tracking-wide text-foreground">{`${code.slice(0, 5)}-${code.slice(5)}`}</span>
        </p>
      </DialogContent>
    </Dialog>
  );
}
