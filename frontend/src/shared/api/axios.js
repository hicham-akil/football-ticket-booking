import axios from "axios";

const KEY = "footpass.session.v2";

export const api = axios.create({
  baseURL: import.meta.env?.VITE_API_URL || "/api",
  timeout: 20000,
});

export const publicApi = axios.create({
  baseURL: api.defaults.baseURL,
  timeout: 20000,
});

export function validSession(value) {
  return (
    Number.isSafeInteger(value?.id) &&
    value.id > 0 &&
    ["SUPPORTER", "MANAGEMENT", "ADMIN"].includes(value.role) &&
    [value.accessToken, value.refreshToken].every(
      (token) => typeof token === "string" && token.trim().length > 0,
    )
  );
}

let session = null;
let warning = "";
export const sessionWarning = () => warning;
export const sessionGeneration = () => generation;

function notify(message = "") {
  warning = message;
  window.dispatchEvent(new Event("footpass-session"));
}

try {
  const saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
  if (validSession(saved)) session = saved;
} catch {
  // Storage can be unavailable. Continue without a restored session.
}

let refreshPromise = null,
  generation = 0;

export const currentSession = () => session;

// Keep bearer credentials out of component props, context and router state.
export function currentAccount() {
  if (!session) return null;
  const { id, firstName, lastName, email, role } = session;
  return { id, firstName, lastName, email, role };
}

export function saveSession(value, sameLogin = false, message = "") {
  if (value && !validSession(value)) throw new Error("Invalid session");
  if (!sameLogin) {
    generation++;
    refreshPromise = null;
  }
  session = value;

  try {
    value
      ? sessionStorage.setItem(KEY, JSON.stringify(value))
      : sessionStorage.removeItem(KEY);
  } catch {
    // Keep the in-memory session if browser storage is unavailable.
  }
  notify(message);
}

export const unwrap = (r) => (r.status === 204 ? null : r.data?.data);
api.interceptors.request.use((c) => {
  // Only the configured API may receive credentials, including on a retry.
  if (c.baseURL !== api.defaults.baseURL || !/^\/(?![/\\])/.test(c.url))
    throw new Error("Expected a relative API path");
  if (session?.accessToken && c.url !== "/auth/logout") {
    c.headers.Authorization = "Bearer " + session.accessToken;
    c._accountId = session.id;
    c._generation = generation;
  }
  return c;
});

api.interceptors.response.use(
  (r) => r,
  async (e) => {
    const c = e.config;
    if (
      e.response?.status !== 401 ||
      !c ||
      c._accountId !== session?.id ||
      c._generation !== generation ||
      c._retried ||
      c.url?.startsWith("/auth/") ||
      !session?.refreshToken
    )
      throw e;
    c._retried = true;
    if (c.headers?.Authorization !== "Bearer " + session.accessToken) {
      return api(c);
    }
    if (!refreshPromise) {
      const start = generation,
        token = session.refreshToken;
      refreshPromise = publicApi
        .post("/auth/refresh", { refreshToken: token })
        .then((r) => {
          if (generation !== start) throw new Error("Session changed");
          const next = unwrap(r);
          if (!validSession(next) || next.id !== session?.id)
            throw new Error("Invalid session");
          saveSession({ ...session, ...next }, true);
          return next;
        })
        .catch((err) => {
          if (generation === start) {
            if ([401, 403].includes(err.response?.status)) saveSession(null);
            else
              notify(
                "Session renewal unavailable. Retry when your connection is restored.",
              );
          }
          throw err;
        })
        .finally(() => {
          if (generation === start) refreshPromise = null;
        });
    }
    await refreshPromise;
    if (!session || c._generation !== generation || c._accountId !== session.id) throw e;
    return api(c);
  },
);
