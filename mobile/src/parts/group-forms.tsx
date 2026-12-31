import { useState } from "react";
import { NAME_LENGTH } from "@core/group-schema";
import type { Membership } from "@core/types";
import { groupsApi, readCode } from "@/lib/groups";
import { useStore } from "@/lib/store";
import { Field, Input } from "@/ui/form";
import { Button, Card, Heading, Text } from "@/ui/kit";
import { useTheme } from "@/ui/theme";

type Done = (group: Membership) => void;

/** Runs one request at a time and keeps its error to show. */
function useRequest() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  };
  return { busy, error, run };
}

function RequestError({ children }: { children: string }) {
  const { c } = useTheme();
  return <Text size="sm" color={c.destructive} accessibilityRole="alert" accessibilityLiveRegion="polite">{children}</Text>;
}

export function StartGroupForm({ onDone }: { onDone: Done }) {
  const addGroup = useStore((s) => s.addGroup);
  const [group, setGroup] = useState("");
  const [name, setName] = useState(useStore((s) => s.groups[0]?.name) ?? "");
  const [tried, setTried] = useState(false);
  const { busy, error, run } = useRequest();

  const submit = () => {
    setTried(true);
    if (!group.trim() || !name.trim()) return;
    void run(async () => {
      const joined = await groupsApi.create(group.trim(), name.trim());
      addGroup(joined);
      onDone(joined);
    });
  };

  return (
    <Card style={{ padding: 16, gap: 18 }}>
      <Heading size="xl">Start a group</Heading>
      <Field label="Group name" error={tried && !group.trim() ? "Give the group a name." : undefined}>
        <Input label="Group name" value={group} maxLength={NAME_LENGTH} placeholder="Family, study friends" onChangeText={setGroup} />
      </Field>
      <NameField value={name} onChange={setName} tried={tried} />
      {error && <RequestError>{error}</RequestError>}
      <Button size="lg" disabled={busy} onPress={submit}>{busy ? "Starting" : "Start group"}</Button>
    </Card>
  );
}

export function JoinGroupForm({ onDone }: { onDone: Done }) {
  const groups = useStore((s) => s.groups);
  const addGroup = useStore((s) => s.addGroup);
  const [typed, setTyped] = useState("");
  const [name, setName] = useState(groups[0]?.name ?? "");
  const [tried, setTried] = useState(false);
  const { busy, error, run } = useRequest();
  const code = readCode(typed);

  const submit = () => {
    setTried(true);
    if (!code || !name.trim()) return;
    void run(async () => {
      // Opening your own invite should not put you on the list twice.
      for (const mine of groups) {
        const view = await groupsApi.read(mine.token).catch(() => null);
        if (view?.code === code) return onDone(mine);
      }
      const joined = await groupsApi.join(code, name.trim());
      addGroup(joined);
      onDone(joined);
    });
  };

  return (
    <Card style={{ padding: 16, gap: 18 }}>
      <Heading size="xl">Join a group</Heading>
      <Field label="Invite" hint="Paste the whole link, or type its code." error={tried && !code ? "Enter the link or code from your invite." : undefined}>
        <Input label="Invite" value={typed} maxLength={200} autoCapitalize="none" autoCorrect={false} placeholder="ABCDE-23456" onChangeText={setTyped} />
      </Field>
      <NameField value={name} onChange={setName} tried={tried} />
      {error && <RequestError>{error}</RequestError>}
      <Button size="lg" variant="outline" disabled={busy} onPress={submit}>{busy ? "Joining" : "Join group"}</Button>
    </Card>
  );
}

function NameField({ value, onChange, tried }: { value: string; onChange: (name: string) => void; tried: boolean }) {
  return (
    <Field label="Your name" hint="Everyone in the group sees it." error={tried && !value.trim() ? "Enter your name." : undefined}>
      <Input label="Your name" value={value} maxLength={NAME_LENGTH} autoComplete="name-given" onChangeText={onChange} />
    </Field>
  );
}
