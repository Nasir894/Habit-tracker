"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { toast } from "sonner";
import { BADGES, badgeProgress } from "@/core/badges";
import { celebrate } from "@/lib/confetti";
import { useNow, useToday } from "@/lib/hooks";
import { useRewardViews } from "@/lib/rewards";
import { pickData, STORAGE_KEY, useStore } from "@/lib/store";

/** Background jobs that run on every page. Renders nothing. */
export function Watchers() {
  return (
    <>
      <StorageWatcher />
      <FocusWatcher />
      <BadgeWatcher />
      <RewardWatcher />
      <OfflineSupport />
    </>
  );
}

function StorageWatcher() {
  const saveFailed = useStore((s) => s.saveFailed);
  useEffect(() => {
    if (saveFailed) {
      toast.error("Your last change was not saved", {
        id: "save-failed",
        description: "This browser refused to store it. Free up some space, then try again.",
        duration: Infinity,
      });
    } else {
      toast.dismiss("save-failed");
    }
  }, [saveFailed]);

  // Keep two open tabs in step, so the older one cannot overwrite newer data.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) void useStore.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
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
    toast.success(`${focus.minutes} quiet minutes done`, { description: focus.title });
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
    for (const badge of earned) {
      toast.success(`New badge: ${badge.name}`, { id: `badge-${badge.id}`, description: badge.how });
    }
  }, [earned, addBadges, today]);
  return null;
}

function RewardWatcher() {
  const router = useRouter();
  const views = useRewardViews(useToday());
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ready = views.flatMap((v) => v.ready.map((r) => ({ id: `${v.reward.id}:${r.key}`, title: v.reward.title })));
    // The first run only records what was already unlocked before this visit.
    if (known.current) {
      const fresh = ready.filter((r) => !known.current!.has(r.id));
      if (fresh.length > 0) celebrate(true);
      for (const reward of fresh) {
        toast.success(`Reward unlocked: ${reward.title}`, {
          id: reward.id,
          duration: 10_000,
          action: { label: "Claim it", onClick: () => router.push("/rewards") },
        });
      }
    }
    known.current = new Set(ready.map((r) => r.id));
  }, [views, router]);
  return null;
}

function OfflineSupport() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // The app still works online without it.
      });
    }
    // Asks the browser not to clear the saved habits when space runs low.
    void navigator.storage?.persist?.();
  }, []);
  return null;
}
