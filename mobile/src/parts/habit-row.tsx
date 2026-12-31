import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { clockOf, formatDuration, formatTime } from "@core/dates";
import { activeHabits, scoreOf, streaks, summarizeDay } from "@core/habits";
import { describeHabit, resultText } from "@core/text";
import type { AvoidHabit, CheckHabit, Entry, Habit, ISODate, WindowHabit } from "@core/types";
import { linkedEntry } from "@/core/phone";
import { usePhone } from "@/lib/phone-store";
import { useStore } from "@/lib/store";
import { CheckIcon, DeviceMobileIcon, FlameIcon, MinusIcon, PlusIcon, XIcon } from "@/ui/icons";
import { Button, Meter, Text } from "@/ui/kit";
import { celebrate } from "@/ui/overlay";
import { pickTime } from "@/ui/pick-moment";
import { useTheme } from "@/ui/theme";
import { HabitTile } from "./habit-tile";

type Log = (entry: Entry | null) => void;

function isFullDay(habits: Habit[], entries: Record<string, Record<ISODate, Entry>>, date: ISODate) {
  const day = summarizeDay(activeHabits(habits), entries, date);
  return day.planned > 0 && day.done === day.planned;
}

/** One habit on one day: its square, its streak and the controls to log it. */
export function HabitRow({ habit, date, today }: { habit: Habit; date: ISODate; today: ISODate }) {
  const { c } = useTheme();
  const entries = useStore((s) => s.entries[habit.id]);
  const link = usePhone((s) => s.links[habit.id]);
  const usage = usePhone((s) => s.usage[date]);
  const entry = entries?.[date];
  const { current } = streaks(habit, entries, today);
  const byPhone = habit.kind === "avoid" && link !== undefined && date >= link.since && (link.from !== "feeds" || !!usage?.feeds) && !!usage;

  /** Saves an entry, and celebrates when it completes the whole of today. */
  const log: Log = (next) => {
    const before = useStore.getState();
    const wasFull = isFullDay(before.habits, before.entries, date);
    before.setEntry(habit.id, date, next);
    const after = useStore.getState();
    if (date === today && !wasFull && isFullDay(after.habits, after.entries, date)) celebrate();
  };

  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 13, gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 13 }}>
        <HabitTile habit={habit} score={scoreOf(habit, entry)} />
        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/habit", params: { id: habit.id } })} style={{ flex: 1 }}>
          <Text weight="semibold">{habit.name}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 10 }}>
            <Text size="sm" muted>{resultText(habit, entry) ?? describeHabit(habit)}</Text>
            {current > 1 && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <FlameIcon size={16} weight="fill" color={c.reward} />
                <Text size="sm" muted>{current} in a row</Text>
              </View>
            )}
          </View>
        </Pressable>
        {habit.kind === "check" && habit.parts.length === 0 && (
          <CheckControl habit={habit} checked={entry?.done === true} onToggle={() => log(entry?.done ? null : { done: true })} />
        )}
      </View>
      {habit.kind === "window" && <WindowControl habit={habit} entry={entry} log={log} live={date === today} />}
      {habit.kind === "check" && habit.parts.length > 0 && <PartsControl habit={habit} entry={entry} log={log} />}
      {byPhone ? (
        <PhoneResult habit={habit} entry={entry ?? linkedEntry(habit, link, usage, date, today)} />
      ) : (
        habit.kind === "avoid" &&
        (habit.limitMinutes === null ? <CleanControl habit={habit} entry={entry} log={log} /> : <MinutesControl habit={habit} limit={habit.limitMinutes} entry={entry} log={log} />)
      )}
    </View>
  );
}

/** For habits the phone fills in by itself. */
function PhoneResult({ habit, entry }: { habit: AvoidHabit; entry?: Entry }) {
  const { c, hue, wash } = useTheme();
  const { limitMinutes: limit } = habit;
  const minutes = entry?.minutes ?? 0;
  return (
    <View style={{ gap: 7 }}>
      {limit !== null && (
        <Meter share={minutes / limit} color={minutes > limit ? c.destructive : hue(habit.color)} track={wash(habit.color, 0.2)} height={8} />
      )}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <DeviceMobileIcon size={16} color={c.mutedForeground} />
        <Text size="sm" muted>
          {limit !== null
            ? `${formatDuration(minutes)} of ${formatDuration(limit)}, counted by your phone`
            : entry?.clean === false
              ? "Your phone saw some"
              : entry?.clean
                ? "Your phone saw none"
                : "None so far, counted by your phone"}
        </Text>
      </View>
    </View>
  );
}

function WindowControl({ habit, entry, log, live }: { habit: WindowHabit; entry?: Entry; log: Log; live: boolean }) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {live && !entry?.time && (
        <Button style={{ flex: 1 }} onPress={() => log({ time: clockOf(new Date()) })}>
          Now
        </Button>
      )}
      <Button
        style={{ flex: 1 }}
        variant="outline"
        accessibilityLabel={`Time for ${habit.name}`}
        onPress={() => pickTime(entry?.time ?? (live ? undefined : habit.start), (time) => log({ time }))}
      >
        {entry?.time ? formatTime(entry.time) : "Set a time"}
      </Button>
      {entry?.time && <Button icon={XIcon} variant="ghost" accessibilityLabel={`Clear time for ${habit.name}`} onPress={() => log(null)} />}
    </View>
  );
}

function CheckControl({ habit, checked, onToggle }: { habit: CheckHabit; checked: boolean; onToggle: () => void }) {
  const { c, hue, onHue } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={`${habit.name} done`}
      onPress={onToggle}
      style={{
        width: 48, height: 48, borderRadius: 13, borderWidth: 2, alignItems: "center", justifyContent: "center",
        borderColor: checked ? hue(habit.color) : c.input, backgroundColor: checked ? hue(habit.color) : "transparent",
      }}
    >
      {checked && <CheckIcon size={22} weight="bold" color={onHue(habit.color)} />}
    </Pressable>
  );
}

/** A button that stays pressed in the habit's colour. */
function Choice({ on, habit, quiet, onPress, role, children }: { on: boolean; habit: Habit; quiet?: boolean; onPress: () => void; role: "checkbox" | "radio"; children: ReactNode }) {
  const { c, hue, wash } = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{
        flexGrow: 1, flexBasis: 0, minHeight: 46, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 4, paddingVertical: 4,
        borderColor: on ? (quiet ? c.mutedForeground : hue(habit.color)) : c.input, backgroundColor: on ? (quiet ? c.secondary : wash(habit.color, 0.18)) : "transparent",
      }}
    >
      {children}
    </Pressable>
  );
}

function PartsControl({ habit, entry, log }: { habit: CheckHabit; entry?: Entry; log: Log }) {
  const { c } = useTheme();
  const done = habit.parts.filter((p) => entry?.parts?.includes(p));
  // Up to five fit next to each other. More go on lines of four.
  const lines = habit.parts.length <= 5 ? [habit.parts] : Array.from({ length: Math.ceil(habit.parts.length / 4) }, (_, i) => habit.parts.slice(i * 4, i * 4 + 4));
  return (
    <View style={{ gap: 6 }}>
      {lines.map((line, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 6 }}>
          {line.map((part) => {
            const on = done.includes(part);
            return (
              <Choice
                key={part}
                role="checkbox"
                habit={habit}
                on={on}
                onPress={() => {
                  const next = on ? done.filter((p) => p !== part) : [...done, part];
                  log(next.length > 0 ? { parts: next } : null);
                }}
              >
                <CheckIcon size={14} weight="bold" color={on ? c.foreground : "transparent"} />
                <Text size="xs" weight="medium" numberOfLines={1} maxFontSizeMultiplier={1.15} color={on ? c.foreground : c.mutedForeground}>{part}</Text>
              </Choice>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function CleanControl({ habit, entry, log }: { habit: AvoidHabit; entry?: Entry; log: Log }) {
  const { c } = useTheme();
  const { clean } = entry ?? {};
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={habit.name} style={{ flexDirection: "row", gap: 6 }}>
      <Choice role="radio" habit={habit} on={clean === true} onPress={() => log(clean === true ? null : { clean: true })}>
        <Text size="sm" weight="medium" color={clean === true ? c.foreground : c.mutedForeground}>Stayed away</Text>
      </Choice>
      <Choice role="radio" quiet habit={habit} on={clean === false} onPress={() => log(clean === false ? null : { clean: false })}>
        <Text size="sm" weight="medium" color={clean === false ? c.foreground : c.mutedForeground}>Slipped</Text>
      </Choice>
    </View>
  );
}

const STEP = 15;

function MinutesControl({ habit, limit, entry, log }: { habit: AvoidHabit; limit: number; entry?: Entry; log: Log }) {
  const { c, hue, wash } = useTheme();
  const minutes = entry?.minutes;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {minutes === undefined ? (
        <Button variant="outline" style={{ flex: 1 }} onPress={() => log({ minutes: 0 })}>None so far</Button>
      ) : (
        <>
          <Button
            icon={minutes === 0 ? XIcon : MinusIcon}
            variant="outline"
            accessibilityLabel={minutes === 0 ? `Clear ${habit.name}` : `Take 15 minutes off ${habit.name}`}
            onPress={() => log(minutes === 0 ? null : { minutes: Math.max(0, minutes - STEP) })}
          />
          <View style={{ flex: 1, gap: 5 }}>
            <Text size="sm" weight="semibold" center>{formatDuration(minutes)}</Text>
            <Meter share={minutes / limit} color={minutes > limit ? c.destructive : hue(habit.color)} track={wash(habit.color, 0.2)} height={7} />
          </View>
        </>
      )}
      <Button icon={PlusIcon} variant="outline" accessibilityLabel={`Add 15 minutes to ${habit.name}`} onPress={() => log({ minutes: Math.min(1440, (minutes ?? 0) + STEP) })} />
    </View>
  );
}
