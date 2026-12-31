import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Guard } from "@/lib/guard";
import { usePhoneLive } from "@/lib/phone-live";
import { usePhone } from "@/lib/phone-store";
import { ArrowRightIcon, CheckIcon, DeviceMobileIcon, WarningIcon } from "@/ui/icons";
import { Button, Heading, Panel, Text } from "@/ui/kit";
import { Sheet, SheetHeader } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";

/** A line on the Today page while screen time or blocking is not running. */
export function PhoneNudge() {
  const { c } = useTheme();
  const access = usePhoneLive((s) => s.access);
  const hasRules = usePhone((s) => s.rules.some((r) => r.on));
  const broken = hasRules && access.guard !== "on";
  if (!broken && (access.usage || access.guard === "on")) return null;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.navigate("/phone")}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: c.secondary, opacity: pressed ? 0.8 : 1 })}
    >
      {broken ? <WarningIcon size={24} weight="fill" color={c.destructive} /> : <DeviceMobileIcon size={24} weight="duotone" color={c.primary} />}
      <Text weight="semibold" style={{ flex: 1 }}>{broken ? "Blocking is off, so your rules do nothing" : "Turn on screen time and blocking"}</Text>
      <ArrowRightIcon size={20} weight="bold" color={c.foreground} />
    </Pressable>
  );
}

/** What the phone still has to allow. Nothing is shown once all of it is on. */
export function PhoneSetup() {
  const { c } = useTheme();
  const { usage, guard, battery } = usePhoneLive((s) => s.access);
  const [help, setHelp] = useState(false);
  if (usage && guard === "on" && battery) return null;

  const steps: { title: string; text: string; done: boolean; action: string; open: () => void }[] = [
    {
      title: "Screen time", done: usage, action: "Turn on", open: () => Guard.openSettings("usage"),
      text: "Find Habits 2027 in the list and allow usage access.",
    },
    {
      title: "Blocking", done: guard === "on", action: guard === "stuck" ? "Fix it" : "Turn on", open: () => setHelp(true),
      text: guard === "stuck" ? "It is switched on, but your phone stopped it. Switch it off and on again." : "Lets the app see which app is open, so it can close it.",
    },
    {
      title: "Keep running", done: battery, action: "Allow", open: () => Guard.openSettings("battery"),
      text: "So your phone does not stop the blocker to save battery.",
    },
  ];
  return (
    <Panel title="Set up your phone">
      <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 14 }}>
        {steps.map((step) => (
          <View key={step.title} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text weight="semibold">{step.title}</Text>
              <Text size="sm" muted>{step.done ? "On" : step.text}</Text>
            </View>
            {step.done ? (
              <CheckIcon size={22} weight="bold" color={c.primary} />
            ) : (
              <Button size="sm" onPress={step.open} accessibilityLabel={`${step.action}: ${step.title}`}>{step.action}</Button>
            )}
          </View>
        ))}
        <Text size="sm" muted>What it sees stays on this phone.</Text>
      </View>
      <Sheet open={help} onClose={() => setHelp(false)} label="Turn on blocking">
        <GuardHelp stuck={guard === "stuck"} onClose={() => setHelp(false)} />
      </Sheet>
    </Panel>
  );
}

function GuardHelp({ stuck, onClose }: { stuck: boolean; onClose: () => void }) {
  const open = (page: "guard" | "app") => {
    onClose();
    Guard.openSettings(page);
  };
  return (
    <>
      <SheetHeader title={stuck ? "Restart blocking" : "Turn on blocking"} onClose={onClose}>
        This uses Android&apos;s accessibility setting, because no other setting lets an app close Reels or Shorts.
      </SheetHeader>
      <View style={{ gap: 10 }}>
        <Text>Open Accessibility, then Installed apps or Downloaded apps, then App and Reels blocker.</Text>
        <Text>{stuck ? "Switch it off, wait a moment, and switch it on again." : "Switch it on, and allow it."}</Text>
        <Button size="lg" onPress={() => open("guard")}>Open Accessibility</Button>
      </View>
      {!stuck && (
        <View style={{ gap: 10 }}>
          <Heading size="base">Is the switch grey, or does it say &quot;Restricted setting&quot;?</Heading>
          <Text>
            Android asks for one more step for apps that did not come from a store. Try the switch once, then open the app info, tap the three dots at the
            top right, and choose Allow restricted settings. After that the switch works.
          </Text>
          <Button variant="outline" onPress={() => open("app")}>Open app info</Button>
        </View>
      )}
    </>
  );
}
