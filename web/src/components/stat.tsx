import type { ReactNode } from "react";

/** A row of numbers in one card, two by two on phones. */
export function Stats({ children }: { children: ReactNode }) {
  return (
    <dl className="mb-6 grid grid-cols-2 overflow-hidden rounded-xl border bg-card sm:grid-cols-4 [&>div]:px-5 [&>div]:py-4 max-sm:[&>div:nth-child(even)]:border-l max-sm:[&>div:nth-child(n+3)]:border-t sm:[&>div+div]:border-l">
      {children}
    </dl>
  );
}

export function Stat({ label, value, note }: { label: string; value: string | number; note: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-3xl leading-none font-semibold">{value}</dd>
      <dd className="mt-1.5 text-sm text-muted-foreground">{note}</dd>
    </div>
  );
}
