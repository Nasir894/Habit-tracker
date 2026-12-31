import { useState } from "react";
import { View } from "react-native";
import { useToday } from "@/lib/hooks";
import { usePhone } from "@/lib/phone-store";
import { Blocking } from "@/parts/blocking";
import { PhoneSetup } from "@/parts/phone-setup";
import { ScreenTime } from "@/parts/screen-time";
import { Segments } from "@/ui/form";
import { Screen } from "@/ui/kit";

export default function PhonePage() {
  const today = useToday();
  const [part, setPart] = useState<"time" | "blocking">(() => (Object.keys(usePhone.getState().usage).length > 0 ? "time" : "blocking"));
  return (
    <Screen title="Phone">
      <View style={{ gap: 18 }}>
        <PhoneSetup />
        <Segments label="Show" value={part} onChange={setPart} options={[{ value: "time", label: "Screen time" }, { value: "blocking", label: "Blocking" }]} />
        {part === "time" ? <ScreenTime today={today} /> : <Blocking />}
      </View>
    </Screen>
  );
}
