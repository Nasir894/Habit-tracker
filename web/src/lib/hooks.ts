"use client";

import { useEffect, useState } from "react";
import { dayOf } from "@/core/dates";
import type { ISODate } from "@/core/types";
import { useStore } from "./store";

/** The current time, refreshed on a timer and when the page comes back into view. */
export function useNow(everyMs = 15_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, everyMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [everyMs]);
  return now;
}

export function useToday(): ISODate {
  const dayEndsAt = useStore((s) => s.settings.dayEndsAt);
  return dayOf(useNow(), dayEndsAt);
}
