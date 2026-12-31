import { toast } from "sonner";

interface Downloads {
  save(file: { filename: string; data: string }): Promise<unknown>;
}

declare global {
  interface Window {
    claude?: { use(name: "downloads"): Promise<Downloads | null> };
  }
}

const downloads = window.claude?.use("downloads").catch(() => null);

/** The page a preview opens in blocks ordinary downloads, so ask it to save the file. */
export async function downloadText(filename: string, data: string) {
  try {
    const target = await downloads;
    if (!target) throw new Error("Downloads are not available here");
    await target.save({ filename, data });
  } catch {
    toast.dismiss();
    toast.error("The file was not saved", { description: "This preview could not save it to your device." });
  }
}
