import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiResult } from "@/lib/adminApi";

/**
 * Load data when `key` changes. The previous data stays visible while a newer
 * request runs, and a slow older answer never replaces a newer one.
 */
export function useLoad<T>(request: () => Promise<ApiResult<T>>, key = "") {
  const [state, setState] = useState<{
    data: T | null;
    error: string | null;
    loading: boolean;
  }>({ data: null, error: null, loading: true });
  const latest = useRef(request);
  latest.current = request;
  const run = useRef(0);

  const reload = useCallback(async () => {
    const id = ++run.current;
    setState((s) => ({ ...s, loading: true }));
    const res = await latest.current();
    if (id !== run.current) return;
    setState((s) =>
      res.ok
        ? { data: res.data, error: null, loading: false }
        : {
            data: s.data,
            error: res.errors[0] ?? "Could not load this data.",
            loading: false,
          },
    );
  }, []);

  useEffect(() => {
    void reload();
    return () => {
      run.current++;
    };
  }, [reload, key]);

  return { ...state, reload };
}
