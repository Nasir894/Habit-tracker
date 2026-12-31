import { useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { daySegments } from "@core/blocks";
import { formatTime, fromMinutes } from "@core/dates";
import type { Block, ISODate } from "@core/types";
import { CheckIcon } from "@/ui/icons";
import { Text } from "@/ui/kit";
import { tapPoint } from "@/ui/point";
import { useTheme } from "@/ui/theme";

const HOUR = 50;
const SNAP = 30;

/** One day as a calendar. Tap a free spot to add a block, or a block to change it. */
export function BlockDay({
  date, blocks, kept, now, onAdd, onEdit,
}: {
  date: ISODate;
  blocks: Block[];
  kept: Record<ISODate, string[]>;
  /** Minutes since midnight, or null when this is not the current calendar day. */
  now: number | null;
  onAdd: (start: string, end: string) => void;
  onEdit: (block: Block) => void;
}) {
  const { c, hue, wash } = useTheme();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const opened = useRef(false);
  return (
    <ScrollView
      ref={scroller}
      nestedScrollEnabled
      // Open on the morning rather than at midnight.
      onContentSizeChange={() => {
        if (!opened.current) scroller.current?.scrollTo({ y: 6.5 * HOUR, animated: false });
        opened.current = true;
      }}
      style={{ flex: 1, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.card }}
      contentContainerStyle={{ height: 24 * HOUR, flexDirection: "row" }}
    >
      <View style={{ width: 58 }} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 23 }, (_, i) => (
          <Text key={i} size="xs" muted maxFontSizeMultiplier={1.1} style={{ position: "absolute", right: 8, top: (i + 1) * HOUR - 8 }}>
            {formatTime(fromMinutes((i + 1) * 60)).replace(":00", "")}
          </Text>
        ))}
      </View>
      <View style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: c.border }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Free time. Tap to add a block."
          onPress={(e) => {
            const at = Math.min(1440 - SNAP, Math.max(0, Math.floor((tapPoint(e).y / HOUR) * (60 / SNAP)) * SNAP));
            onAdd(fromMinutes(at), fromMinutes(Math.min(at + 60, 1440)));
          }}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        >
          <View style={{ pointerEvents: "none" }}>
            {Array.from({ length: 24 }, (_, i) => (
              <View key={i} style={{ height: HOUR, borderBottomWidth: 1, borderBottomColor: c.border }} />
            ))}
          </View>
        </Pressable>
        {daySegments(blocks, date).map((s) => {
          const isKept = kept[s.date]?.includes(s.block.id);
          const height = Math.max(22, ((s.to - s.from) / 60) * HOUR - 3);
          return (
            <Pressable
              key={`${s.block.id}-${s.date}`}
              accessibilityRole="button"
              accessibilityLabel={`${s.block.title}, ${formatTime(s.block.start)} to ${formatTime(s.block.end)}${isKept ? ", kept" : ""}. Edit`}
              onPress={() => onEdit(s.block)}
              style={({ pressed }) => ({
                position: "absolute", top: (s.from / 60) * HOUR + 1, height, left: `${(s.lane / s.lanes) * 100}%`, width: `${100 / s.lanes}%`,
                paddingHorizontal: 3, opacity: pressed ? 0.7 : 1,
              })}
            >
              <View style={{ flex: 1, borderRadius: 7, borderLeftWidth: 4, borderLeftColor: hue(s.block.color), backgroundColor: wash(s.block.color, 0.2), paddingHorizontal: 9, paddingTop: height > 30 ? 6 : 2, overflow: "hidden" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  {isKept && <CheckIcon size={13} weight="bold" color={c.foreground} />}
                  <Text size="sm" weight="semibold" numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ flexShrink: 1 }}>{s.block.title}</Text>
                </View>
                {height > 44 && <Text size="xs" muted maxFontSizeMultiplier={1.15}>{formatTime(s.block.start)} to {formatTime(s.block.end)}</Text>}
              </View>
            </Pressable>
          );
        })}
        {now !== null && (
          <View style={{ position: "absolute", left: 0, right: 0, top: (now / 60) * HOUR, height: 2, backgroundColor: c.destructive, pointerEvents: "none" }}>
            <View style={{ position: "absolute", left: -5, top: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: c.destructive }} />
          </View>
        )}
      </View>
    </ScrollView>
  );
}
