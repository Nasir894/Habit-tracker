import { createContext, useContext, useEffect, useId, useLayoutEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, BackHandler, Easing, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";
import { Button, Heading, Text } from "./kit";
import { CheckIcon, WarningIcon, XIcon } from "./icons";
import { useTheme } from "./theme";

/**
 * Sheets, questions, messages and confetti. They are drawn on top of the pages in the same window
 * rather than in React Native's Modal, because the keyboard covers fields in a Modal on Android.
 */

interface Layer {
  id: string;
  kind: "sheet" | "dialog";
  label: string;
  node: ReactNode;
  /** Stays in sight below the scrolling part. */
  footer?: ReactNode;
  close: () => void;
}

interface Message {
  id: string;
  text: string;
  detail?: string;
  tone?: "good" | "bad";
  action?: { label: string; onPress: () => void };
  /** Milliseconds, or null to stay until it is closed. */
  stay?: number | null;
}

const useOverlay = create<{ layers: Layer[]; messages: Message[]; burst: { id: number; big: boolean } | null }>(() => ({
  layers: [], messages: [], burst: null,
}));

function Portal({ kind, label, onClose, footer, children }: { kind: Layer["kind"]; label: string; onClose: () => void; footer?: ReactNode; children: ReactNode }) {
  const id = useId();
  useLayoutEffect(() => {
    useOverlay.setState(({ layers }) => {
      const layer = { id, kind, label, node: children, footer, close: onClose };
      return { layers: layers.some((l) => l.id === id) ? layers.map((l) => (l.id === id ? layer : l)) : [...layers, layer] };
    });
  });
  useLayoutEffect(() => () => useOverlay.setState(({ layers }) => ({ layers: layers.filter((l) => l.id !== id) })), [id]);
  return null;
}

/** A form or list that slides up over the page. Its own state is thrown away when it closes. */
export function Sheet({ open, onClose, label, footer, children }: { open: boolean; onClose: () => void; label: string; footer?: ReactNode; children: ReactNode }) {
  return open ? <Portal kind="sheet" label={label} onClose={onClose} footer={footer}>{children}</Portal> : null;
}

/** Asks before something that cannot be undone. */
export function Confirm({
  open, onClose, title, description, action, onConfirm, danger = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  action: string;
  onConfirm: () => void;
  danger?: boolean;
}) {
  const { c } = useTheme();
  if (!open) return null;
  return (
    <Portal kind="dialog" label={title} onClose={onClose}>
      <Heading size="xl">{title}</Heading>
      <Text muted>{description}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8, marginTop: 10 }}>
        <Button variant="ghost" onPress={onClose}>Cancel</Button>
        <Button
          style={danger && { backgroundColor: c.destructive }}
          onPress={() => {
            onClose();
            onConfirm();
          }}
        >
          {action}
        </Button>
      </View>
    </Portal>
  );
}

export const toast = {
  show: (message: Omit<Message, "id"> & { id?: string }) =>
    useOverlay.setState(({ messages }) => {
      const id = message.id ?? `${Date.now()}-${Math.random()}`;
      return { messages: [...messages.filter((m) => m.id !== id), { ...message, id }].slice(-3) };
    }),
  hide: (id: string) => useOverlay.setState(({ messages }) => ({ messages: messages.filter((m) => m.id !== id) })),
};

/** A burst of small squares in the year-grid colours, with gold for rewards. */
export function celebrate(big = false) {
  void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
    if (!still) useOverlay.setState({ burst: { id: Date.now(), big } });
  });
}

/** Draws everything above. Mounted once, on top of the pages. */
export function OverlayHost() {
  const { layers, messages, burst } = useOverlay();
  const top = layers.at(-1);
  useEffect(() => {
    if (!top) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      top.close();
      return true;
    });
    return () => back.remove();
  }, [top]);

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
      {layers.map((layer) => (
        <LayerView key={layer.id} layer={layer} />
      ))}
      <Messages messages={messages} />
      {burst && <Burst key={burst.id} big={burst.big} />}
    </View>
  );
}

function useEnter(duration = 220) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(value, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [value, duration]);
  return value;
}

const FILL = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;

/** The keyboard covers the bar at the bottom of the phone, so no room is needed for that bar then. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const events = [Keyboard.addListener("keyboardDidShow", () => setOpen(true)), Keyboard.addListener("keyboardDidHide", () => setOpen(false))];
    return () => events.forEach((event) => event.remove());
  }, []);
  return open;
}

/** Lets the form inside a sheet put its main button in the part that stays in sight. */
const FooterSlot = createContext<(footer: ReactNode) => void>(() => {});

function LayerView({ layer }: { layer: Layer }) {
  const { c } = useTheme();
  const { top, bottom: bar } = useSafeAreaInsets();
  const bottom = useKeyboardOpen() ? 0 : bar;
  const { height } = useWindowDimensions();
  const enter = useEnter();
  const sheet = layer.kind === "sheet";
  const [formFooter, setFormFooter] = useState<ReactNode>(null);
  const footer = layer.footer ?? formFooter;
  return (
    <View style={FILL} accessibilityViewIsModal>
      <Animated.View style={[FILL, { backgroundColor: "#000", opacity: enter.interpolate({ inputRange: [0, 1], outputRange: [0, 0.5] }) }]}>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={layer.close} style={{ flex: 1 }} />
      </Animated.View>
      <KeyboardAvoidingView
        behavior="padding"
        pointerEvents="box-none"
        style={{ flex: 1, justifyContent: sheet ? "flex-end" : "center", paddingTop: top + 24, paddingHorizontal: sheet ? 0 : 20 }}
      >
        <Animated.View
          accessibilityLabel={layer.label}
          style={{
            flexShrink: 1, width: "100%", maxWidth: 640, alignSelf: "center", backgroundColor: c.popover, overflow: "hidden",
            borderTopLeftRadius: 22, borderTopRightRadius: 22, ...(sheet ? {} : { borderBottomLeftRadius: 22, borderBottomRightRadius: 22, maxWidth: 440 }),
            opacity: sheet ? 1 : enter,
            transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [sheet ? Math.min(420, height / 2) : 14, 0] }) }],
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ padding: 20, paddingBottom: sheet && !footer ? bottom + 20 : 20, gap: sheet ? 20 : 8 }}
          >
            <FooterSlot.Provider value={setFormFooter}>{layer.node}</FooterSlot.Provider>
          </ScrollView>
          {footer && <View style={{ padding: 20, paddingTop: 12, paddingBottom: bottom + 14, borderTopWidth: 1, borderTopColor: c.border }}>{footer}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** The title line of a sheet. */
export function SheetHeader({ title, children, onClose }: { title: string; children?: ReactNode; onClose: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
      <View style={{ flex: 1, gap: 3, paddingTop: 5 }}>
        <Heading size="2xl">{title}</Heading>
        {children && <Text muted>{children}</Text>}
      </View>
      <Button icon={XIcon} variant="secondary" size="sm" accessibilityLabel="Close" onPress={onClose} />
    </View>
  );
}

/** The buttons of a form. The main one stays in sight below the form; removing is at the end of it. */
export function SheetFooter({ save, onSave, remove, onRemove, disabled, problem }: { save: string; onSave: () => void; remove?: string; onRemove?: () => void; disabled?: boolean; problem?: string | false | null }) {
  const { c } = useTheme();
  const setFooter = useContext(FooterSlot);
  useLayoutEffect(() => {
    setFooter(
      <View style={{ gap: 10 }}>
        {problem && <Text size="sm" color={c.destructive} accessibilityLiveRegion="polite">{problem}</Text>}
        <Button size="lg" onPress={onSave} disabled={disabled}>{save}</Button>
      </View>,
    );
  });
  useLayoutEffect(() => () => setFooter(null), [setFooter]);
  return remove && onRemove ? <Button variant="danger" onPress={onRemove}>{remove}</Button> : null;
}

function Messages({ messages }: { messages: Message[] }) {
  const { top } = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", top: top + 8, left: 12, right: 12, gap: 8, alignItems: "center" }}>
      {messages.map((message) => (
        <MessageView key={message.id} message={message} />
      ))}
    </View>
  );
}

function MessageView({ message }: { message: Message }) {
  const { c } = useTheme();
  const enter = useEnter();
  const { id, stay = 5_000 } = message;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility([message.text, message.detail].filter(Boolean).join(". "));
  }, [message.text, message.detail]);
  useEffect(() => {
    if (stay === null) return;
    const timer = setTimeout(() => toast.hide(id), stay);
    return () => clearTimeout(timer);
  }, [id, stay]);
  return (
    <Animated.View
      style={{
        width: "100%", maxWidth: 480, flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 14, paddingRight: 8, paddingVertical: 10,
        borderRadius: 14, backgroundColor: c.popover, borderWidth: 1, borderColor: c.input, elevation: 6,
        opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }],
      }}
    >
      {message.tone === "bad" ? <WarningIcon size={20} weight="fill" color={c.destructive} /> : <CheckIcon size={20} weight="bold" color={c.primary} />}
      <View style={{ flex: 1 }}>
        <Text size="sm" weight="semibold">{message.text}</Text>
        {message.detail && <Text size="sm" muted>{message.detail}</Text>}
      </View>
      {message.action ? (
        <Button
          size="sm"
          variant="secondary"
          onPress={() => {
            message.action!.onPress();
            toast.hide(id);
          }}
        >
          {message.action.label}
        </Button>
      ) : (
        <Button size="sm" variant="ghost" icon={XIcon} accessibilityLabel="Close message" onPress={() => toast.hide(id)} />
      )}
    </Animated.View>
  );
}

function Burst({ big }: { big: boolean }) {
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(0));
  const [squares] = useState(() =>
    Array.from({ length: big ? 60 : 30 }, () => ({
      side: (Math.random() - 0.5) * (big ? 1.5 : 1.1), rise: 0.25 + Math.random() * (big ? 0.5 : 0.35), turn: Math.random() * 720 - 360,
      size: 7 + Math.random() * 7, color: Math.floor(Math.random() * 4),
    })),
  );
  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 1_900, easing: Easing.linear, useNativeDriver: true }).start(() => useOverlay.setState({ burst: null }));
  }, [progress]);
  const colors = [c.levels[2], c.levels[3], c.levels[4], c.reward];
  // Up and down again like something thrown, drawn in a few straight pieces.
  const times = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1];
  return (
    <View pointerEvents="none" style={FILL}>
      {squares.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute", left: width / 2, top: height * 0.62, width: s.size, height: s.size, borderRadius: 2, backgroundColor: colors[s.color],
            opacity: progress.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, s.side * width] }) },
              {
                translateY: progress.interpolate({
                  inputRange: times,
                  outputRange: times.map((t) => height * (-4 * s.rise * t * (1 - t) + 0.5 * t * t)),
                }),
              },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${s.turn}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}
