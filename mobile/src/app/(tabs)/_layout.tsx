import { Tabs } from "expo-router/js-tabs";
import type { Icon } from "phosphor-react-native";
import { createElement } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { showDay } from "@/lib/view";
import { useRewardViews, useToday } from "@/lib/hooks";
import { CalendarBlankIcon, DeviceMobileIcon, DotsThreeIcon, ListChecksIcon, SunHorizonIcon } from "@/ui/icons";
import { FONT, useTheme } from "@/ui/theme";

const TABS: { name: string; title: string; icon: Icon }[] = [
  { name: "index", title: "Today", icon: SunHorizonIcon },
  { name: "phone", title: "Phone", icon: DeviceMobileIcon },
  { name: "habits", title: "Habits", icon: ListChecksIcon },
  { name: "blocks", title: "Blocks", icon: CalendarBlankIcon },
  { name: "more", title: "More", icon: DotsThreeIcon },
];

export default function TabsLayout() {
  const { c } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const hasReward = useRewardViews(useToday()).some((v) => v.ready.length > 0);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.mutedForeground,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border, elevation: 0, height: 64 + bottom, paddingTop: 5 },
        tabBarLabelStyle: { fontFamily: FONT.medium, fontSize: 12, lineHeight: 16 },
        tabBarAllowFontScaling: false,
        sceneStyle: { backgroundColor: c.background },
      }}
    >
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => createElement(icon, { size: 25, color: String(color), weight: name === "more" ? "bold" : focused ? "fill" : "regular" }),
            tabBarBadge: name === "more" && hasReward ? "" : undefined,
            tabBarBadgeStyle: { backgroundColor: c.reward, minWidth: 10, maxHeight: 10, borderRadius: 5 },
          }}
          listeners={name === "index" ? { tabPress: () => showDay(null) } : undefined}
        />
      ))}
    </Tabs>
  );
}
