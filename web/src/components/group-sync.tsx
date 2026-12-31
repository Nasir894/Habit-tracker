"use client";

import { useEffect, useMemo, useRef } from "react";
import { sharedDays } from "@/core/groups";
import { GroupError, groupsApi } from "@/lib/groups-api";
import { useNow, useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";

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
export function GroupSync() {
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
