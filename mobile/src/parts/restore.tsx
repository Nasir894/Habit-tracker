import { useState, type ReactNode } from "react";
import { readBackup } from "@core/schema";
import type { AppData } from "@core/types";
import { pickText } from "@/lib/files";
import { useStore } from "@/lib/store";
import { Confirm, toast } from "@/ui/overlay";

/** Picks a backup file and asks before it replaces anything. Render `question` somewhere. */
export function useRestore(): { choose: () => void; question: ReactNode } {
  const [incoming, setIncoming] = useState<AppData | null>(null);
  const choose = async () => {
    try {
      const text = await pickText();
      if (text === null) return;
      const result = readBackup(text);
      if (result.ok) setIncoming(result.data);
      else toast.show({ tone: "bad", text: result.error });
    } catch {
      toast.show({ tone: "bad", text: "That file could not be opened" });
    }
  };
  const restore = (data: AppData) => {
    // Groups joined since the backup was made are kept.
    const { groups, replaceAll } = useStore.getState();
    const known = new Set(data.groups.map((g) => g.token));
    replaceAll({ ...data, groups: [...data.groups, ...groups.filter((g) => !known.has(g.token))] });
    toast.show({ text: "Backup restored" });
  };
  return {
    choose: () => void choose(),
    question: (
      <Confirm
        open={incoming !== null}
        onClose={() => setIncoming(null)}
        danger={false}
        title="Restore this backup?"
        description={`It has ${incoming?.habits.length} habits, ${incoming?.goals.length} goals and ${incoming?.rewards.length} rewards. It replaces everything that is in this app now.`}
        action="Restore backup"
        onConfirm={() => incoming && restore(incoming)}
      />
    ),
  };
}
