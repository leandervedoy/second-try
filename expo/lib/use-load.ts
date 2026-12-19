import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

/** Loads when the screen gains focus and again on `reload`; keeps the last data on screen while it refreshes. */
export function useLoad<T>(load: () => Promise<T>, key: string = "") {
  const [data, setData] = useState<T | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);
  const fn = useRef(load);
  fn.current = load;

  const reload = useCallback(async () => {
    const run = ++latest.current;
    setLoading(true);
    try {
      const next = await fn.current();
      if (run !== latest.current) return;
      setData(next);
      setFailed(false);
    } catch {
      if (run === latest.current) setFailed(true);
    } finally {
      if (run === latest.current) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reload, key]),
  );

  return { data, setData, failed, loading, reload };
}
