"use client";

import { WarningIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { downloadText } from "@/lib/download";
import { DAMAGED_KEY, useStore } from "@/lib/store";

export function DamagedDataNotice() {
  const loadFailed = useStore((s) => s.loadFailed);
  if (!loadFailed) return null;
  return (
    <div role="alert" className="relative z-50 flex flex-wrap items-center gap-3 bg-reward-soft px-4 py-3 text-sm text-reward-ink md:px-8">
      <WarningIcon weight="fill" className="size-5 shrink-0" aria-hidden />
      <p className="min-w-60 flex-1">
        Your saved habits could not be read, so the app started empty. The old data is still kept in this browser.
      </p>
      <Button
        size="sm"
        variant="outline"
        className="text-foreground"
        onClick={() => downloadText("habit-tracker-old-data.json", localStorage.getItem(DAMAGED_KEY) ?? "")}
      >
        Download old data
      </Button>
      <Button size="sm" variant="ghost" onClick={() => useStore.setState({ loadFailed: false })}>
        Close
      </Button>
    </div>
  );
}
