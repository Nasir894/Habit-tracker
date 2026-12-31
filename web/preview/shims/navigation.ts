import { useSyncExternalStore } from "react";

/**
 * Stands in for next/navigation. The preview is one page, so each app address
 * becomes a plain #name: "/habits/view?id=x" is #habit-x and "/?d=2027-01-05" is #day-2027-01-05.
 */
const NAMES: Record<string, string> = {
  "/": "today",
  "/habits": "habits",
  "/blocks": "blocks",
  "/focus": "focus",
  "/goals": "goals",
  "/rewards": "rewards",
  "/groups": "groups",
  "/year": "year",
  "/settings": "options",
};

export function toHash(href: string): string {
  const { pathname, searchParams } = new URL(href, "https://app.invalid");
  if (pathname === "/habits/view") return `#habit-${searchParams.get("id") ?? ""}`;
  const day = searchParams.get("d");
  return day ? `#day-${day}` : `#${NAMES[pathname] ?? "today"}`;
}

function fromHash(hash: string): string {
  const name = hash.slice(1);
  if (name.startsWith("habit-")) return `/habits/view?id=${name.slice(6)}`;
  if (name.startsWith("day-")) return `/?d=${name.slice(4)}`;
  return Object.keys(NAMES).find((path) => NAMES[path] === name) ?? "/";
}

let href = fromHash(location.hash);
const listeners = new Set<() => void>();

function show(next: string) {
  if (next === href) return;
  href = next;
  listeners.forEach((listener) => listener());
}

window.addEventListener("hashchange", () => show(fromHash(location.hash)));

const router = {
  push(to: string) {
    location.hash = toHash(to);
    show(to);
    window.scrollTo(0, 0);
  },
  replace(to: string) {
    try {
      history.replaceState(null, "", toHash(to));
    } catch {
      // Some viewers do not allow it. The page still changes.
    }
    show(to);
  },
};

export const useRouter = () => router;
export const currentHref = () => href;
export const openHref = router.replace;

export function useHref(): string {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => href,
  );
}

export const usePathname = () => useHref().split("?")[0];
export const useSearchParams = () => new URLSearchParams(useHref().split("?")[1]);
