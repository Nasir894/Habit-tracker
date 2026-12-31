"use client";

import {
  CalendarBlankIcon, DotsThreeIcon, FlagIcon, GearIcon, GiftIcon, GridNineIcon, ListChecksIcon,
  SunHorizonIcon, TimerIcon, UsersThreeIcon, type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { daysBetween } from "@/core/dates";
import { trackerYear } from "@/core/text";
import type { ISODate } from "@/core/types";
import { DamagedDataNotice } from "@/components/damaged-data-notice";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Watchers } from "@/components/watchers";
import { Welcome } from "@/components/welcome";
import { useToday } from "@/lib/hooks";
import { useRewardViews } from "@/lib/rewards";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: Icon;
}

const TODAY: NavItem = { href: "/", label: "Today", icon: SunHorizonIcon };
const HABITS: NavItem = { href: "/habits", label: "Habits", icon: ListChecksIcon };
const BLOCKS: NavItem = { href: "/blocks", label: "Time blocks", icon: CalendarBlankIcon };
const FOCUS: NavItem = { href: "/focus", label: "Focus", icon: TimerIcon };
const GOALS: NavItem = { href: "/goals", label: "Goals", icon: FlagIcon };
const REWARDS: NavItem = { href: "/rewards", label: "Rewards", icon: GiftIcon };
const GROUPS: NavItem = { href: "/groups", label: "Groups", icon: UsersThreeIcon };
const YEAR: NavItem = { href: "/year", label: "Year", icon: GridNineIcon };
const SETTINGS: NavItem = { href: "/settings", label: "Settings", icon: GearIcon };

const SIDEBAR = [TODAY, HABITS, BLOCKS, FOCUS, GOALS, REWARDS, GROUPS, YEAR];
const TAB_BAR = [TODAY, HABITS, BLOCKS, REWARDS];
const MORE = [FOCUS, GOALS, GROUPS, YEAR, SETTINGS];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const ready = useStore((s) => s.ready);

  useEffect(() => {
    void Promise.resolve(useStore.persist.rehydrate()).then(() => setLoaded(true));
  }, []);

  if (!loaded) return <Loading />;
  return (
    <>
      <DamagedDataNotice />
      {ready ? <Frame>{children}</Frame> : <Welcome />}
    </>
  );
}

function Loading() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-6 md:pl-64" aria-busy="true" aria-label="Loading your habits">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const today = useToday();
  const readyCount = useRewardViews(today).reduce((n, v) => n + v.ready.length, 0);
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div className="min-h-dvh md:pl-60">
      <Watchers />

      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r bg-card px-3 py-5 md:flex">
        <YearMark today={today} />
        <nav aria-label="Main" className="mt-7 flex flex-1 flex-col gap-0.5">
          {SIDEBAR.map((item) => (
            <SideLink key={item.href} item={item} active={isActive(pathname, item.href)} count={item === REWARDS ? readyCount : 0} />
          ))}
          <div className="mt-auto">
            <SideLink item={SETTINGS} active={isActive(pathname, SETTINGS.href)} />
          </div>
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 md:px-8 md:pt-8 md:pb-12">{children}</main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {TAB_BAR.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <span className="relative">
                <item.icon weight={active ? "fill" : "regular"} className="size-6" aria-hidden />
                {item === REWARDS && readyCount > 0 && (
                  <span className="absolute -top-0.5 -right-1 size-2.5 rounded-full border-2 border-card bg-reward" />
                )}
              </span>
              {item === BLOCKS ? "Blocks" : item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={cn(
            "flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium",
            MORE.some((item) => isActive(pathname, item.href)) ? "text-primary" : "text-muted-foreground",
          )}
        >
          <DotsThreeIcon weight="bold" className="size-6" aria-hidden />
          More
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <SheetHeader className="pb-0">
            <SheetTitle className="font-heading text-xl">More</SheetTitle>
            <SheetDescription className="sr-only">Other pages</SheetDescription>
          </SheetHeader>
          <div className="grid gap-1 px-3">
            {MORE.map((item) => (
              <Button key={item.href} asChild variant="ghost" className="h-12 justify-start gap-3 text-base">
                <Link href={item.href} onClick={() => setMoreOpen(false)}>
                  <item.icon weight="duotone" className="size-6" aria-hidden />
                  {item.label}
                </Link>
              </Button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function SideLink({ item, active, count = 0 }: { item: NavItem; active: boolean; count?: number }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-3 rounded-md px-3 text-[0.9375rem] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
        active ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
      )}
    >
      <item.icon weight={active ? "fill" : "duotone"} className={cn("size-5", active && "text-primary")} aria-hidden />
      {item.label}
      {count > 0 && (
        <span className="ml-auto rounded-full bg-reward-soft px-2 text-xs leading-5 font-semibold text-reward-ink">
          {count} ready
        </span>
      )}
    </Link>
  );
}

/** The year as a wordmark, with one bar per month filling up as time passes. */
function YearMark({ today }: { today: ISODate }) {
  const year = trackerYear(today);
  const total = daysBetween(`${year}-01-01`, `${year}-12-31`) + 1;
  const day = daysBetween(`${year}-01-01`, today) + 1;
  return (
    <div className="px-3">
      <p className="font-heading text-5xl leading-none font-bold tracking-tight">{year}</p>
      <div className="mt-3 grid grid-cols-12 gap-[3px]" aria-hidden>
        {Array.from({ length: 12 }, (_, month) => {
          const fill = Math.min(1, Math.max(0, (day / total) * 12 - month));
          return (
            <span key={month} className="h-2 overflow-hidden rounded-[2px] bg-(--level-0)">
              <span className="block h-full bg-primary" style={{ width: `${fill * 100}%` }} />
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {day < 1 ? (day === 0 ? "Starts tomorrow" : `Starts in ${1 - day} days`) : `Day ${day} of ${total}`}
      </p>
    </div>
  );
}
