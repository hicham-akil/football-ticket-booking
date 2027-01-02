import {
  api,
  publicApi,
  currentAccount,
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

  return currentAccount();
}
export async function logout() {
  const session = currentSession();
  if (!session) return;
  // A reload must not restore this account while revocation is in flight.
  saveSession(null);
  const signedOut = sessionGeneration();
  try {
    await api.post("/auth/logout", null, {
      headers: {
        Authorization: "Bearer " + session.accessToken,
        "X-Refresh-Token": session.refreshToken,
      },
      ...(window.fetch && { adapter: "fetch", fetchOptions: { keepalive: true } }),
    });
    return signedOut === sessionGeneration();
  } catch {
    if (signedOut === sessionGeneration())
      saveSession(
        null,
        true,
        "Signed out locally. Server sign-out could not be confirmed.",
      );
    return false;
  }
}
export const requestReset = (email) => publicApi.post("/auth/forgot-password", { email });
export const resetPassword = (data) => publicApi.post("/auth/reset-password", data);

export const login = (data) => authenticate("/auth/login", data);

export const register = (data) => authenticate("/auth/register", data);
