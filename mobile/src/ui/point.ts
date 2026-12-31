import type { GestureResponderEvent } from "react-native";

/** Where inside the pressed view a tap landed. Browsers name it differently. */
export function tapPoint({ nativeEvent }: GestureResponderEvent): { x: number; y: number } {
  const event = nativeEvent as typeof nativeEvent & { offsetX?: number; offsetY?: number };
  return { x: event.offsetX ?? event.locationX, y: event.offsetY ?? event.locationY };
}
