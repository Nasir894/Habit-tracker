import type { Access, GuardModule, PhoneApp, RuleStatus } from "./types";

/**
 * Stands in for the phone when the app is opened in a browser, to look at screens while working on
 * them. It has made-up apps and numbers and blocks nothing.
 */
const NAMES: [id: string, label: string, minutes: number][] = [
  ["com.instagram.android", "Instagram", 48], ["com.google.android.youtube", "YouTube", 41], ["com.whatsapp", "WhatsApp", 33],
  ["com.facebook.katana", "Facebook", 24], ["com.zhiliaoapp.musically", "TikTok", 17], ["com.android.chrome", "Chrome", 14],
  ["com.google.android.apps.maps", "Maps", 6], ["com.spotify.music", "Spotify", 4], ["com.google.android.apps.messaging", "Messages", 3],
  ["com.google.android.deskclock", "Clock", 1], ["com.google.android.contacts", "Contacts", 0], ["com.google.android.dialer", "Phone", 2],
];

const APPS: PhoneApp[] = NAMES.map(([id, label]) => ({
  id, label, icon: null, essential: id.endsWith("dialer"), suggested: /messaging|deskclock|contacts/.test(id),
})).sort((a, b) => a.label.localeCompare(b.label));

const query = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
const access: Access = query.has("setup") ? { usage: false, guard: "off", battery: false } : { usage: true, guard: "on", battery: true };
let config: { rules: { id: string; until?: number; strict: boolean; limitMinutes?: number; windows?: unknown[] }[] } = { rules: [] };
let report: string | null = null;

const Guard: GuardModule = {
  load: (name) => localStorage.getItem(name),
  save: (name, text) => localStorage.setItem(name, text),
  access: () => ({ ...access }),
  openSettings: (page) => {
    if (page === "usage") access.usage = true;
    if (page === "guard") access.guard = "on";
    if (page === "battery") access.battery = true;
  },
  apps: async () => APPS,
  usage: async (bounds) =>
    bounds.slice(1).map((_, day) => ({
      apps: Object.fromEntries(NAMES.map(([id, , minutes], i) => [id, minutes * 60_000 * (0.7 + ((day * 5 + i * 3) % 7) / 8)])),
      unlocks: 38 + ((day * 11) % 23),
    })),
  feedDays: () => {
    const days: Record<string, Record<string, number>> = {};
    for (let back = 0; back < 8; back++) {
      const date = new Date(Date.now() - 3 * 3_600_000 - back * 86_400_000);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      days[key] = back % 3 === 1 ? {} : { instagram: (4 + back) * 60_000, youtube: 7 * 60_000 };
    }
    return JSON.stringify(days);
  },
  configure: (settings) => {
    config = JSON.parse(settings);
  },
  status: async () => ({
    breaks: 1,
    rules: Object.fromEntries(
      config.rules.map((rule): [string, RuleStatus] => {
        const blocking = rule.until !== undefined || (!rule.limitMinutes && !rule.windows);
        return [rule.id, {
          until: blocking ? (rule.until ?? -1) : null, locked: rule.strict && rule.until !== undefined,
          used: rule.limitMinutes ? 21 * 60_000 : null, breakUntil: null,
        }];
      }),
    ),
  }),
  startReport: () => {
    report = JSON.stringify({ app: "com.example", screen: [] });
    return true;
  },
  report: () => report,
};

export default Guard;
