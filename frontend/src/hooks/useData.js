import { useState, useEffect, useCallback } from "react";
import { get, getPublic, allPages, seatPages, errorText } from "../utils/services.js";

export function useData(
  path,
  { poll = 0, all = false, publicOnly = false, inventory = null } = {},
) {
  const [state, set] = useState({
    key: null,
    data: null,
    error: "",
    loading: !!path,
  });

  const [version, bump] = useState(0);

  const refresh = useCallback(() => bump((v) => v + 1), []);

  const key = path + "|" + version + "|" + all + "|" + publicOnly + JSON.stringify(inventory);

  useEffect(() => {
    if (!path) return;

    let active = true, controller = null;

    async function load() {
      if (controller) return;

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
        if (active) set({ key, data, error: "", loading: false });
      } catch (e) {
        if (active)
          set((prev) => ({
            key, data: null, error: errorText(e), loading: false,
            stale: prev.key === key ? prev.data ?? prev.stale : null,
          }));
      } finally {
        controller = null;
      }
    }

    load();


    const id = poll ? setInterval(load, poll) : null;
    window.addEventListener("focus", load);

    return () => {
      active = false;
      controller?.abort();
      clearInterval(id);
      window.removeEventListener("focus", load);
    };

  }, [key, poll]);
  
  return {
    ...(path && state.key === key
      ? state
      : { data: null, error: "", loading: !!path }),
    refresh,
  };
}
