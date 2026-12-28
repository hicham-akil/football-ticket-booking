import {
  api,
  publicApi,
  currentSession,
  sessionGeneration,
  validSession,
  saveSession,
  unwrap,
} from "../../../shared/api/axios.js";

async function authenticate(path, data) {
  const result = unwrap(await publicApi.post(path, data));

  if (!validSession(result)) throw new Error("Invalid sign-in response");
  saveSession(result);

  return result;
}
export async function logout() {
  const s = currentSession();
  const start = sessionGeneration();
  let message = "";

  try {
    if (s)
      await api.post("/auth/logout", null, {
        headers: { "X-Refresh-Token": s.refreshToken },
      });
  } catch {
    message = "Signed out locally. Server sign-out could not be confirmed.";
  } finally {
    if (start === sessionGeneration()) saveSession(null, false, message);
  }
}
export const requestReset = (email) => publicApi.post("/auth/forgot-password", { email });
export const resetPassword = (data) => publicApi.post("/auth/reset-password", data);

export const login = (data) => authenticate("/auth/login", data);

export const register = (data) => authenticate("/auth/register", data);
