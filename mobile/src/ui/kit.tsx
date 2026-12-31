import type { Icon } from "phosphor-react-native";
import { createElement, type ReactNode } from "react";
import {
  KeyboardAvoidingView, Pressable, Text as NativeText, ScrollView, View,
  type AccessibilityProps, type StyleProp, type TextProps, type ViewProps, type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ArrowLeftIcon } from "./icons";
import { FONT, ON_REWARD, useTheme } from "./theme";

const SIZES = {
  xs: [12, 16], sm: [14, 20], base: [16, 23], lg: [18, 25], xl: [20, 27], "2xl": [24, 30], "3xl": [30, 36], "5xl": [48, 52],
} as const;

export function Text({
  size = "base", weight = "regular", muted, center, color, style, ...props
}: TextProps & {
  size?: keyof typeof SIZES;
  weight?: keyof typeof FONT;
  muted?: boolean;
  center?: boolean;
  color?: string;
}) {
  const { c } = useTheme();
  const [fontSize, lineHeight] = SIZES[size];
  return (
    <NativeText
      maxFontSizeMultiplier={1.5}
      style={[
        { fontFamily: FONT[weight], fontSize, lineHeight, color: color ?? (muted ? c.mutedForeground : c.foreground) },
        center && { textAlign: "center" },
        style,
      ]}
      {...props}
    />
  );
}

export function Heading({ size = "lg", ...props }: Parameters<typeof Text>[0]) {
  return <Text accessibilityRole="header" weight="heading" size={size} {...props} />;
}

type Variant = "default" | "outline" | "secondary" | "ghost" | "danger" | "reward";

export function Button({
  children, icon, variant = "default", size = "md", disabled, onPress, style, ...props
}: {
  /** The label. Leave it out for a button with only an icon, and give an accessibilityLabel instead. */
  children?: string;
  icon?: Icon;
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
} & AccessibilityProps) {
  const { c } = useTheme();
  const ink = {
    default: c.onPrimary, outline: c.foreground, secondary: c.foreground, ghost: c.foreground, danger: c.destructive, reward: ON_REWARD,
  }[variant];
  const fill = { default: c.primary, outline: c.card, secondary: c.secondary, ghost: "transparent", danger: "transparent", reward: c.reward }[variant];
  const height = { sm: 38, md: 46, lg: 52 }[size];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={size === "sm" ? 5 : 0}
      style={({ pressed }) => [
        {
          minHeight: height, minWidth: height, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7,
          paddingHorizontal: children ? { sm: 13, md: 16, lg: 22 }[size] : 0, paddingVertical: 4, borderRadius: 10, backgroundColor: fill,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
        variant === "outline" && { borderWidth: 1, borderColor: c.input },
        style,
      ]}
      {...props}
    >
      {icon && createElement(icon, { size: size === "sm" ? 17 : 20, color: ink, weight: "bold" })}
      {children && (
        <Text weight="semibold" size={size === "lg" ? "base" : "sm"} color={ink} center style={{ flexShrink: 1 }}>
          {children}
        </Text>
      )}
    </Pressable>
  );
}

export function Card({ style, ...props }: ViewProps) {
  const { c } = useTheme();
  return <View style={[{ backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: 16, overflow: "hidden" }, style]} {...props} />;
}

/** A card with a title, and something small at the end of that line. */
export function Panel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <View style={{ minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 16, paddingTop: 8 }}>
        <Heading style={{ flexShrink: 1 }}>{title}</Heading>
        {aside}
      </View>
      {children}
    </Card>
  );
}

/** Children with a thin line between each two of them. */
export function Rows({ children }: { children: ReactNode[] }) {
  const { c } = useTheme();
  return children.filter(Boolean).map((child, i) => (
    <View key={i} style={i > 0 && { borderTopWidth: 1, borderTopColor: c.border }}>
      {child}
    </View>
  ));
}

export function Meter({ share, color, track, mark, height = 10 }: { share: number; color: string; track: string; mark?: number; height?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track }}>
      <View style={{ height, borderRadius: height / 2, backgroundColor: color, width: `${Math.min(1, Math.max(0, share)) * 100}%` }} />
      {mark !== undefined && (
        <View style={{ position: "absolute", top: -4, bottom: -4, left: `${mark * 100}%`, width: 2, marginLeft: -1, borderRadius: 1, backgroundColor: c.foreground }} />
      )}
    </View>
  );
}

export function Empty({ title, children, action }: { title: string; children: string; action?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: "center", borderWidth: 1, borderStyle: "dashed", borderColor: c.input, borderRadius: 16, paddingHorizontal: 24, paddingVertical: 44, gap: 6 }}>
      <Heading size="xl" center>{title}</Heading>
      <Text muted center>{children}</Text>
      {action && <View style={{ marginTop: 14 }}>{action}</View>}
    </View>
  );
}

/** A page that scrolls, with its title. */
export function Screen({
  title, subtitle, action, back, children,
}: {
  title?: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  /** Shows a way back, for pages that are not in the tab bar. */
  back?: string;
  children: ReactNode;
}) {
  const { c } = useTheme();
  const { top } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: top + 14, paddingBottom: 36, width: "100%", maxWidth: 640, alignSelf: "center" }}
      >
        {back && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Back to ${back}`}
            hitSlop={10}
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
            style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginBottom: 12, paddingVertical: 4 }}
          >
            <ArrowLeftIcon size={18} weight="bold" color={c.mutedForeground} />
            <Text size="sm" weight="medium" muted>{back}</Text>
          </Pressable>
        )}
        {title && (
          <View style={{ marginBottom: 18, gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <Heading size="3xl" style={{ flex: 1 }}>{title}</Heading>
              {action}
            </View>
            {subtitle && <Text muted style={{ marginTop: -8 }}>{subtitle}</Text>}
          </View>
        )}
        {children}
      </ScrollView>
      {/* Keeps the clock and battery readable while the page scrolls under them. */}
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: top, backgroundColor: c.background }} />
    </KeyboardAvoidingView>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 32, gap: 12 }}>
      <Heading>{title}</Heading>
      {children}
    </View>
  );
}

export function Gap({ size = 20 }: { size?: number }) {
  return <View style={{ height: size }} />;
}
