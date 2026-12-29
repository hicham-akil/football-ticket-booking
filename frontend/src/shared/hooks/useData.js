import { useState, useEffect, useCallback } from "react";
import {
  ticketUpdates,
  get,
  getPublic,
  allPages,
  seatPages,
  errorText,
} from "../api/services.js";
import { sessionGeneration } from "../api/axios.js";

export function useData(
  path,
  { poll = 0, all = false, publicOnly = false, inventory = null } = {},
) {
  const [state, set] = useState(null);
  const [version, bump] = useState(0);
  const refresh = useCallback(() => bump((v) => v + 1), []);

  useEffect(() => {
    if (!/^\/(orders|tickets|resale)([/?]|$)/.test(path)) return;
    ticketUpdates?.addEventListener("message", refresh);
    return () => ticketUpdates?.removeEventListener("message", refresh);
  }, [path, refresh]);

  // Retries replace the request, not the identity of its read-only snapshot.
  const key = JSON.stringify([
    path,
    all,
    publicOnly,
    inventory,
    publicOnly ? null : sessionGeneration(),
  ]);
  const previous = path && state?.key === key ? state : null;

  useEffect(() => {
    // Read the exact snapshot that triggered the effect. Equivalent page arrays
    // from a new render must not cancel an in-flight inventory request.
    const [path, all, publicOnly, inventory] = JSON.parse(key);
    set((prev) => (path && prev?.key === key ? prev : null));
    if (!path) return;

    let active = true,
      controller = null;

    let failures = 0,
      timer;
    async function load() {
      if (controller) return;
      clearTimeout(timer);

      controller = new AbortController();

      try {
        const url = new URL(path, "http://local");
        const data = inventory
          ? await seatPages(path, { ...inventory, signal: controller.signal })
          : all
            ? await allPages(url.pathname, {
                params: Object.fromEntries(url.searchParams),
                signal: controller.signal,
                publicOnly,
              })
            : await (publicOnly ? getPublic : get)(path, {
                signal: controller.signal,
              });
        failures = 0;
        if (active) set({ key, version, data, error: "", loading: false });
      } catch (e) {
        if (!active || controller.signal.aborted) return;
        const status = e.response?.status;
        const retryable = !status || status === 408 || status === 429 || status >= 500;
        failures = retryable ? Math.min(3, failures + 1) : Infinity;
        set((prev) => ({
          key,
          version,
          data: null,
          error: errorText(e),
          loading: false,
          retryable,
          // A post-write refresh must never resurrect the pre-write record.
          stale:
            retryable && prev?.key === key
              ? prev.version === version
                ? (prev.data ?? prev.stale)
                : prev.stale
              : null,
        }));
      } finally {
        if (active && poll && Number.isFinite(failures)) {
          timer = setTimeout(foreground, poll * 2 ** failures);
        }
        controller = null;
      }
    }

    load();

    function foreground() {
      if (!document.hidden) load();
    }
    window.addEventListener("focus", foreground);
    if (poll) document.addEventListener("visibilitychange", foreground);

    return () => {
      active = false;
      controller?.abort();
      clearTimeout(timer);
      window.removeEventListener("focus", foreground);
      document.removeEventListener("visibilitychange", foreground);
    };
  }, [key, version, poll]);

  // Polls keep the current view stable. Explicit refreshes invalidate actions
  // immediately, including when a write races an older in-flight poll.
  if (previous?.version === version) return { ...previous, refresh };
  return {
    data: null,
    error: "",
    loading: !!path,
    refreshing: !!previous,
    stale: previous?.stale,
    refresh,
  };
}
