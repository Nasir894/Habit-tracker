import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import { HABIT_COLORS } from "@core/types";
import type { PhoneApp } from "@/lib/guard";
import { appLabel, usePhoneLive } from "@/lib/phone-live";
import { Input, Tick } from "@/ui/form";
import { Button, Text } from "@/ui/kit";
import { Sheet, SheetHeader } from "@/ui/overlay";
import { useTheme } from "@/ui/theme";

export function AppIcon({ id, size = 40 }: { id: string; size?: number }) {
  const { hue, onHue } = useTheme();
  const apps = usePhoneLive((s) => s.apps);
  const icon = apps?.find((a) => a.id === id)?.icon;
  if (icon) return <Image source={{ uri: icon }} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />;
  const color = HABIT_COLORS[[...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % HABIT_COLORS.length];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.26, alignItems: "center", justifyContent: "center", backgroundColor: hue(color) }}>
      <Text weight="heading" color={onHue(color)} maxFontSizeMultiplier={1}>{appLabel(apps, id).charAt(0)}</Text>
    </View>
  );
}

/** A list of the phone's apps with ticks. */
export function AppPicker({
  open, onClose, title, hint, value, onChange, allow = (app) => !app.essential,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  hint?: string;
  value: string[];
  onChange: (ids: string[]) => void;
  /** Which apps can be picked. */
  allow?: (app: PhoneApp) => boolean;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={title}
      footer={<Button size="lg" onPress={onClose}>{value.length === 0 ? "Done, none picked" : `Done, ${value.length} picked`}</Button>}
    >
      <SheetHeader title={title} onClose={onClose}>{hint}</SheetHeader>
      <Picker value={value} onChange={onChange} allow={allow} />
    </Sheet>
  );
}

function Picker({ value, onChange, allow }: { value: string[]; onChange: (ids: string[]) => void; allow: (app: PhoneApp) => boolean }) {
  const { c } = useTheme();
  const apps = usePhoneLive((s) => s.apps);
  // The order is set once, so apps do not jump away while they are being ticked.
  const [first] = useState(() => new Set(value));
  const [search, setSearch] = useState("");
  const shown = (apps ?? [])
    .filter((a) => allow(a) && a.label.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)));

  return (
    <>
      <Input label="Search apps" placeholder="Search apps" value={search} onChangeText={setSearch} autoCorrect={false} />
      <View>
        {shown.map((app) => {
          const on = value.includes(app.id);
          return (
            <Pressable
              key={app.id}
              accessibilityRole="checkbox"
              accessibilityLabel={app.label}
              accessibilityState={{ checked: on }}
              onPress={() => onChange(on ? value.filter((id) => id !== app.id) : [...value, app.id])}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 13, minHeight: 56, borderRadius: 10, paddingHorizontal: 4, backgroundColor: pressed ? c.muted : "transparent" })}
            >
              <AppIcon id={app.id} />
              <Text style={{ flex: 1 }} weight="medium" numberOfLines={1}>{app.label}</Text>
              <Tick on={on} />
            </Pressable>
          );
        })}
        {shown.length === 0 && <Text muted center style={{ paddingVertical: 24 }}>{apps === null ? "Getting your apps." : "No app with that name."}</Text>}
      </View>
    </>
  );
}

/** Shows the picked apps, and opens the list to change them. */
export function AppsField({ value, onChange, title }: { value: string[]; onChange: (ids: string[]) => void; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 10 }}>
      {value.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {value.slice(0, 10).map((id) => (
            <AppIcon key={id} id={id} size={38} />
          ))}
          {value.length > 10 && <Text muted style={{ alignSelf: "center" }}>and {value.length - 10} more</Text>}
        </View>
      )}
      <Button variant="outline" onPress={() => setOpen(true)}>{value.length === 0 ? "Pick apps" : "Change apps"}</Button>
      <AppPicker open={open} onClose={() => setOpen(false)} title={title} value={value} onChange={onChange} />
    </View>
  );
}
