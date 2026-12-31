import { getDocumentAsync } from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";

/** Writes a file and opens the phone's share sheet, where it can be saved or sent. */
export async function shareText(name: string, text: string, title: string) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(text);
  await shareAsync(file.uri, { mimeType: "application/json", dialogTitle: title });
}

/** Lets the person pick a file. Null when they change their mind. */
export async function pickText(): Promise<string | null> {
  // Some file managers give backups another type, so every file can be picked.
  const picked = await getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
  if (picked.canceled) return null;
  return new File(picked.assets[0].uri).text();
}
