import { router } from "expo-router";
import type { Icon } from "phosphor-react-native";
import { createElement } from "react";
import { Pressable, View } from "react-native";
import { useRewardViews, useToday } from "@/lib/hooks";
import { CaretRightIcon, FlagIcon, GearIcon, GiftIcon, GridNineIcon, TimerIcon, UsersThreeIcon } from "@/ui/icons";
import { Card, Rows, Screen, Text } from "@/ui/kit";
import { ON_REWARD, useTheme } from "@/ui/theme";

const PAGES: { href: "/focus" | "/goals" | "/rewards" | "/groups" | "/year" | "/settings"; label: string; about: string; icon: Icon }[] = [
  { href: "/focus", label: "Focus", about: "A timer for time without your phone", icon: TimerIcon },
  { href: "/goals", label: "Goals", about: "Bigger things to reach this year", icon: FlagIcon },
  { href: "/rewards", label: "Rewards", about: "What you get for keeping your habits", icon: GiftIcon },
  { href: "/groups", label: "Groups", about: "Compare with friends", icon: UsersThreeIcon },
  { href: "/year", label: "Year", about: "Every day of the year at a glance", icon: GridNineIcon },
  { href: "/settings", label: "Settings", about: "Appearance, your day and backups", icon: GearIcon },
];

export default function MorePage() {
  const { c } = useTheme();
  const ready = useRewardViews(useToday()).reduce((n, v) => n + v.ready.length, 0);
  return (
    <Screen title="More">
      <Card>
        <Rows>
          {PAGES.map(({ href, label, about, icon }) => (
            <Pressable
              key={href}
              accessibilityRole="link"
              onPress={() => router.push(href)}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 13, backgroundColor: pressed ? c.muted : "transparent" })}
            >
              {createElement(icon, { size: 28, weight: "duotone", color: c.primary })}
              <View style={{ flex: 1 }}>
                <Text weight="semibold">{label}</Text>
                <Text size="sm" muted>{about}</Text>
              </View>
              {href === "/rewards" && ready > 0 && (
                <View style={{ borderRadius: 8, backgroundColor: c.reward, paddingHorizontal: 9, paddingVertical: 3 }}>
                  <Text size="sm" weight="semibold" color={ON_REWARD}>{ready} to claim</Text>
                </View>
              )}
              <CaretRightIcon size={18} weight="bold" color={c.mutedForeground} />
            </Pressable>
          ))}
        </Rows>
      </Card>
    </Screen>
  );
}
