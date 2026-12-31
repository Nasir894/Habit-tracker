import { useEffect, useState } from "react";
import { Pressable, Switch, View } from "react-native";
import { clockOf, formatDate, formatDuration, formatTime, dayOf } from "@core/dates";
import { EVERY_DAY } from "@core/presets";
import { BLOCKS_RULE, describeTarget, describeWhen, FEEDS, type Rule } from "@/core/phone";
import { shareText } from "@/lib/files";
import { Guard, type RuleStatus } from "@/lib/guard";
import { useNow } from "@/lib/hooks";
import { appLabel, refreshStatus, usePhoneLive } from "@/lib/phone-live";
import { usePhone } from "@/lib/phone-store";
import { useStore } from "@/lib/store";
import { SwitchRow } from "@/ui/form";
import { CaretRightIcon, DeviceMobileSlashIcon, FilmReelIcon, LockIcon, PlusIcon, SquaresFourIcon } from "@/ui/icons";
import { Button, Panel, Rows, Text } from "@/ui/kit";
import { Sheet, SheetHeader, toast } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";
import { AppIcon, AppPicker } from "./app-picker";
import { RuleSheet, type RuleDraft } from "./rule-form";

const ALL_FEEDS = FEEDS.map((f) => f.id);

const NOW = [
  { label: "Whole phone", icon: DeviceMobileSlashIcon, draft: { now: true, target: "phone" } },
  { label: "Reels, Shorts", icon: FilmReelIcon, draft: { now: true, target: "feeds", items: ALL_FEEDS } },
  { label: "Some apps", icon: SquaresFourIcon, draft: { now: true, target: "apps" } },
] as const;

/** Shown until there is a first rule. */
const IDEAS: { title: string; text: string; draft: RuleDraft }[] = [
  { title: "No Reels or Shorts", text: "All the time. Chats and normal videos stay open.", draft: { target: "feeds", items: ALL_FEEDS, when: { type: "always" } } },
  { title: "Phone off at night", text: "From 11:30 PM to 6:00 AM, only calls and the apps you allow.", draft: { target: "phone", when: { type: "hours", start: "23:30", end: "06:00", days: EVERY_DAY } } },
  { title: "30 minutes of social apps", text: "Pick the apps. They close after 30 minutes a day.", draft: { target: "apps", when: { type: "limit", minutes: 30 } } },
];

export function Blocking() {
  const { c } = useTheme();
  const saved = usePhone((s) => s.rules);
  const status = usePhoneLive((s) => s.status);
  const now = useNow(1000).getTime();
  const [draft, setDraft] = useState<RuleDraft | null>(null);

  // How far each rule is can change at any moment, so it is asked again while this page is open.
  useEffect(() => {
    void refreshStatus();
    const timer = setInterval(() => void refreshStatus(), 5_000);
    return () => clearInterval(timer);
  }, []);

  // The ones that end by themselves come first.
  const rules = saved.filter((r) => r.when.type !== "until" || r.when.at > now).sort((a, b) => Number(b.when.type === "until") - Number(a.when.type === "until"));

  return (
    <View style={{ gap: 18 }}>
      <Panel title="Block now">
        <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingBottom: 16 }}>
          {NOW.map(({ label, icon: Icon, draft: start }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={`Block now: ${label}`}
              onPress={() => setDraft({ ...start, items: "items" in start ? [...start.items] : [] })}
              style={({ pressed }) => ({ flex: 1, minHeight: 88, borderRadius: 12, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 6, paddingVertical: 8, backgroundColor: c.secondary, opacity: pressed ? 0.7 : 1 })}
            >
              <Icon size={30} weight="duotone" color={c.primary} />
              <Text size="sm" weight="semibold" center>{label}</Text>
            </Pressable>
          ))}
        </View>
      </Panel>

      {rules.length === 0 ? (
        <Panel title="Rules">
          <Text muted style={{ paddingHorizontal: 16, paddingBottom: 6 }}>A rule blocks by itself, every day. Start with one of these, or make your own.</Text>
          <Rows>
            {IDEAS.map((idea) => (
              <Pressable
                key={idea.title}
                accessibilityRole="button"
                onPress={() => setDraft(idea.draft)}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, backgroundColor: pressed ? c.muted : "transparent" })}
              >
                <View style={{ flex: 1 }}>
                  <Text weight="semibold">{idea.title}</Text>
                  <Text size="sm" muted>{idea.text}</Text>
                </View>
                <CaretRightIcon size={18} weight="bold" color={c.mutedForeground} />
              </Pressable>
            ))}
          </Rows>
          <Button icon={PlusIcon} variant="outline" style={{ margin: 16, marginTop: 6 }} onPress={() => setDraft({})}>Make my own rule</Button>
        </Panel>
      ) : (
        <Panel title="Rules" aside={<Button size="sm" variant="ghost" icon={PlusIcon} onPress={() => setDraft({})}>New rule</Button>}>
          <Rows>{rules.map((rule) => <RuleRow key={rule.id} rule={rule} status={status.rules[rule.id]} now={now} onEdit={() => setDraft(rule)} />)}</Rows>
          {status.breaks > 0 && (
            <Text size="sm" muted style={{ paddingHorizontal: 16, paddingBottom: 14, paddingTop: 4 }}>
              You took {status.breaks === 1 ? "one break" : `${status.breaks} breaks`} of 5 minutes today.
            </Text>
          )}
        </Panel>
      )}

      <AlwaysOpen />
      <FocusSwitch />
      <Report />
      <RuleSheet draft={draft} onClose={() => setDraft(null)} />
    </View>
  );
}

/** "until 6:00 AM", with the day when it is not today. */
function untilText(at: number, now: number): string {
  const end = new Date(at);
  const time = formatTime(clockOf(end));
  const day = dayOf(end);
  return day === dayOf(new Date(now)) || at - now < 12 * 3_600_000 ? `until ${time}` : `until ${formatDate(day, { weekday: "short" })} ${time}`;
}

function RuleRow({ rule, status, now, onEdit }: { rule: Rule; status?: RuleStatus; now: number; onEdit: () => void }) {
  const { c } = useTheme();
  const { saveRule, deleteRule } = usePhone.getState();
  const apps = usePhoneLive((s) => s.apps);
  const guard = usePhoneLive((s) => s.access.guard);
  const blocks = useStore((s) => s.blocks);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const byHand = rule.when.type === "until";
  const locked = status?.locked ?? false;
  const blocking = rule.on && status?.until != null && guard === "on";
  const title = describeTarget(rule, (id) => appLabel(apps, id));

  const state = !rule.on
    ? null
    : locked
      ? `Locked ${untilText(status!.until!, now)}`
      : status?.breakUntil
        ? `On a break ${untilText(status.breakUntil, now)}`
        : blocking
          ? status!.until === -1 ? null : `Blocking ${untilText(status!.until!, now)}`
          : rule.when.type === "limit" && status?.used != null
            ? `${formatDuration(Math.floor(status.used / 60_000))} of ${formatDuration(rule.when.minutes)} used today`
            : null;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={locked || byHand ? undefined : "Opens the rule"}
        disabled={locked || byHand}
        onPress={onEdit}
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, opacity: rule.on ? 1 : 0.55 }}
      >
        <RuleIcon rule={rule} />
        <View style={{ flex: 1 }}>
          <Text weight="semibold">{title}</Text>
          <Text size="sm" muted>
            {describeWhen(rule.when, blocks, weekStartsOn)}
            {rule.strict && ", strict"}
          </Text>
          {state && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              {(blocking || locked) && <LockIcon size={14} weight="fill" color={c.primary} />}
              <Text size="sm" weight="medium" color={blocking || locked ? c.primary : c.foreground}>{state}</Text>
            </View>
          )}
        </View>
      </Pressable>
      {!locked &&
        (byHand ? (
          <Button size="sm" variant="outline" onPress={() => deleteRule(rule.id)}>Stop</Button>
        ) : (
          <Switch
            accessibilityLabel={title}
            value={rule.on}
            onValueChange={(on) => saveRule({ ...rule, on })}
            trackColor={{ false: c.input, true: c.primary }}
            thumbColor="#ffffff"
          />
        ))}
    </View>
  );
}

function RuleIcon({ rule }: { rule: Rule }) {
  const { c } = useTheme();
  if (rule.target === "apps") return <AppIcon id={rule.items[0] ?? ""} />;
  const Icon = rule.target === "feeds" ? FilmReelIcon : DeviceMobileSlashIcon;
  return (
    <View style={{ width: 40, height: 40, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: c.secondary }}>
      <Icon size={24} weight="duotone" color={c.primary} />
    </View>
  );
}

/** Which apps stay open while the whole phone is blocked. */
function AlwaysOpen() {
  const allowed = usePhone((s) => s.allowed) ?? [];
  const locked = usePhoneLive((s) => Object.values(s.status.rules).some((r) => r.locked));
  const [open, setOpen] = useState(false);
  return (
    <Panel title="Always open" aside={<Button size="sm" variant="ghost" disabled={locked} onPress={() => setOpen(true)}>Change</Button>}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}>
        <Text muted>While the whole phone is blocked, calls, Settings and these apps still work.</Text>
        {allowed.length > 0 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{allowed.map((id) => <AppIcon key={id} id={id} size={38} />)}</View>
        ) : (
          <Text weight="medium">No other apps yet.</Text>
        )}
        {locked && <Text size="sm" muted>You can change this when the strict rule is over.</Text>}
      </View>
      <AppPicker
        open={open}
        onClose={() => setOpen(false)}
        title="Always open"
        hint="Pick what you need even when the phone is blocked, such as messages, maps or your clock."
        value={allowed}
        onChange={(ids) => usePhone.setState({ allowed: ids })}
      />
    </Panel>
  );
}

function FocusSwitch() {
  const focusBlocks = usePhone((s) => s.focusBlocks);
  const blockRule = usePhone((s) => s.rules.some((r) => r.id === BLOCKS_RULE));
  return (
    <Panel title="Focus and time blocks">
      <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
        <SwitchRow plain label="Block the phone during focus" hint="From the moment you start the timer until it is done." value={focusBlocks} onChange={(on) => usePhone.setState({ focusBlocks: on })} />
        <Text size="sm" muted>
          {blockRule ? "Some of your time blocks close the phone too. See the rule above." : "A time block can close the phone too. Open it on the Blocks page and switch that on."}
        </Text>
      </View>
    </Panel>
  );
}

/** Collects what is needed to find a Reels or Shorts screen that moved. */
function Report() {
  const guard = usePhoneLive((s) => s.access.guard);
  const [open, setOpen] = useState(false);
  if (guard !== "on") return null;
  return (
    <>
      <Button variant="ghost" onPress={() => setOpen(true)}>Reels or Shorts not closing?</Button>
      <Sheet open={open} onClose={() => setOpen(false)} label="Reels or Shorts not closing">
        <ReportSteps onClose={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

const REPORT_SECONDS = 10;

function ReportSteps({ onClose }: { onClose: () => void }) {
  useNow(1000);
  const [waiting, setWaiting] = useState(false);
  const report = Guard.report();
  return (
    <>
      <SheetHeader title="Reels or Shorts not closing?" onClose={onClose}>
        Instagram, YouTube and Facebook sometimes change their screens. A screen report shows what changed, so the app can be fixed.
      </SheetHeader>
      <View style={{ gap: 8 }}>
        <Text>Switch the Reels rule off first. Then tap the button below, and open Reels or Shorts within {REPORT_SECONDS} seconds. Stay there until a message says it is saved.</Text>
        <Text muted size="sm">The report lists the parts of that screen, such as the names of buttons. It has no messages, pictures or account details.</Text>
      </View>
      {report ? (
        <Button size="lg" onPress={() => void shareText("screen-report.json", report, "Share the screen report")}>Share the report</Button>
      ) : (
        <Button
          size="lg"
          disabled={waiting}
          onPress={() => {
            if (Guard.startReport(REPORT_SECONDS)) setWaiting(true);
            else toast.show({ tone: "bad", text: "Blocking is not running", detail: "Turn it on at the top of the Phone page." });
          }}
        >
          {waiting ? "Now open Reels or Shorts" : "Start"}
        </Button>
      )}
    </>
  );
}
