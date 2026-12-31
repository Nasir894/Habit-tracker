export interface Access {
  /** May read which app was open when. */
  usage: boolean;
  /** "stuck" means it is switched on in the phone's settings, but the phone is not running it. */
  guard: "on" | "off" | "stuck";
  /** May keep running in the background. */
  battery: boolean;
}

export interface PhoneApp {
  /** Package name, such as "com.instagram.android". */
  id: string;
  label: string;
  /** A file on the phone. */
  icon: string | null;
  /** Never blocked, whatever the rules say. */
  essential: boolean;
  /** A good candidate to stay open while the whole phone is blocked. */
  suggested: boolean;
}

export interface RuleStatus {
  /** Blocking until then, in epoch milliseconds. -1 means without an end, null means not blocking now. */
  until: number | null;
  /** Strict and blocking, so it cannot be changed. */
  locked: boolean;
  /** Milliseconds used today, for rules with a daily limit. */
  used: number | null;
  breakUntil: number | null;
}

export interface GuardStatus {
  /** 5 minute breaks taken today. */
  breaks: number;
  rules: Record<string, RuleStatus>;
}

/** The native side. See GuardModule.kt. */
export interface GuardModule {
  load(name: string): string | null;
  /** Throws when the phone could not store it. */
  save(name: string, text: string): void;
  access(): Access;
  openSettings(page: "usage" | "guard" | "app" | "battery"): void;
  apps(): Promise<PhoneApp[]>;
  /** Use of each app between every two neighbouring bounds, in milliseconds. */
  usage(bounds: number[]): Promise<{ apps: Record<string, number>; unlocks: number }[]>;
  /** JSON of day -> feed id -> milliseconds. */
  feedDays(): string;
  configure(settings: string): void;
  status(): Promise<GuardStatus>;
  /** Notes the open screen after a delay. False when the blocker is not running. */
  startReport(seconds: number): boolean;
  report(): string | null;
}
