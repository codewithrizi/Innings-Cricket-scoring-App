import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, ApiError } from "./api";

/**
 * Load JSON from the server, show the last saved copy at once (and when offline),
 * reload when the screen comes back into view.
 */
export function useApi<T>(path: string | null, opts: { every?: number } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const key = path ? `innings.cache.${path}` : null;
  const first = useRef(true);

  const load = useCallback(async () => {
    if (!path || !key) return;
    if (first.current) {
      first.current = false;
      const cached = await AsyncStorage.getItem(key).catch(() => null);
      if (cached) setData(JSON.parse(cached) as T);
    }
    try {
      const fresh = await api<T>(path);
      setData(fresh);
      setError(null);
      setOffline(false);
      void AsyncStorage.setItem(key, JSON.stringify(fresh)).catch(() => undefined);
    } catch (e) {
      if (e instanceof ApiError && e.status === 0) setOffline(true);
      else setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [path, key]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useEffect(() => {
    if (!opts.every) return;
    const t = setInterval(() => void load(), opts.every);
    return () => clearInterval(t);
  }, [load, opts.every]);

  return { data, error, offline, loading, reload: load };
}
