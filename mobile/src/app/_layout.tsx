import { Stack } from "expo-router/stack";
import { StatusBar } from "expo-status-bar";
import { setBackgroundColorAsync } from "expo-system-ui";
import { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { shareText } from "@/lib/files";
import { useAppFonts } from "@/lib/fonts";
import { Guard } from "@/lib/guard";
import { DAMAGED, useStore } from "@/lib/store";
import { Watchers } from "@/parts/watchers";
import { Welcome } from "@/parts/welcome";
import { Button, Text } from "@/ui/kit";
import { OverlayHost } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";

export default function RootLayout() {
  const { c, dark } = useTheme();
  const ready = useStore((s) => s.ready);
  const fonts = useAppFonts();
  useEffect(() => {
    void setBackgroundColorAsync(c.background);
  }, [c.background]);

  if (!fonts) return null;
  return (
    <SafeAreaProvider style={{ backgroundColor: c.background }}>
      <StatusBar style={dark ? "light" : "dark"} />
      <DamagedDataNotice />
      {ready ? (
        <>
          <Watchers />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background }, animation: "slide_from_right" }} />
        </>
      ) : (
        <Welcome />
      )}
      <OverlayHost />
    </SafeAreaProvider>
  );
}

function DamagedDataNotice() {
  const { c } = useTheme();
  const { top } = useSafeAreaInsets();
  const loadFailed = useStore((s) => s.loadFailed);
  if (!loadFailed) return null;
  return (
    <View accessibilityRole="alert" style={{ backgroundColor: c.rewardSoft, paddingTop: top + 12, paddingHorizontal: 16, paddingBottom: 12, gap: 10 }}>
      <Text size="sm" color={c.rewardInk}>
        Your saved habits could not be read, so the app started empty. The old data is still kept on this phone.
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button size="sm" variant="outline" onPress={() => void shareText("habit-tracker-old-data.json", Guard.load(DAMAGED) ?? "", "Save the old data")}>
          Save old data
        </Button>
        <Button size="sm" variant="ghost" onPress={() => useStore.setState({ loadFailed: false })}>Close</Button>
      </View>
    </View>
  );
}
