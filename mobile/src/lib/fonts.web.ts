import { FamiljenGrotesk_700Bold } from "@expo-google-fonts/familjen-grotesk/700Bold";
import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { Figtree_500Medium } from "@expo-google-fonts/figtree/500Medium";
import { Figtree_600SemiBold } from "@expo-google-fonts/figtree/600SemiBold";
import { useFonts } from "expo-font";

export function useAppFonts(): boolean {
  const [loaded] = useFonts({ FamiljenGrotesk_700Bold, Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold });
  return loaded;
}
