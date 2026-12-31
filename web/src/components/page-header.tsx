import type { ReactNode } from "react";

export function PageHeader({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {children && <p className="mt-1 max-w-xl text-muted-foreground">{children}</p>}
      </div>
      {action}
    </header>
  );
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-input px-6 py-14 text-center">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mt-1.5 mb-5 max-w-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}
