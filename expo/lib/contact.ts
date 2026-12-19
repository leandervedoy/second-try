import * as Linking from "expo-linking";

import { CONTACT_EMAIL } from "./vedoy";

/** Opens the phone's email app with a message to Vedoy. Returns false when no email app could be opened. */
export async function contactVedoy(subject: string): Promise<boolean> {
  try {
    await Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`);
    return true;
  } catch {
    return false;
  }
}
