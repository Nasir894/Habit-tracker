"use client";

import { useState, type FormEvent } from "react";
import { NAME_LENGTH } from "@/core/group-schema";
import type { Membership } from "@/core/types";
import { Field } from "@/components/pickers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { groupsApi } from "@/lib/groups-api";
import { useStore } from "@/lib/store";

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

const card = "grid content-start gap-5 rounded-xl border bg-card p-5 sm:p-6";

export function StartGroupForm({ onDone }: { onDone: Done }) {
  const addGroup = useStore((s) => s.addGroup);
  const [group, setGroup] = useState("");
  const [name, setName] = useState(useStore((s) => s.groups[0]?.name) ?? "");
  const [tried, setTried] = useState(false);
  const { busy, error, run } = useRequest();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!group.trim() || !name.trim()) return;
    void run(async () => {
      const joined = await groupsApi.create(group.trim(), name.trim());
      addGroup(joined);
      onDone(joined);
    });
  };

  return (
    <form onSubmit={submit} className={card} noValidate>
      <h2 className="text-xl font-bold">Start a group</h2>
      <Field label="Group name" error={tried && !group.trim() ? "Give the group a name." : undefined}>
        {(props) => <Input {...props} value={group} maxLength={NAME_LENGTH} placeholder="Family, study friends" onChange={(e) => setGroup(e.target.value)} />}
      </Field>
      <NameField value={name} onChange={setName} tried={tried} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? "Starting" : "Start group"}
      </Button>
    </form>
  );
}

export function JoinGroupForm({ invite, onDone }: { invite: string; onDone: Done }) {
  const groups = useStore((s) => s.groups);
  const addGroup = useStore((s) => s.addGroup);
  const [code, setCode] = useState(invite);
  const [name, setName] = useState(groups[0]?.name ?? "");
  const [tried, setTried] = useState(false);
  const { busy, error, run } = useRequest();
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!clean || !name.trim()) return;
    void run(async () => {
      // Opening your own invite should not put you on the list twice.
      for (const mine of groups) {
        const view = await groupsApi.read(mine.token).catch(() => null);
        if (view?.code === clean) return onDone(mine);
      }
      const joined = await groupsApi.join(clean, name.trim());
      addGroup(joined);
      onDone(joined);
    });
  };

  return (
    <form onSubmit={submit} className={card} noValidate>
      <h2 className="text-xl font-bold">{invite ? "You have an invite" : "Join a group"}</h2>
      <Field label="Invite code" error={tried && !clean ? "Enter the code from your invite." : undefined}>
        {(props) => (
          <Input {...props} value={code} maxLength={40} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="ABCDE-23456" onChange={(e) => setCode(e.target.value)} />
        )}
      </Field>
      <NameField value={name} onChange={setName} tried={tried} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" variant={invite ? "default" : "outline"} disabled={busy}>
        {busy ? "Joining" : "Join group"}
      </Button>
    </form>
  );
}

function NameField({ value, onChange, tried }: { value: string; onChange: (name: string) => void; tried: boolean }) {
  return (
    <Field label="Your name" hint="Everyone in the group sees it." error={tried && !value.trim() ? "Enter your name." : undefined}>
      {(props) => <Input {...props} value={value} maxLength={NAME_LENGTH} autoComplete="given-name" onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}
