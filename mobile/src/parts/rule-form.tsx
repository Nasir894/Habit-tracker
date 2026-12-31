import { useState } from "react";
import { Pressable, View } from "react-native";
import { formatDuration, formatTime } from "@core/dates";
import { EVERY_DAY } from "@core/presets";
import { FEEDS, NOW_LENGTHS, ruleProblem, type Rule, type RuleTarget, type RuleWhen } from "@/core/phone";
import { newId } from "@/lib/id";
import { usePhone } from "@/lib/phone-store";
import { useStore } from "@/lib/store";
import { DayPicker, Field, Input, Segments, Select, SwitchRow, Tick, TimeField } from "@/ui/form";
import { Glyph } from "@/ui/glyph";
import { FacebookLogoIcon } from "@/ui/icons";
import { Button, Text } from "@/ui/kit";
import { Sheet, SheetFooter, SheetHeader } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";
import { AppsField } from "./app-picker";

/** Where the form starts: a saved rule, or an idea such as "TikTok, with a daily limit". */
export type RuleDraft = Partial<Rule> & { now?: boolean };

export function RuleSheet({ draft, onClose }: { draft: RuleDraft | null; onClose: () => void }) {
  return (
    <Sheet open={draft !== null} onClose={onClose} label="Blocking">
      {draft && <RuleForm draft={draft} onDone={onClose} />}
    </Sheet>
  );
}

const TARGETS: { value: RuleTarget; label: string }[] = [
  { value: "apps", label: "Some apps" }, { value: "feeds", label: "Reels, Shorts" }, { value: "phone", label: "Whole phone" },
];
const TARGET_HINTS: Record<RuleTarget, string> = {
  apps: "The apps you pick close as soon as they open.",
  feeds: "Only Reels and Shorts close. Chats and normal videos stay open.",
  phone: "Everything closes except calls, Settings and the apps you allow.",
};
type WhenType = Exclude<RuleWhen["type"], "until">;
const WHENS: { value: WhenType; label: string }[] = [
  { value: "limit", label: "After a daily limit" }, { value: "hours", label: "At set hours" },
  { value: "blocks", label: "During my time blocks" }, { value: "always", label: "All the time" },
];

function RuleForm({ draft, onDone }: { draft: RuleDraft; onDone: () => void }) {
  const { saveRule, deleteRule } = usePhone.getState();
  const blocks = useStore((s) => s.blocks);
  const now = draft.now ?? false;
  const start = draft.when;
  const [target, setTarget] = useState<RuleTarget>(draft.target ?? "apps");
  const [apps, setApps] = useState(draft.target === "apps" ? (draft.items ?? []) : []);
  const [feeds, setFeeds] = useState<string[]>(draft.target === "feeds" && draft.items ? draft.items : FEEDS.map((f) => f.id));
  const [type, setType] = useState<WhenType>(start && start.type !== "until" ? start.type : "limit");
  const [minutes, setMinutes] = useState(start?.type === "limit" ? String(start.minutes) : "30");
  const [hours, setHours] = useState(start?.type === "hours" ? start : { type: "hours" as const, start: "23:30", end: "06:00", days: EVERY_DAY });
  const [blockIds, setBlockIds] = useState(start?.type === "blocks" ? start.ids : []);
  const [length, setLength] = useState(60);
  const [strict, setStrict] = useState(draft.strict ?? false);
  const [tried, setTried] = useState(false);

  const when: RuleWhen = now
    ? { type: "until", at: 0 }
    : type === "limit" ? { type, minutes: Number(minutes) } : type === "hours" ? hours : type === "blocks" ? { type, ids: blockIds.filter((id) => blocks.some((b) => b.id === id)) } : { type };
  const rule = { target, items: target === "apps" ? apps : target === "feeds" ? feeds : [], when };
  const problem = ruleProblem(rule);

  const save = () => {
    setTried(true);
    if (problem) return;
    saveRule({ ...rule, id: draft.id ?? newId(), on: true, strict, when: now ? { type: "until", at: Date.now() + length * 60_000 } : when });
    onDone();
  };

  return (
    <>
      <SheetHeader title={now ? "Block now" : draft.id ? "Edit rule" : "New rule"} onClose={onDone} />

      <Field label="What to block" hint={TARGET_HINTS[target]}>
        <Segments label="What to block" value={target} onChange={setTarget} options={TARGETS} />
      </Field>
      {target === "apps" && <AppsField title="Apps to block" value={apps} onChange={setApps} />}
      {target === "feeds" && <FeedPicker value={feeds} onChange={setFeeds} />}

      {now ? (
        <Field label="For how long" hint={`Ends at ${endTime(length)}.`}>
          <LengthPicker value={length} onChange={setLength} />
        </Field>
      ) : (
        <>
          <Field label="When">
            <Select label="When" value={type} onChange={setType} options={WHENS} />
          </Field>
          {type === "limit" && (
            <Field label="Minutes a day" hint={target === "phone" ? "All apps together. After that the whole phone closes until the day ends." : "All of them together. After that they close until the day ends."}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Input label="Minutes a day" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} style={{ width: 90 }} />
                {["15", "30", "60"].map((m) => (
                  <Button key={m} style={{ flex: 1 }} variant={m === minutes ? "default" : "outline"} onPress={() => setMinutes(m)}>{formatDuration(Number(m))}</Button>
                ))}
              </View>
            </Field>
          )}
          {type === "hours" && (
            <>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Field label="From"><TimeField label="From" value={hours.start} onChange={(value) => setHours({ ...hours, start: value })} /></Field>
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="To"><TimeField label="To" value={hours.end} onChange={(value) => setHours({ ...hours, end: value })} /></Field>
                </View>
              </View>
              <Field label="Days" hint={hours.end <= hours.start ? "It runs past midnight, into the next morning." : undefined}>
                <DayPicker value={hours.days} onChange={(days) => setHours({ ...hours, days })} />
              </Field>
            </>
          )}
          {type === "blocks" && <BlockPicker value={blockIds} onChange={setBlockIds} />}
        </>
      )}

      <SwitchRow
        label="Strict"
        hint={
          now || type !== "always"
            ? "No 5 minute breaks, and you cannot change it while it is blocking."
            : "No 5 minute breaks. You can still switch the rule off here."
        }
        value={strict}
        onChange={setStrict}
      />

      {tried && problem && <ErrorText>{problem}</ErrorText>}
      <SheetFooter
        save={now ? `Block for ${formatDuration(length)}` : draft.id ? "Save changes" : "Add rule"}
        onSave={save}
        remove={draft.id && "Delete rule"}
        onRemove={() => {
          deleteRule(draft.id!);
          onDone();
        }}
      />
    </>
  );
}

function ErrorText({ children }: { children: string }) {
  const { c } = useTheme();
  return <Text size="sm" color={c.destructive} accessibilityLiveRegion="polite">{children}</Text>;
}

function endTime(minutes: number): string {
  const end = new Date(Date.now() + minutes * 60_000);
  return formatTime(`${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`);
}

export function LengthPicker({ value, onChange, options = NOW_LENGTHS }: { value: number; onChange: (minutes: number) => void; options?: number[] }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((minutes) => {
        const on = minutes === value;
        return (
          <Pressable
            key={minutes}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(minutes)}
            style={{
              flexGrow: 1, flexBasis: "30%", minHeight: 54, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center",
              borderColor: on ? c.primary : c.input, backgroundColor: on ? c.primary : c.card,
            }}
          >
            <Text size="lg" weight="heading" color={on ? c.onPrimary : c.foreground}>{formatDuration(minutes)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function FeedPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { c } = useTheme();
  return (
    <View>
      {FEEDS.map((feed) => {
        const on = value.includes(feed.id);
        return (
          <Pressable
            key={feed.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={feed.name}
            onPress={() => onChange(on ? value.filter((id) => id !== feed.id) : [...value, feed.id])}
            style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 50 }}
          >
            {feed.icon === "FacebookLogo" ? <FacebookLogoIcon size={26} weight="duotone" color={c.foreground} /> : <Glyph name={feed.icon} size={26} color={c.foreground} />}
            <Text style={{ flex: 1 }} weight="medium">{feed.name}</Text>
            <Tick on={on} />
          </Pressable>
        );
      })}
    </View>
  );
}

function BlockPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { hueInk } = useTheme();
  const blocks = useStore((s) => s.blocks);
  if (blocks.length === 0) return <Text muted>You have no time blocks yet. Add one on the Blocks page first.</Text>;
  return (
    <View>
      {blocks.map((block) => {
        const on = value.includes(block.id);
        return (
          <Pressable
            key={block.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={block.title}
            onPress={() => onChange(on ? value.filter((id) => id !== block.id) : [...value, block.id])}
            style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54 }}
          >
            <Glyph name={block.icon} size={26} color={hueInk(block.color)} />
            <View style={{ flex: 1 }}>
              <Text weight="medium">{block.title}</Text>
              <Text size="sm" muted>{formatTime(block.start)} to {formatTime(block.end)}</Text>
            </View>
            <Tick on={on} />
          </Pressable>
        );
      })}
    </View>
  );
}
