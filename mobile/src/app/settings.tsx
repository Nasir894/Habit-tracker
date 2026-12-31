import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { pickData } from "@core/actions";
import { emptyData, makeBackup } from "@core/schema";
import { weekdayName } from "@core/text";
import type { Weekday } from "@core/types";
import { emptyPhone } from "@/core/phone";
import { shareText } from "@/lib/files";
import { groupsApi } from "@/lib/groups";
import { useToday } from "@/lib/hooks";
import { usePhoneLive } from "@/lib/phone-live";
import { usePhone } from "@/lib/phone-store";
import { useStore } from "@/lib/store";
import { useRestore } from "@/parts/restore";
import { Field, Segments, Select } from "@/ui/form";
import { DownloadSimpleIcon, UploadSimpleIcon } from "@/ui/icons";
import { Button, Card, Rows, Screen, Section, Text } from "@/ui/kit";
import { Confirm, toast } from "@/ui/overlay";

const DAY_ENDS = ["Midnight", "1:00 AM", "2:00 AM", "3:00 AM", "4:00 AM", "5:00 AM"];

export default function SettingsPage() {
  const today = useToday();
  const settings = useStore((s) => s.settings);
  const groups = useStore((s) => s.groups);
  const appearance = usePhone((s) => s.appearance);
  const allowed = usePhone((s) => s.allowed);
  const locked = usePhoneLive((s) => Object.values(s.status.rules).some((r) => r.locked));
  const { updateSettings, replaceAll } = useStore.getState();
  const { choose, question } = useRestore();
  const [deleting, setDeleting] = useState(false);

  const save = () => {
    shareText(`habit-tracker-${today}.json`, makeBackup(pickData(useStore.getState()), new Date()), "Save your backup").catch(() =>
      toast.show({ tone: "bad", text: "The backup was not saved", detail: "Free up some space, then try again." }),
    );
  };
  const startOver = () => {
    // Without the token kept here, nobody could take this person off the list but the group's owner.
    for (const { token } of groups) groupsApi.leave(token).catch(() => {});
    replaceAll(emptyData());
    usePhone.setState({ ...emptyPhone(), allowed, appearance });
  };

  return (
    <Screen back="More" title="Settings">
      <Card style={{ padding: 16, gap: 22 }}>
        <Field label="Appearance" hint="Dark is easier on the eyes when you log your bedtime.">
          <Segments
            label="Appearance"
            value={appearance}
            onChange={(value) => usePhone.setState({ appearance: value })}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "Auto" }]}
          />
        </Field>
        <Field label="A new day starts at" hint="Until then, check-ins after midnight still count for the evening before. Screen time and daily limits use it too.">
          <Select label="A new day starts at" value={settings.dayEndsAt} onChange={(dayEndsAt) => updateSettings({ dayEndsAt })} options={DAY_ENDS.map((label, value) => ({ value, label }))} />
        </Field>
        <Field label="Week starts on" hint="Used in calendars and for weekly rewards.">
          <Select
            label="Week starts on"
            value={settings.weekStartsOn}
            onChange={(weekStartsOn) => updateSettings({ weekStartsOn })}
            options={([1, 0, 6] as Weekday[]).map((value) => ({ value, label: weekdayName(value, "long") }))}
          />
        </Field>
      </Card>

      <Section title="Your data">
        <Text muted style={{ marginTop: -6 }}>
          Everything is stored on this phone only{groups.length > 0 && ", apart from the daily totals your groups see"}. Removing the app deletes it, so save a
          backup now and then.
        </Text>
        <Card>
          <Rows>
            <Row title="Save a backup" text="One file with your habits, goals and rewards. The web app can read it too. Blocking rules and screen time are not in it.">
              <Button variant="outline" icon={DownloadSimpleIcon} onPress={save}>Save backup</Button>
            </Row>
            <Row title="Restore a backup" text="Use it to move over from the web app or another phone.">
              <Button variant="outline" icon={UploadSimpleIcon} onPress={choose}>Choose file</Button>
            </Row>
            <Row title="Start over" text={locked ? "You can do this when your strict rule is over." : "Deletes everything on this phone."}>
              <Button variant="danger" disabled={locked} onPress={() => setDeleting(true)}>Delete everything</Button>
            </Row>
          </Rows>
        </Card>
      </Section>
      {question}
      <Confirm
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete everything?"
        description="All habits, check-ins, goals, rewards and blocking rules on this phone will be deleted, and you leave your groups. Save a backup first if you may want them back."
        action="Delete everything"
        onConfirm={startOver}
      />
    </Screen>
  );
}

function Row({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <View style={{ padding: 16, gap: 12, alignItems: "flex-start" }}>
      <View>
        <Text weight="semibold">{title}</Text>
        <Text size="sm" muted>{text}</Text>
      </View>
      {children}
    </View>
  );
}
