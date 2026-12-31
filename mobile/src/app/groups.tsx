import { useEffect, useMemo, useState } from "react";
import { AppState, Share, View } from "react-native";
import { formatDuration, periodOf } from "@core/dates";
import { leaderboard, type BoardRow, type GroupMember, type GroupView, type Metric } from "@core/groups";
import type { Membership } from "@core/types";
import { GroupError, groupsApi, inviteLink } from "@/lib/groups";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { JoinGroupForm, StartGroupForm } from "@/parts/group-forms";
import { useSharedDays } from "@/parts/watchers";
import { Segments, Select } from "@/ui/form";
import { ShareNetworkIcon, TrophyIcon, UserPlusIcon, XIcon } from "@/ui/icons";
import { Button, Card, Rows, Screen, Text } from "@/ui/kit";
import { Confirm, Sheet, SheetHeader, toast } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";

const PRIVACY =
  "Your group sees your name, the hours you block and keep, your focus time and your habit score. It never sees what your habits and blocks are called, or your screen time.";

export default function GroupsPage() {
  const groups = useStore((s) => s.groups);
  const [chosen, setChosen] = useState<string>();
  const [adding, setAdding] = useState(false);
  const current = groups.find((g) => g.token === chosen) ?? groups[0];

  if (!current || adding) {
    const done = (group: Membership) => {
      setChosen(group.token);
      setAdding(false);
    };
    return (
      <Screen key="forms" back="More" title={current ? "Another group" : "Groups"} subtitle={`Block your time together and see who keeps to it. ${PRIVACY}`}>
        <View style={{ gap: 16 }}>
          <StartGroupForm onDone={done} />
          <JoinGroupForm onDone={done} />
          {current && <Button variant="ghost" onPress={() => setAdding(false)}>{`Back to ${current.group}`}</Button>}
        </View>
      </Screen>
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
      if (AppState.currentState === "background") return;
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
    const watch = AppState.addEventListener("change", (state) => state === "active" && load());
    return () => {
      live = false;
      clearInterval(timer);
      watch.remove();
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
  const [leaving, setLeaving] = useState(false);

  // Your own numbers come from this phone, so a block you just ticked shows at once.
  const members = useMemo(() => view?.members.map((m) => (m.id === view.me && mine ? { ...m, days: mine } : m)) ?? [], [view, mine]);

  if (error?.kind === "gone") {
    return (
      <Screen back="More" title={membership.group} subtitle="You are no longer in this group. Someone removed you, or it was closed.">
        <Button onPress={() => removeGroup(membership.token)}>Take it off my list</Button>
      </Screen>
    );
  }

  const leave = async () => {
    try {
      await groupsApi.leave(membership.token);
    } catch (problem) {
      if (!(problem instanceof GroupError && problem.kind === "gone")) {
        toast.show({ tone: "bad", text: "You are still in the group", detail: (problem as Error).message });
        return;
      }
    }
    removeGroup(membership.token);
    toast.show({ text: `You left ${membership.group}` });
  };
  const remove = async (member: GroupMember) => {
    try {
      await groupsApi.remove(membership.token, member.id);
      toast.show({ text: `${member.name} was removed`, detail: "The old invite no longer works." });
    } catch (problem) {
      toast.show({ tone: "bad", text: `${member.name} was not removed`, detail: (problem as Error).message });
    }
    reload();
  };

  const blocking = members.filter((m) => m.days.some((d) => d.date === today && d.planned > 0)).length;
  return (
    <Screen
      back="More"
      title={membership.group}
      action={<Button icon={UserPlusIcon} disabled={!view} onPress={() => setInviting(true)}>Invite</Button>}
      subtitle={
        view
          ? members.length === 1 ? "It is just you so far. Send the invite to your friends." : `${blocking} of ${members.length} people blocked time today.`
          : error ? undefined : "Getting everyone's numbers. The first time in a while can take a minute."
      }
    >
      <View style={{ gap: 16 }}>
        {groups.length > 1 && <Select label="Group to show" value={membership.token} onChange={onChoose} options={groups.map((g) => ({ value: g.token, label: g.group }))} />}
        {error && (
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
            <Text style={{ flex: 1 }} accessibilityRole="alert">{error.message}{view && " These are the last numbers we got."}</Text>
            <Button size="sm" variant="outline" onPress={reload}>Try again</Button>
          </Card>
        )}
        {view && <Board members={members} me={view.me} onRemove={remove} />}
        <Text size="sm" muted>{PRIVACY} Blocks with the bed icon are left out, so nobody wins by sleeping.</Text>
        <Button variant="outline" onPress={onAdd}>Start or join another group</Button>
        <Button variant="danger" onPress={() => setLeaving(true)}>Leave group</Button>
      </View>
      <Confirm
        open={leaving}
        onClose={() => setLeaving(false)}
        title={`Leave ${membership.group}?`}
        description="Your name and numbers are deleted from the group. Your own habits stay on this phone. To come back you need the invite again."
        action="Leave group"
        onConfirm={() => void leave()}
      />
      {view && <InviteSheet open={inviting} onClose={() => setInviting(false)} group={membership.group} code={view.code} />}
    </Screen>
  );
}

const METRICS: { value: Metric; label: string }[] = [{ value: "time", label: "Time blocked" }, { value: "focus", label: "Focus" }, { value: "habits", label: "Habits" }];
const NOTHING: Record<Metric, string> = { time: "Nothing kept yet", focus: "No focus time yet", habits: "Nothing logged yet" };

function Board({ members, me, onRemove }: { members: GroupMember[]; me: string; onRemove: (member: GroupMember) => void }) {
  const { c } = useTheme();
  const today = useToday();
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const [metric, setMetric] = useState<Metric>("time");
  const [period, setPeriod] = useState<"week" | "month">("week");
  const [removing, setRemoving] = useState<GroupMember | null>(null);
  const rows = leaderboard(members, metric, periodOf(today, period, weekStartsOn).start, today);
  const most = metric === "habits" ? 100 : Math.max(1, ...rows.map((r) => (metric === "time" ? r.planned : (r.value ?? 0))));
  const canRemove = members.find((m) => m.id === me)?.owner ?? false;

  return (
    <Card>
      <View style={{ padding: 14, gap: 10, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Segments label="Compare" value={metric} onChange={setMetric} options={METRICS} />
        <Segments label="Period" value={period} onChange={setPeriod} options={[{ value: "week", label: "This week" }, { value: "month", label: "This month" }]} />
      </View>
      <Rows>
        {rows.map((row) => (
          <MemberRow
            key={row.member.id}
            row={row}
            metric={metric}
            most={most}
            you={row.member.id === me}
            blockedToday={row.member.days.find((d) => d.date === today)?.planned ?? 0}
            canRemove={canRemove}
            onRemove={canRemove && row.member.id !== me ? () => setRemoving(row.member) : undefined}
          />
        ))}
      </Rows>
      {metric === "time" && (
        <View style={{ flexDirection: "row", gap: 16, borderTopWidth: 1, borderTopColor: c.border, paddingHorizontal: 16, paddingVertical: 11 }}>
          {([[c.primary, "Kept"], [c.levels[1], "Blocked"]] as const).map(([color, label]) => (
            <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />
              <Text size="sm" muted>{label}</Text>
            </View>
          ))}
        </View>
      )}
      <Confirm
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.name}?`}
        description="Their numbers are deleted from the group. The invite code changes too, so they need a new invite to come back."
        action="Remove"
        onConfirm={() => removing && onRemove(removing)}
      />
    </Card>
  );
}

function MemberRow({ row, metric, most, you, blockedToday, canRemove, onRemove }: { row: BoardRow; metric: Metric; most: number; you: boolean; blockedToday: number; canRemove: boolean; onRemove?: () => void }) {
  const { c, dark } = useTheme();
  const { member, value, planned, rank } = row;
  const bar = (amount: number, color: string) => (
    <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: `${(amount / most) * 100}%`, backgroundColor: color, borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />
  );
  return (
    <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 14, paddingVertical: 14, backgroundColor: you ? (dark ? "#1b2723" : "#f2f6f4") : "transparent" }}>
      <View accessible accessibilityLabel={rank === null ? "No place yet" : `Place ${rank}`} style={{ width: 30, alignItems: "center", paddingTop: 6 }}>
        {rank === 1 ? <TrophyIcon size={28} weight="fill" color={c.reward} /> : <Text size="2xl" weight="heading" muted={rank === null}>{rank ?? "–"}</Text>}
      </View>
      <View style={{ flex: 1, gap: 9 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text weight="semibold" numberOfLines={1}>
              {member.name}
              {you && <Text muted> (you)</Text>}
            </Text>
            <Text size="sm" muted>{blockedToday > 0 ? `${formatDuration(blockedToday)} blocked today` : "No time blocked today"}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            {value ? <Text size="lg" weight="semibold">{metric === "habits" ? `${value}%` : formatDuration(value)}</Text> : <Text size="sm" muted>{NOTHING[metric]}</Text>}
            {metric === "time" && planned > 0 && <Text size="sm" muted>of {formatDuration(planned)}</Text>}
          </View>
          {onRemove && <Button icon={XIcon} size="sm" variant="ghost" accessibilityLabel={`Remove ${member.name}`} onPress={onRemove} style={{ marginHorizontal: -8 }} />}
          {canRemove && !onRemove && <View style={{ width: 22 }} />}
        </View>
        <View style={{ height: 10 }} importantForAccessibility="no-hide-descendants">
          {metric === "time" && bar(planned, c.levels[1])}
          {bar(value ?? 0, c.primary)}
        </View>
      </View>
    </View>
  );
}

function InviteSheet({ open, onClose, group, code }: { open: boolean; onClose: () => void; group: string; code: string }) {
  const link = inviteLink(code);
  return (
    <Sheet open={open} onClose={onClose} label="Invite">
      <SheetHeader title={`Invite to ${group}`} onClose={onClose}>Send this link to people you trust. Anyone who has it can join, in the web app or here.</SheetHeader>
      <Text selectable weight="medium">{link}</Text>
      <Button size="lg" icon={ShareNetworkIcon} onPress={() => void Share.share({ message: link }).catch(() => toast.show({ tone: "bad", text: "The link was not sent" }))}>Send the link</Button>
      <Text size="sm" muted>
        Or read out the code: <Text size="sm" weight="semibold">{`${code.slice(0, 5)}-${code.slice(5)}`}</Text>
      </Text>
    </Sheet>
  );
}
