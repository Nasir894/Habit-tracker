import { useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { type BlockDraft, newBlock } from "@core/blocks";
import { addDays, clockOf, dayOf, eachDay, formatDate, periodOf, toMinutes } from "@core/dates";
import type { ISODate } from "@core/types";
import { useNow, useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { BlockDay } from "@/parts/block-day";
import { BlockSheet } from "@/parts/block-form";
import { CaretLeftIcon, CaretRightIcon, PlusIcon } from "@/ui/icons";
import { Button, Heading, Text } from "@/ui/kit";
import { useTheme } from "@/ui/theme";

export default function BlocksPage() {
  const { c } = useTheme();
  const { top } = useSafeAreaInsets();
  const today = useToday();
  const now = useNow();
  const blocks = useStore((s) => s.blocks);
  const kept = useStore((s) => s.keptBlocks);
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  const [picked, setPicked] = useState<ISODate | null>(null);
  const [draft, setDraft] = useState<BlockDraft | null>(null);

  const date = picked ?? today;
  const week = periodOf(date, "week", weekStartsOn);

  // Not a scrolling page: the calendar takes the space that is left and scrolls on its own.
  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: top + 14, paddingHorizontal: 16, paddingBottom: 14, width: "100%", maxWidth: 640, alignSelf: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Heading size="3xl" style={{ flex: 1 }}>Time blocks</Heading>
        <Button icon={PlusIcon} onPress={() => setDraft(newBlock(date))}>New block</Button>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", marginVertical: 8 }}>
        <Button icon={CaretLeftIcon} variant="ghost" accessibilityLabel="Week before" onPress={() => setPicked(addDays(date, -7))} />
        <Text weight="semibold" center style={{ flex: 1 }}>
          {formatDate(week.start, { day: "numeric", month: "short" })} to {formatDate(week.end, { day: "numeric", month: "short", year: "numeric" })}
        </Text>
        {date !== today && <Button size="sm" variant="ghost" onPress={() => setPicked(null)}>Today</Button>}
        <Button icon={CaretRightIcon} variant="ghost" accessibilityLabel="Week after" onPress={() => setPicked(addDays(date, 7))} />
      </View>
      <View style={{ flexDirection: "row", gap: 4, marginBottom: 12 }}>
        {eachDay(week.start, week.end).map((day) => {
          const on = day === date;
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={formatDate(day, { weekday: "long", day: "numeric", month: "long" })}
              onPress={() => setPicked(day)}
              style={{ flex: 1, minHeight: 56, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.primary : c.card, borderWidth: 1, borderColor: on ? c.primary : day === today ? c.mutedForeground : c.card }}
            >
              <Text size="xs" color={on ? c.onPrimary : c.mutedForeground} maxFontSizeMultiplier={1.1}>{formatDate(day, { weekday: "short" })}</Text>
              <Text size="lg" weight="heading" color={on ? c.onPrimary : c.foreground} maxFontSizeMultiplier={1.1}>{Number(day.slice(8))}</Text>
            </Pressable>
          );
        })}
      </View>
      <BlockDay
        date={date}
        blocks={blocks}
        kept={kept}
        now={dayOf(now) === date ? toMinutes(clockOf(now)) : null}
        onAdd={(start, end) => setDraft(newBlock(date, start, end))}
        onEdit={setDraft}
      />
      <BlockSheet draft={draft} onClose={() => setDraft(null)} />
    </View>
  );
}
