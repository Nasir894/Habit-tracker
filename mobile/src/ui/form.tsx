import Slider from "@react-native-community/slider";
import { useState, type ReactNode } from "react";
import { Pressable, Switch, TextInput, View, type TextInputProps } from "react-native";
import { formatDate, formatTime, weekdayOrder } from "@core/dates";
import { ICON_GROUPS } from "@core/icons";
import { weekdayName } from "@core/text";
import { HABIT_COLORS, type ClockTime, type HabitColor, type ISODate, type Weekday } from "@core/types";
import { useStore } from "@/lib/store";
import { Glyph } from "./glyph";
import { CalendarBlankIcon, CaretDownIcon, CheckIcon, ClockIcon } from "./icons";
import { Heading, Text } from "./kit";
import { Sheet, SheetHeader } from "./overlay";
import { pickDate, pickTime } from "./pick-moment";
import { FONT, useTheme } from "./theme";

/** A label, its control, and an optional hint or error. */
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  const { c } = useTheme();
  const note = error ?? hint;
  return (
    <View style={{ gap: 8 }}>
      <Text size="sm" weight="medium">{label}</Text>
      {children}
      {note && (
        <Text size="sm" color={error ? c.destructive : c.mutedForeground} accessibilityLiveRegion={error ? "polite" : "none"}>
          {note}
        </Text>
      )}
    </View>
  );
}

export function Input({ label, invalid, style, ...props }: TextInputProps & { label: string; invalid?: boolean }) {
  const { c, dark } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={c.mutedForeground}
      selectionColor={c.primary}
      cursorColor={c.primary}
      keyboardAppearance={dark ? "dark" : "light"}
      maxFontSizeMultiplier={1.5}
      {...props}
      onFocus={(e) => {
        setFocused(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        props.onBlur?.(e);
      }}
      style={[
        {
          minHeight: 46, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontFamily: FONT.regular, fontSize: 16,
          color: c.foreground, backgroundColor: c.card, borderColor: invalid ? c.destructive : focused ? c.primary : c.input,
        },
        style,
      ]}
    />
  );
}

/** Looks like an input, and opens something to choose from. */
function PickButton({ label, value, icon, onPress }: { label: string; value: string; icon: ReactNode; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 46, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 10, borderColor: c.input,
        paddingHorizontal: 12, paddingVertical: 8, backgroundColor: pressed ? c.muted : c.card,
      })}
    >
      <Text style={{ flex: 1 }} numberOfLines={1}>{value}</Text>
      {icon}
    </Pressable>
  );
}

export function TimeField({ label, value, onChange }: { label: string; value: ClockTime; onChange: (time: ClockTime) => void }) {
  const { c } = useTheme();
  return <PickButton label={label} value={formatTime(value)} icon={<ClockIcon size={19} color={c.mutedForeground} />} onPress={() => pickTime(value, onChange)} />;
}

export function DateField({ label, value, min, onChange }: { label: string; value: ISODate; min?: ISODate; onChange: (date: ISODate) => void }) {
  const { c } = useTheme();
  return (
    <PickButton
      label={label}
      value={formatDate(value, { day: "numeric", month: "short", year: "numeric" })}
      icon={<CalendarBlankIcon size={19} color={c.mutedForeground} />}
      onPress={() => pickDate(value, onChange, min)}
    />
  );
}

export function Select<T extends string | number>({
  label, value, options, onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickButton
        label={label}
        value={options.find((o) => o.value === value)?.label ?? "Choose"}
        icon={<CaretDownIcon size={16} weight="bold" color={c.mutedForeground} />}
        onPress={() => setOpen(true)}
      />
      <Sheet open={open} onClose={() => setOpen(false)} label={label}>
        <SheetHeader title={label} onClose={() => setOpen(false)} />
        <View>
          {options.map((option) => (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: option.value === value }}
              onPress={() => {
                onChange(option.value);
                setOpen(false);
              }}
              style={({ pressed }) => ({
                minHeight: 50, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 10, borderRadius: 10,
                backgroundColor: pressed ? c.muted : "transparent",
              })}
            >
              <Text style={{ flex: 1 }} weight={option.value === value ? "semibold" : "regular"}>{option.label}</Text>
              {option.value === value && <CheckIcon size={20} weight="bold" color={c.primary} />}
            </Pressable>
          ))}
        </View>
      </Sheet>
    </>
  );
}

/** A few choices next to each other. */
export function Segments<T extends string>({
  label, value, options, onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (value: T) => void;
}) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", borderRadius: 11, padding: 3, gap: 3, backgroundColor: c.secondary }}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: option.disabled }}
            disabled={option.disabled}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1, minHeight: 42, alignItems: "center", justifyContent: "center", borderRadius: 9, paddingHorizontal: 4, paddingVertical: 4,
              backgroundColor: on ? c.card : "transparent", opacity: option.disabled ? 0.45 : 1,
            }}
          >
            <Text size="sm" weight="semibold" center color={on ? c.foreground : c.mutedForeground}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SwitchRow({ label, hint, value, onChange, disabled, plain }: { label: string; hint?: string; value: boolean; onChange: (on: boolean) => void; disabled?: boolean; plain?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={[
        { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 10 },
        !plain && { borderWidth: 1, borderColor: c.input, borderRadius: 10, paddingHorizontal: 12 },
      ]}
    >
      <View style={{ flex: 1, gap: 1 }}>
        <Text weight="medium">{label}</Text>
        {hint && <Text size="sm" muted>{hint}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        trackColor={{ false: c.input, true: c.primary }}
        thumbColor="#ffffff"
      />
    </Pressable>
  );
}

export function PercentSlider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const { c } = useTheme();
  return (
    <Slider
      accessibilityLabel={label}
      minimumValue={10}
      maximumValue={100}
      step={5}
      value={value}
      onValueChange={(next) => next !== value && onChange(next)}
      minimumTrackTintColor={c.primary}
      maximumTrackTintColor={c.input}
      thumbTintColor={c.primary}
      style={{ height: 40, marginHorizontal: -6 }}
    />
  );
}

/** A square with a tick, for lists of things to pick or finish. */
export function Tick({ on, color, ink, size = 24 }: { on: boolean; color?: string; ink?: string; size?: number }) {
  const { c } = useTheme();
  const fill = color ?? c.primary;
  return (
    <View
      style={{
        width: size, height: size, borderRadius: 7, borderWidth: 2, alignItems: "center", justifyContent: "center",
        borderColor: on ? fill : c.input, backgroundColor: on ? fill : "transparent",
      }}
    >
      {on && <CheckIcon size={size * 0.62} weight="bold" color={ink ?? c.onPrimary} />}
    </View>
  );
}

export function DayPicker({ value, onChange }: { value: Weekday[]; onChange: (days: Weekday[]) => void }) {
  const { c } = useTheme();
  const weekStartsOn = useStore((s) => s.settings.weekStartsOn);
  return (
    <View style={{ flexDirection: "row", gap: 5 }}>
      {weekdayOrder(weekStartsOn).map((day) => {
        const on = value.includes(day);
        return (
          <Pressable
            key={day}
            accessibilityRole="checkbox"
            accessibilityLabel={weekdayName(day, "long")}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(on ? value.filter((d) => d !== day) : [...value, day].sort())}
            style={{
              flex: 1, height: 44, borderRadius: 9, borderWidth: 1, alignItems: "center", justifyContent: "center",
              borderColor: on ? c.primary : c.input, backgroundColor: on ? c.primary : c.card,
            }}
          >
            <Text size="sm" weight="medium" numberOfLines={1} maxFontSizeMultiplier={1.1} color={on ? c.onPrimary : c.mutedForeground}>{weekdayName(day)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ColorPicker({ value, onChange }: { value: HabitColor; onChange: (color: HabitColor) => void }) {
  const { hue, onHue } = useTheme();
  return (
    <Field label="Colour">
      <View style={{ flexDirection: "row", gap: 6 }}>
        {HABIT_COLORS.map((color) => (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={color}
            accessibilityState={{ checked: color === value }}
            onPress={() => onChange(color)}
            style={{ flex: 1, height: 42, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: hue(color) }}
          >
            {color === value && <CheckIcon size={18} weight="bold" color={onHue(color)} />}
          </Pressable>
        ))}
      </View>
    </Field>
  );
}

export function IconPicker({ value, color, onChange }: { value: string; color?: HabitColor; onChange: (icon: string) => void }) {
  const { c, hue, onHue } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Choose an icon"
        onPress={() => setOpen(true)}
        style={{ width: 74, height: 74, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: color ? hue(color) : c.rewardSoft }}
      >
        <Glyph name={value} size={34} color={color ? onHue(color) : c.rewardInk} />
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} label="Icons">
        <SheetHeader title="Choose an icon" onClose={() => setOpen(false)} />
        {ICON_GROUPS.map((group) => (
          <View key={group.name} style={{ gap: 6 }}>
            <Heading size="base">{group.name}</Heading>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {group.icons.map((name) => (
                <Pressable
                  key={name}
                  accessibilityRole="button"
                  accessibilityLabel={name.replace(/([a-z])([A-Z])/g, "$1 $2")}
                  accessibilityState={{ selected: name === value }}
                  onPress={() => {
                    onChange(name);
                    setOpen(false);
                  }}
                  style={{ width: "14.28%", height: 48, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: name === value ? c.primary : "transparent" }}
                >
                  <Glyph name={name} size={26} color={name === value ? c.onPrimary : c.foreground} />
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </Sheet>
    </>
  );
}
