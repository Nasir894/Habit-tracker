import { useState } from "react";
import { Pressable, View } from "react-native";
import { addDays, formatDate, formatDuration } from "@core/dates";
import { activeHabits, recentDays } from "@core/habits";
import type { AvoidHabit, ISODate } from "@core/types";
import { describeWhen, FEEDS, measured, suggestedLink } from "@/core/phone";
import { appLabel, fillLinked, usePhoneLive } from "@/lib/phone-live";
import { usePhone } from "@/lib/phone-store";
import { useStore } from "@/lib/store";
import { CaretRightIcon, LockIcon } from "@/ui/icons";
import { Button, Empty, Heading, Meter, Panel, Rows, Text } from "@/ui/kit";
import { Sheet, SheetHeader, toast } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";
import { AppIcon } from "./app-picker";
import { HabitTile } from "./habit-tile";
import { RuleSheet, type RuleDraft } from "./rule-form";

const SHOWN_APPS = 8;

export function ScreenTime({ today }: { today: ISODate }) {
  const { c } = useTheme();
  const usage = usePhone((s) => s.usage);
  const rules = usePhone((s) => s.rules);
  const access = usePhoneLive((s) => s.access);
  const apps = usePhoneLive((s) => s.apps);
  const [picked, setPicked] = useState<ISODate | null>(null);
  const [all, setAll] = useState(false);
  const [app, setApp] = useState<string | null>(null);

  const days = recentDays(today, 7);
  const date = picked && days.includes(picked) ? picked : today;
  const day = usage[date];
  if (Object.keys(usage).length === 0) {
    return (
      <Empty title="No screen time yet">
        {access.usage ? "Your phone has not reported anything yet. Use it for a minute and come back." : "Turn on screen time above, and the last days show up here."}
      </Empty>
    );
  }

  const used = Object.entries(day?.apps ?? {});
  const most = used[0]?.[1] ?? 1;
  const feeds = FEEDS.flatMap((f) => (day?.feeds?.[f.id] ? [{ ...f, minutes: day.feeds[f.id] }] : []));
  const before = usage[addDays(date, -1)];

  return (
    <View style={{ gap: 18 }}>
      <Panel title={date === today ? "Today" : formatDate(date, { weekday: "long", day: "numeric", month: "long" })}>
        <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          <Heading size="5xl" accessibilityRole="text">{formatDuration(day?.minutes ?? 0)}</Heading>
          <Text muted>
            {day ? `Unlocked ${day.unlocks} ${day.unlocks === 1 ? "time" : "times"}` : "No numbers for this day"}
            {day && before && date !== today && `, ${compare(day.minutes, before.minutes)}`}
          </Text>
          <DayBars days={days} value={(d) => usage[d]?.minutes ?? null} date={date} today={today} onPick={setPicked} />
        </View>
      </Panel>

      <LinkIdeas today={today} />

      {day && day.feeds && (
        <Panel title="Reels and Shorts">
          <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 6 }}>
            {feeds.length === 0 ? (
              <Text muted>None {date === today ? "so far today" : "on this day"}.</Text>
            ) : (
              feeds.map((f) => (
                <View key={f.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                  <Text>{f.name}</Text>
                  <Text weight="semibold">{formatDuration(f.minutes)}</Text>
                </View>
              ))
            )}
          </View>
        </Panel>
      )}

      {used.length > 0 && (
        <Panel title="Apps">
          <Rows>
            {used.slice(0, all ? undefined : SHOWN_APPS).map(([id, minutes]) => {
              const blocked = rules.some((r) => r.on && r.target === "apps" && r.items.includes(id));
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={`${appLabel(apps, id)}, ${formatDuration(minutes)}`}
                  onPress={() => setApp(id)}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 16, paddingVertical: 11, backgroundColor: pressed ? c.muted : "transparent" })}
                >
                  <AppIcon id={id} />
                  <View style={{ flex: 1, gap: 7 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Text weight="medium" numberOfLines={1} style={{ flexShrink: 1 }}>{appLabel(apps, id)}</Text>
                      {blocked && <LockIcon size={15} weight="fill" color={c.primary} />}
                      <Text style={{ marginLeft: "auto" }}>{formatDuration(minutes)}</Text>
                    </View>
                    <Meter share={minutes / most} color={c.primary} track={c.muted} height={6} />
                  </View>
                  <CaretRightIcon size={16} weight="bold" color={c.mutedForeground} />
                </Pressable>
              );
            })}
          </Rows>
          {used.length > SHOWN_APPS && (
            <Button variant="ghost" style={{ margin: 6 }} onPress={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${used.length}`}</Button>
          )}
        </Panel>
      )}
      <AppSheet app={app} days={days} today={today} onClose={() => setApp(null)} />
    </View>
  );
}

function compare(minutes: number, before: number): string {
  const less = before - minutes;
  if (Math.abs(less) < 5) return "about the same as the day before";
  return less > 0 ? `${formatDuration(less)} less than the day before` : `${formatDuration(-less)} more than the day before`;
}

/** One bar a day. Tapping a bar shows that day. */
function DayBars({ days, value, date, today, onPick }: { days: ISODate[]; value: (day: ISODate) => number | null; date: ISODate; today: ISODate; onPick: (day: ISODate) => void }) {
  const { c } = useTheme();
  const most = Math.max(60, ...days.map((d) => value(d) ?? 0));
  return (
    <View style={{ flexDirection: "row", gap: 8, marginTop: 18 }}>
      {days.map((day) => {
        const minutes = value(day);
        const on = day === date;
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${formatDate(day, { weekday: "long" })}: ${minutes === null ? "no numbers" : formatDuration(minutes)}`}
            onPress={() => onPick(day)}
            style={{ flex: 1, alignItems: "center", gap: 6 }}
          >
            <View style={{ height: 110, width: "100%", justifyContent: "flex-end", borderBottomWidth: 1, borderBottomColor: c.input, alignItems: "center" }}>
              <View
                style={{
                  width: "72%", maxWidth: 30, height: `${((minutes ?? 0) / most) * 100}%`, minHeight: minutes ? 3 : 0,
                  borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: on ? c.primary : c.levels[1],
                }}
              />
            </View>
            <Text size="xs" weight={on ? "semibold" : "regular"} muted={!on} numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {day === today ? "Today" : formatDate(day, { weekday: "short" })}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One app: its week, and the ways to block it. */
function AppSheet({ app, days, today, onClose }: { app: string | null; days: ISODate[]; today: ISODate; onClose: () => void }) {
  const [draft, setDraft] = useState<RuleDraft | null>(null);
  return (
    <>
      <Sheet open={app !== null} onClose={onClose} label="App">
        {app && (
          <AppDetail
            id={app}
            days={days}
            today={today}
            onClose={onClose}
            onBlock={(next) => {
              onClose();
              setDraft(next);
            }}
          />
        )}
      </Sheet>
      <RuleSheet draft={draft} onClose={() => setDraft(null)} />
    </>
  );
}

function AppDetail({ id, days, today, onClose, onBlock }: { id: string; days: ISODate[]; today: ISODate; onClose: () => void; onBlock: (draft: RuleDraft) => void }) {
  const usage = usePhone((s) => s.usage);
  const rules = usePhone((s) => s.rules);
  const blocks = useStore((s) => s.blocks);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const apps = usePhoneLive((s) => s.apps);
  const [date, setDate] = useState(today);
  const mine = rules.filter((r) => r.on && r.target === "apps" && r.items.includes(id));
  const feed = FEEDS.find((f) => f.app === id);
  const cannot = !apps?.some((a) => a.id === id && !a.essential);
  return (
    <>
      <SheetHeader title={appLabel(apps, id)} onClose={onClose}>
        {mine.length > 0 ? `Blocked: ${mine.map((r) => describeWhen(r.when, blocks, weekStartsOn).toLowerCase()).join("; ")}` : undefined}
      </SheetHeader>
      <View>
        <Text size="3xl" weight="heading">{formatDuration(usage[date]?.apps[id] ?? 0)}</Text>
        <Text muted>{date === today ? "Today" : formatDate(date, { weekday: "long", day: "numeric", month: "long" })}</Text>
        <DayBars days={days} value={(d) => (usage[d] ? (usage[d].apps[id] ?? 0) : null)} date={date} today={today} onPick={setDate} />
      </View>
      {cannot ? (
        <Text muted>This one cannot be blocked, because your phone needs it.</Text>
      ) : (
        <View style={{ gap: 8 }}>
          <Button size="lg" icon={LockIcon} onPress={() => onBlock({ now: true, target: "apps", items: [id] })}>Block it now</Button>
          <Button variant="outline" onPress={() => onBlock({ target: "apps", items: [id], when: { type: "limit", minutes: 30 } })}>Set a daily limit or hours</Button>
          {feed && (
            <Button variant="outline" onPress={() => onBlock({ target: "feeds", items: [feed.id], when: { type: "always" } })}>{`Block only ${feed.name}`}</Button>
          )}
        </View>
      )}
    </>
  );
}

/** Habits that the phone could fill in by itself. */
function LinkIdeas({ today }: { today: ISODate }) {
  const habits = activeHabits(useStore((s) => s.habits)).filter((h): h is AvoidHabit => h.kind === "avoid");
  const links = usePhone((s) => s.links);
  const usage = usePhone((s) => s.usage[today]);
  const setLink = usePhone((s) => s.setLink);
  const open = habits.filter((h) => !links[h.id] && measured(suggestedLink(h), usage) !== null);
  if (open.length === 0) return null;
  return (
    <Panel title="Let your phone log it">
      <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}>
        <Text muted>These habits can be filled in from your screen time, starting today.</Text>
        {open.map((habit) => (
          <View key={habit.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <HabitTile habit={habit} size={38} />
            <View style={{ flex: 1 }}>
              <Text weight="medium">{habit.name}</Text>
              <Text size="sm" muted>{suggestedLink(habit).from === "feeds" ? "Counts Reels and Shorts" : "Counts all your screen time"}</Text>
            </View>
            <Button
              size="sm"
              variant="secondary"
              accessibilityLabel={`Fill in ${habit.name} from my phone`}
              onPress={() => {
                setLink(habit.id, { ...suggestedLink(habit), since: today });
                fillLinked(today);
                toast.show({ text: `${habit.name} now fills in by itself`, action: { label: "Undo", onPress: () => setLink(habit.id, null) } });
              }}
            >
              Turn on
            </Button>
          </View>
        ))}
      </View>
    </Panel>
  );
}
