"use client";

import { CheckIcon } from "@phosphor-icons/react";
import { useId, useState, type ReactNode } from "react";
import { formatDate, weekdayOrder } from "@/core/dates";
import { HABIT_COLORS, type HabitColor, type Weekday } from "@/core/types";
import { Glyph, ICON_GROUPS } from "@/components/glyph";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { hue } from "@/lib/colors";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/** A label, its control and an optional hint or error, tied together for screen readers. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="grid content-start gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        "aria-describedby": note ? `${id}-note` : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={cn("text-sm", error ? "text-destructive" : "text-muted-foreground")}>
          {note}
        </p>
      )}
    </div>
  );
}

/** Same as Field, for a set of buttons rather than one input. */
export function FieldGroup({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid content-start gap-2">
      <span id={id} className="text-sm leading-none font-medium">
        {label}
      </span>
      {children}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function IconPicker({
  value,
  color,
  onChange,
}: {
  value: string;
  color?: HabitColor;
  onChange: (icon: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Choose an icon"
          className={cn(
            "flex size-14 shrink-0 items-center justify-center rounded-lg outline-none transition-transform hover:scale-105 focus-visible:ring-[3px] focus-visible:ring-ring/50",
            color ? "bg-(--hue) text-(--on-hue)" : "bg-reward-soft text-reward-ink",
          )}
          style={color && hue(color)}
        >
          <Glyph name={value} className="size-7" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-80 w-76 overflow-y-auto p-3">
        {ICON_GROUPS.map((group) => (
          <div key={group.name} className="mb-3 last:mb-0">
            <p className="mb-1.5 px-1 text-sm font-medium">{group.name}</p>
            <div className="grid grid-cols-7 gap-0.5">
              {group.icons.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-label={name.replace(/([a-z])([A-Z])/g, "$1 $2")}
                  aria-pressed={name === value}
                  onClick={() => {
                    onChange(name);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
                    name === value && "bg-primary text-primary-foreground hover:bg-primary",
                  )}
                >
                  <Glyph name={name} className="size-5.5" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}

export function ColorPicker({ value, onChange }: { value: HabitColor; onChange: (color: HabitColor) => void }) {
  return (
    <FieldGroup label="Colour">
      <div className="grid max-w-80 grid-cols-8 gap-1.5">
        {HABIT_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color}
            aria-pressed={color === value}
            onClick={() => onChange(color)}
            style={hue(color)}
            className="flex aspect-square items-center justify-center rounded-md bg-(--hue) text-(--on-hue) outline-none transition-transform hover:scale-110 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {color === value && <CheckIcon weight="bold" className="size-4" aria-hidden />}
          </button>
        ))}
      </div>
    </FieldGroup>
  );
}

/** 2027-01-03 is a Sunday, so weekday n falls on day 3 + n. */
export function weekdayName(day: Weekday, style: "short" | "long" = "short"): string {
  return formatDate(`2027-01-0${3 + day}`, { weekday: style });
}

export function DayPicker({ value, onChange }: { value: Weekday[]; onChange: (days: Weekday[]) => void }) {
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {weekdayOrder(weekStartsOn).map((day) => {
        const on = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-label={weekdayName(day, "long")}
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((d) => d !== day) : [...value, day].sort())}
            className={cn(
              "h-10 rounded-md border text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
              on ? "border-primary bg-primary text-primary-foreground" : "border-input text-muted-foreground hover:bg-accent",
            )}
          >
            {weekdayName(day)}
          </button>
        );
      })}
    </div>
  );
}

/** "Every day", "Weekdays" or "Mon, Wed, Fri" */
export function describeDays(days: Weekday[], weekStartsOn: Weekday): string {
  if (days.length === 7) return "Every day";
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return "Weekdays";
  if (days.length === 2 && days.includes(0) && days.includes(6)) return "Weekends";
  return weekdayOrder(weekStartsOn)
    .filter((d) => days.includes(d))
    .map((d) => weekdayName(d))
    .join(", ");
}
