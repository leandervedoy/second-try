import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

const KEY = "vedoy.welcome.seen";

// null until storage answers; the welcome pages open only on a clear "not seen yet".
let seen: boolean | null = null;
const listeners = new Set<() => void>();

function set(value: boolean) {
  seen = value;
  for (const notify of listeners) notify();
}

AsyncStorage.getItem(KEY)
  .then((value) => set(value === "1"))
  .catch(() => set(true));

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

const read = () => seen;

/** Whether this person has been through (or skipped) the welcome pages; null while that is being read. */
export function useWelcomeSeen(): boolean | null {
  return useSyncExternalStore(subscribe, read, read);
}

export function markWelcomeSeen() {
  set(true);
  AsyncStorage.setItem(KEY, "1").catch(() => {});
}
