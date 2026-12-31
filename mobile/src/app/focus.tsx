import { useState } from "react";
import { View } from "react-native";
import { blockMinutes, blocksOn, MAX_FOCUS } from "@core/blocks";
import { formatDuration, formatTime } from "@core/dates";
import type { FocusSession, ISODate } from "@core/types";
import { useNow, useToday } from "@/lib/hooks";
import { usePhoneLive } from "@/lib/phone-live";
import { usePhone } from "@/lib/phone-store";
import { useStore } from "@/lib/store";
import { LengthPicker } from "@/parts/rule-form";
import { Field, Input, SwitchRow } from "@/ui/form";
import { Glyph } from "@/ui/glyph";
import { PlayIcon } from "@/ui/icons";
import { Button, Card, Heading, Panel, Screen, Text } from "@/ui/kit";
import { useTheme } from "@/ui/theme";

const LENGTHS = [15, 25, 45, 60, 90, 120];

export default function FocusPage() {
  const focus = useStore((s) => s.focus);
  const today = useToday();
  return <Screen back="More" title={focus ? undefined : "Focus"} subtitle={<Done today={today} />}>{focus ? <Running focus={focus} /> : <Setup today={today} />}</Screen>;
}

function Done({ today }: { today: ISODate }) {
  const doneToday = useStore((s) => s.focusMinutes[today]) ?? 0;
  return `Put the phone down for a while. ${doneToday > 0 ? `${formatDuration(doneToday)} done today.` : "Each minute fills one square."}`;
}

function Setup({ today }: { today: ISODate }) {
  const { hueInk } = useTheme();
  const startFocus = useStore((s) => s.startFocus);
  const kept = useStore((s) => s.keptBlocks[today]) ?? [];
  const blocks = blocksOn(useStore((s) => s.blocks), today).filter((b) => !kept.includes(b.id) && blockMinutes(b) <= MAX_FOCUS);
  const focusBlocks = usePhone((s) => s.focusBlocks);
  const guard = usePhoneLive((s) => s.access.guard);
  const [minutes, setMinutes] = useState(25);
  const [title, setTitle] = useState("");
  const start = (name: string, length: number, blockId?: string) =>
    startFocus({ title: name, minutes: length, endsAt: Date.now() + length * 60_000, blockId, date: today });

  return (
    <View style={{ gap: 18 }}>
      <Card style={{ padding: 16, gap: 20 }}>
        <Field label="How long"><LengthPicker value={minutes} onChange={setMinutes} options={LENGTHS} /></Field>
        <Field label="What for (optional)">
          <Input label="What for" value={title} maxLength={80} placeholder="Study, family dinner, rest" onChangeText={setTitle} />
        </Field>
        <SwitchRow
          label="Block the phone until it is done"
          hint={guard === "on" ? "Calls and the apps you allow stay open." : "Works once blocking is on. Set it up on the Phone page."}
          value={focusBlocks}
          onChange={(on) => usePhone.setState({ focusBlocks: on })}
        />
        <Button size="lg" icon={PlayIcon} onPress={() => start(title.trim() || "No phone", minutes)}>{`Start ${formatDuration(minutes)}`}</Button>
      </Card>

      {blocks.length > 0 && (
        <Panel title="From today's blocks">
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            {blocks.map((block) => (
              <View key={block.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 7 }}>
                <Glyph name={block.icon} size={26} color={hueInk(block.color)} />
                <View style={{ flex: 1 }}>
                  <Text weight="medium" numberOfLines={1}>{block.title}</Text>
                  <Text size="sm" muted>{formatTime(block.start)}, {formatDuration(blockMinutes(block))}</Text>
                </View>
                <Button size="sm" variant="secondary" accessibilityLabel={`Start ${block.title}`} onPress={() => start(block.title, blockMinutes(block), block.id)}>Start</Button>
              </View>
            ))}
          </View>
        </Panel>
      )}
    </View>
  );
}

function Running({ focus }: { focus: FocusSession }) {
  const { c } = useTheme();
  const endFocus = useStore((s) => s.endFocus);
  const blocking = usePhone((s) => s.focusBlocks);
  const guard = usePhoneLive((s) => s.access.guard);
  const now = useNow(1000).getTime();
  const seconds = Math.max(0, Math.ceil((focus.endsAt - now) / 1000));
  const done = focus.minutes - seconds / 60;

  // Long blocks would need hundreds of squares, so one square stands for more minutes.
  const perSquare = Math.max(1, Math.ceil(focus.minutes / 120));
  const squares = Math.ceil(focus.minutes / perSquare);

  return (
    <View style={{ alignItems: "center", paddingTop: 40 }}>
      <Heading size="xl" color={c.mutedForeground} center>{focus.title}</Heading>
      <Text weight="heading" center accessibilityRole="timer" maxFontSizeMultiplier={1.1} style={{ fontSize: 76, lineHeight: 88, fontVariant: ["tabular-nums"] }}>
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </Text>
      <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, maxWidth: 310, marginTop: 26 }}>
        {Array.from({ length: squares }, (_, i) => (
          <View key={i} style={{ width: 20, height: 20, borderRadius: 5, overflow: "hidden", backgroundColor: c.levels[0] }}>
            <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${Math.min(1, Math.max(0, done / perSquare - i)) * 100}%`, backgroundColor: c.primary }} />
          </View>
        ))}
      </View>
      <Text muted center style={{ marginTop: 28, maxWidth: 320 }}>
        {blocking && guard === "on"
          ? "Your phone is blocked until the time is over. Calls and the apps you allow still work."
          : "You can lock your phone or close this app. The time keeps running."}
      </Text>
      <Button variant="ghost" style={{ marginTop: 12 }} onPress={() => endFocus(false)}>Stop without saving</Button>
    </View>
  );
}
