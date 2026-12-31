"use client";

import { DesktopIcon, DownloadSimpleIcon, MoonIcon, SunIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useTheme } from "next-themes";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { pickData } from "@/core/actions";
import { emptyData, makeBackup, readBackup } from "@/core/schema";
import { weekdayName } from "@/core/text";
import type { AppData, Weekday } from "@/core/types";
import { Confirm } from "@/components/confirm";
import { PageHeader } from "@/components/page-header";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { downloadText } from "@/lib/download";
import { groupsApi } from "@/lib/groups-api";
import { useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";

const DAY_ENDS = ["Midnight", "1:00 AM", "2:00 AM", "3:00 AM", "4:00 AM", "5:00 AM"];

export function SettingsPage() {
  const today = useToday();
  const { theme, setTheme } = useTheme();
  const settings = useStore((s) => s.settings);
  const groups = useStore((s) => s.groups);
  const { updateSettings, replaceAll } = useStore.getState();
  const fileInput = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<AppData | null>(null);

  const save = () => {
    downloadText(`habit-tracker-${today}.json`, makeBackup(pickData(useStore.getState()), new Date()));
    toast.success("Backup saved to your downloads");
  };

  const open = async (file: File | undefined) => {
    if (!file) return;
    const result = readBackup(await file.text());
    if (result.ok) setIncoming(result.data);
    else toast.error(result.error);
  };

  const startOver = () => {
    // Without the token kept here, nobody could take this person off the list but the group's owner.
    for (const { token } of groups) groupsApi.leave(token).catch(() => {});
    replaceAll(emptyData());
  };

  const restore = (data: AppData) => {
    // Groups joined since the backup was made are kept.
    const known = new Set(data.groups.map((g) => g.token));
    replaceAll({ ...data, groups: [...data.groups, ...groups.filter((g) => !known.has(g.token))] });
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" />

      <div className="divide-y rounded-xl border bg-card">
        <Row title="Appearance" text="Dark is easier on the eyes when you log your bedtime.">
          <ToggleGroup type="single" variant="outline" value={theme} onValueChange={(v) => v && setTheme(v)}>
            <ToggleGroupItem value="light">
              <SunIcon aria-hidden /> Light
            </ToggleGroupItem>
            <ToggleGroupItem value="dark">
              <MoonIcon aria-hidden /> Dark
            </ToggleGroupItem>
            <ToggleGroupItem value="system">
              <DesktopIcon aria-hidden /> Auto
            </ToggleGroupItem>
          </ToggleGroup>
        </Row>
        <Row title="A new day starts at" text="Until then, check-ins after midnight still count for the evening before.">
          <Select value={String(settings.dayEndsAt)} onValueChange={(v) => updateSettings({ dayEndsAt: Number(v) })}>
            <SelectTrigger aria-label="A new day starts at" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DAY_ENDS.map((label, hour) => (
                <SelectItem key={hour} value={String(hour)}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
        <Row title="Week starts on" text="Used in calendars and for weekly rewards.">
          <Select value={String(settings.weekStartsOn)} onValueChange={(v) => updateSettings({ weekStartsOn: Number(v) as Weekday })}>
            <SelectTrigger aria-label="Week starts on" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {([1, 0, 6] as Weekday[]).map((day) => (
                <SelectItem key={day} value={String(day)}>
                  {weekdayName(day, "long")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
      </div>

      <h2 className="mt-10 mb-1 text-lg font-bold">Your data</h2>
      <p className="mb-3 text-muted-foreground">
        Everything is stored in this browser only{groups.length > 0 && ", apart from the daily totals your groups see"}. Clearing
        your browser data deletes it, so save a backup now and then.
      </p>
      <div className="divide-y rounded-xl border bg-card">
        <Row title="Save a backup" text="Downloads one file with all your habits, goals and rewards.">
          <Button variant="outline" onClick={save}>
            <DownloadSimpleIcon aria-hidden />
            Save backup
          </Button>
        </Row>
        <Row title="Restore a backup" text="Use it to move to another browser or device.">
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Backup file"
            onChange={(e) => {
              void open(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button variant="outline" onClick={() => fileInput.current?.click()}>
            <UploadSimpleIcon aria-hidden />
            Choose file
          </Button>
        </Row>
        <Row title="Start over" text="Deletes everything in this browser.">
          <Confirm
            title="Delete everything?"
            description="All habits, check-ins, goals and rewards in this browser will be deleted, and you leave your groups. Save a backup first if you may want them back."
            action="Delete everything"
            onConfirm={startOver}
          >
            <Button variant="outline" className="text-destructive hover:text-destructive">
              Delete everything
            </Button>
          </Confirm>
        </Row>
      </div>

      <AlertDialog open={incoming !== null} onOpenChange={(isOpen) => !isOpen && setIncoming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-heading text-xl font-bold">Restore this backup?</AlertDialogTitle>
            <AlertDialogDescription>
              It has {incoming?.habits.length} habits, {incoming?.goals.length} goals and {incoming?.rewards.length} rewards. It
              replaces everything that is in this browser now.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (incoming) restore(incoming);
                setIncoming(null);
                toast.success("Backup restored");
              }}
            >
              Restore backup
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Row({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-5">
      <div className="min-w-0 flex-1 basis-60">
        <h3 className="font-sans font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      {children}
    </div>
  );
}
