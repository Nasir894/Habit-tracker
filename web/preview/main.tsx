import { pretendToday } from "./clock";
import { useState, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";
import { BlocksPage } from "@/app/blocks/blocks-page";
import { FocusPage } from "@/app/focus/focus-page";
import { GoalsPage } from "@/app/goals/goals-page";
import { GroupsPage } from "@/app/groups/groups-page";
import { HabitsPage } from "@/app/habits/habits-page";
import { HabitPage } from "@/app/habits/view/habit-page";
import { RewardsPage } from "@/app/rewards/rewards-page";
import { SettingsPage } from "@/app/settings/settings-page";
import { TodayPage } from "@/app/today-page";
import { YearPage } from "@/app/year/year-page";
import { AppShell } from "@/components/app-shell";
import { Providers } from "@/components/providers";
import { dayOf } from "@/core/dates";
import { emptyData } from "@/core/schema";
import { STORAGE_KEY, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { sampleData } from "./sample";
import { currentHref, openHref, usePathname } from "./shims/navigation";
import "./preview.css";

const PAGES: Record<string, ComponentType> = {
  "/": TodayPage,
  "/habits": HabitsPage,
  "/habits/view": HabitPage,
  "/blocks": BlocksPage,
  "/focus": FocusPage,
  "/goals": GoalsPage,
  "/rewards": RewardsPage,
  "/groups": GroupsPage,
  "/year": YearPage,
  "/settings": SettingsPage,
};

type Mode = "sample" | "mine";
const MODE_KEY = "habit-tracker-preview-mode";
const SAMPLE_DAY = { year: 2027, month: 3, date: 18 };

function savedMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === "mine" ? "mine" : "sample";
  } catch {
    return "sample";
  }
}

const browserStorage = useStore.persist.getOptions().storage;

/** The sample starts fresh every time and is never stored, so it cannot touch what the person saved themselves. */
function prepare(mode: Mode) {
  useStore.persist.setOptions({
    name: `${STORAGE_KEY}-sample`,
    storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  });
  if (mode === "sample") {
    pretendToday(SAMPLE_DAY);
    useStore.setState({ ...sampleData(dayOf(new Date(), 3)), loadFailed: false });
  } else {
    pretendToday(null);
    useStore.setState({ ...emptyData(), loadFailed: false });
    useStore.persist.setOptions({ name: STORAGE_KEY, storage: browserStorage });
  }
}

function Page() {
  const Current = PAGES[usePathname()] ?? TodayPage;
  return <Current />;
}

function Preview() {
  const [mode, setMode] = useState(savedMode);
  const change = (next: Mode) => {
    if (next === mode) return;
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch {
      // The choice then lasts until the page is closed.
    }
    toast.dismiss();
    prepare(next);
    openHref("/");
    setMode(next);
  };

  return (
    <Providers>
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 border-b border-dashed px-4 py-1.5 text-sm text-muted-foreground md:pl-64">
        <span id="preview-data">Preview showing</span>
        <div role="group" aria-labelledby="preview-data" className="flex rounded-md bg-secondary p-0.5">
          {(["sample", "mine"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => change(value)}
              className={cn(
                "h-8 rounded-[7px] px-3 font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                mode === value && "bg-card text-foreground shadow-xs",
              )}
            >
              {value === "sample" ? "Sample data" : "My own data"}
            </button>
          ))}
        </div>
      </div>
      <AppShell key={mode}>
        <Page />
      </AppShell>
    </Providers>
  );
}

interface Hot {
  ready?: (start: (data?: { href?: string }) => void) => void;
  snapshot?: (save: () => { href: string }) => void;
}

function start(data?: { href?: string }) {
  if (data?.href) openHref(data.href);
  prepare(savedMode());
  createRoot(document.getElementById("root")!).render(<Preview />);
}

// When a new version of the preview arrives, the viewer reloads it. This reopens the same page.
const hot = (window as { claude?: { hot?: Hot } }).claude?.hot;
hot?.snapshot?.(() => ({ href: currentHref() }));
if (hot?.ready) hot.ready(start);
else start();
