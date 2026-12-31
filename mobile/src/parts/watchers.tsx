import { router } from "expo-router";
import { useEffect, useMemo, useRef } from "react";
import { AppState } from "react-native";
import { pickData } from "@core/actions";
import { BADGES, badgeProgress } from "@core/badges";
import { sharedDays } from "@core/groups";
import { nativeConfig, withoutFinished } from "@/core/phone";
import { Guard } from "@/lib/guard";
import { GroupError, groupsApi } from "@/lib/groups";
import { useNow, useRewardViews, useToday } from "@/lib/hooks";
import { refreshApps, refreshStatus, refreshUsage } from "@/lib/phone-live";
import { usePhone } from "@/lib/phone-store";
import { useStore } from "@/lib/store";
import { celebrate, toast } from "@/ui/overlay";

/** Background jobs that run on every page. Renders nothing. */
export function Watchers() {
  return (
    <>
      <StorageWatcher />
      <FocusWatcher />
      <BadgeWatcher />
      <RewardWatcher />
      <GroupSync />
      <BlockerWatcher />
      <UsageWatcher />
    </>
  );
}

function StorageWatcher() {
  const saveFailed = useStore((s) => s.saveFailed);
  useEffect(() => {
    if (saveFailed) {
      toast.show({
        id: "save-failed", tone: "bad", stay: null, text: "Your last change was not saved",
        detail: "Your phone refused to store it. Free up some space, then try again.",
      });
    } else {
      toast.hide("save-failed");
    }
  }, [saveFailed]);
  return null;
}

function FocusWatcher() {
  const focus = useStore((s) => s.focus);
  const endFocus = useStore((s) => s.endFocus);
  const now = useNow(1000).getTime();
  const over = focus !== null && now >= focus.endsAt;
  useEffect(() => {
    if (!over || !focus) return;
    endFocus(true);
    celebrate();
    toast.show({ text: `${focus.minutes} quiet minutes done`, detail: focus.title });
  }, [over, focus, endFocus]);
  return null;
}

function BadgeWatcher() {
  const today = useToday();
  const state = useStore();
  const addBadges = state.addBadges;
  const earned = useMemo(() => {
    const progress = badgeProgress(pickData(state), today);
    return BADGES.filter((b) => progress[b.id] >= b.goal && !state.badges[b.id]);
  }, [state, today]);

  useEffect(() => {
    if (earned.length === 0) return;
    addBadges(earned.map((b) => b.id), today);
    for (const badge of earned) toast.show({ id: `badge-${badge.id}`, text: `New badge: ${badge.name}`, detail: badge.how });
  }, [earned, addBadges, today]);
  return null;
}

function RewardWatcher() {
  const views = useRewardViews(useToday());
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ready = views.flatMap((v) => v.ready.map((r) => ({ id: `${v.reward.id}:${r.key}`, title: v.reward.title })));
    // The first run only records what was already unlocked before.
    if (known.current) {
      const fresh = ready.filter((r) => !known.current!.has(r.id));
      if (fresh.length > 0) celebrate(true);
      for (const reward of fresh) {
        toast.show({ id: reward.id, stay: 10_000, text: `Reward unlocked: ${reward.title}`, action: { label: "Claim it", onPress: () => router.navigate("/rewards") } });
      }
    }
    known.current = new Set(ready.map((r) => r.id));
  }, [views]);
  return null;
}

/** This person's own daily totals, or null when they are in no group. */
export function useSharedDays() {
  const today = useToday();
  const inGroup = useStore((s) => s.groups.length > 0);
  const habits = useStore((s) => s.habits);
  const entries = useStore((s) => s.entries);
  const blocks = useStore((s) => s.blocks);
  const keptBlocks = useStore((s) => s.keptBlocks);
  const focusMinutes = useStore((s) => s.focusMinutes);
  return useMemo(
    () => (inGroup ? sharedDays({ habits, entries, blocks, keptBlocks, focusMinutes }, today) : null),
    [inGroup, habits, entries, blocks, keptBlocks, focusMinutes, today],
  );
}

/** Sends the totals to each group shortly after they change, and tries again every minute if that failed. */
function GroupSync() {
  const groups = useStore((s) => s.groups);
  const days = useSharedDays();
  const minute = Math.floor(useNow(60_000).getTime() / 60_000);
  const sent = useRef(new Map<string, string>());

  useEffect(() => {
    if (!days) return;
    const totals = JSON.stringify(days);
    const due = groups.filter((g) => sent.current.get(g.token) !== totals);
    if (due.length === 0) return;
    const timer = setTimeout(() => {
      for (const { token } of due) {
        groupsApi.save(token, days).then(
          () => sent.current.set(token, totals),
          (error) => {
            // The Groups page says so. Asking again would not help.
            if (error instanceof GroupError && error.kind === "gone") sent.current.set(token, totals);
          },
        );
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [days, groups, minute]);
  return null;
}

/** Hands the rules to the part of the app that blocks, whenever something they depend on changes. */
function BlockerWatcher() {
  const rules = usePhone((s) => s.rules);
  const allowed = usePhone((s) => s.allowed);
  const focusBlocks = usePhone((s) => s.focusBlocks);
  const blocks = useStore((s) => s.blocks);
  const focus = useStore((s) => s.focus);
  const settings = useStore((s) => s.settings);
  const config = useMemo(
    () => JSON.stringify(nativeConfig({ rules, allowed, focusBlocks }, { blocks, focus, settings })),
    [rules, allowed, focusBlocks, blocks, focus, settings],
  );
  useEffect(() => {
    Guard.configure(config);
    void refreshStatus();
  }, [config]);

  const minute = Math.floor(useNow().getTime() / 60_000);
  useEffect(() => {
    const { rules: now, setRules } = usePhone.getState();
    if (withoutFinished(now, Date.now()) !== now) setRules((r) => withoutFinished(r, Date.now()));
  }, [minute]);
  return null;
}

/** Reads the screen time again whenever the app comes into view, and every minute while it is open. */
function UsageWatcher() {
  const today = useToday();
  useEffect(() => {
    const read = () => {
      void refreshStatus();
      void refreshUsage(today);
    };
    read();
    void refreshApps();
    const timer = setInterval(read, 60_000);
    const watch = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      read();
      void refreshApps();
    });
    return () => {
      clearInterval(timer);
      watch.remove();
    };
  }, [today]);
  return null;
}
