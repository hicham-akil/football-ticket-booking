import test from "node:test";
import assert from "node:assert/strict";
import {
  api,
  publicApi,
  validSession,
  saveSession,
  currentSession,
} from "../src/shared/api/axios.js";
import { logout } from "../src/features/auth/api/authService.js";

const user = { id: 1, role: "SUPPORTER", accessToken: "a", refreshToken: "b" };

test("restoration requires a complete session", () => {
  assert.equal(validSession(user), true);
  for (const bad of [
    null,
    {},
    { ...user, role: "invalid" },
    { ...user, refreshToken: " " },
  ])
    assert.equal(validSession(bad), false);
});

test("temporary renewal failure preserves the account, definitive rejection clears it", async (t) => {
  globalThis.window = new EventTarget();
  const original = [api.defaults.adapter, publicApi.defaults.adapter];
  t.after(() => {
    [api.defaults.adapter, publicApi.defaults.adapter] = original;
    delete globalThis.window;
  });
  saveSession(user);
  api.defaults.adapter = async (config) => {
    throw { config, response: { status: 401 } };
  };
  for (const status of [503, 429, 401]) {
    publicApi.defaults.adapter = async () => {
      throw { response: { status } };
    };
    await assert.rejects(api.get("/users/me"));
    assert.equal(currentSession(), status === 401 ? null : user);
  }

  saveSession(user);
  const next = { ...user, id: 2 };
  api.defaults.adapter = async () => {
    saveSession(next);
    return { status: 204 };
  };
  await logout();
  assert.equal(currentSession(), next);
});
