import { Share } from "react-native";

// Include a public HTTPS link so recipients can view the item without the app.
export async function shareListing(id: string, title: string): Promise<boolean> {
  const base = process.env.EXPO_PUBLIC_SITE_URL || process.env.EXPO_PUBLIC_LOVABLE_API_URL;
  if (!base) throw new Error("Missing public shop URL");
  const url = new URL("/item/" + encodeURIComponent(id), base).href;
  await Share.share({ message: title + "\n" + url });
  return false;
}
