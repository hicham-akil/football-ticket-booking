import test from "node:test";
import assert from "node:assert/strict";
import {
  api,
  publicApi,
  validSession,
  saveSession,
  currentSession,
  currentAccount,
  sessionWarning,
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

test("sign-out clears reloadable credentials before the server responds", async (t) => {
  const adapter = api.defaults.adapter;
  const storage = new Map();
  globalThis.sessionStorage = {
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  globalThis.window = new EventTarget();
  t.after(() => {
    api.defaults.adapter = adapter;
    saveSession(null);
    delete globalThis.window;
    delete globalThis.sessionStorage;
  });
  const gate = Promise.withResolvers();
  let sent;
  api.defaults.adapter = async (config) => {
    sent = config;
    return gate.promise;
  };
  saveSession(user);
  assert.ok(storage.has("footpass.session.v2"));
  const pending = logout();
  try {
    assert.equal(storage.has("footpass.session.v2"), false);
    assert.equal(currentSession(), null);
    saveSession({ ...user, id: 2, accessToken: "new" });
  } finally {
    gate.resolve({ status: 204 });
    await pending;
  }
  assert.equal(sent.headers.Authorization, "Bearer a");
  assert.equal(sent.headers["X-Refresh-Token"], "b");
  assert.equal(currentSession().id, 2);
});

test("failed server sign-out leaves the user signed out with a warning", async (t) => {
  globalThis.window = new EventTarget();
  const adapter = api.defaults.adapter;
  t.after(() => {
    api.defaults.adapter = adapter;
    saveSession(null);
    delete globalThis.window;
  });
  saveSession(user);
  api.defaults.adapter = async () => {
    throw new Error("Offline");
  };
  await logout();
  assert.equal(currentSession(), null);
  assert.match(sessionWarning(), /could not be confirmed/);
});

test("a new account renews independently and retries with its own fresh token", async (t) => {
  globalThis.window = new EventTarget();
  const original = [api.defaults.adapter, publicApi.defaults.adapter];
  t.after(() => {
    [api.defaults.adapter, publicApi.defaults.adapter] = original;
    saveSession(null);
    delete globalThis.window;
  });
  const started = Promise.withResolvers();
  const old = Promise.withResolvers();
  const next = { ...user, id: 2, accessToken: "second", refreshToken: "other" };
  const renewed = { ...next, accessToken: "renewed" };
  api.defaults.adapter = async (config) => {
    if (config.headers.Authorization === "Bearer renewed") return { status: 200 };
    throw { config, response: { status: 401 } };
  };
  publicApi.defaults.adapter = async (config) => {
    if (JSON.parse(config.data).refreshToken === "other")
      return { status: 200, data: { data: renewed } };
    started.resolve();
    return old.promise;
  };
  saveSession(user);
  const outdated = assert.rejects(api.get("/users/me"));
  await started.promise;
  saveSession(next);
  const active = api.get("/users/me");
  await new Promise((resolve) => setImmediate(resolve));
  old.resolve({ status: 200, data: { data: user } });
  await outdated;
  assert.equal((await active).status, 200);
  assert.deepEqual(currentSession(), renewed);
});

test("component accounts omit credentials and requests cannot send them off-site", async (t) => {
  globalThis.window = new EventTarget();
  t.after(() => {
    saveSession(null);
    delete globalThis.window;
  });
  saveSession(user);
  assert.equal(currentAccount().role, "SUPPORTER");
  assert.equal("refreshToken" in currentAccount(), false);
  assert.equal("accessToken" in currentAccount(), false);
  for (const url of ["https://outside.example/users", "//outside.example/users"]) {
    await assert.rejects(
      api.get(url, { adapter: () => assert.fail("sent") }),
      /relative API path/,
    );
  }
  await assert.rejects(
    api.get("/users", {
      baseURL: "https://outside.example",
      adapter: () => assert.fail("sent"),
    }),
    /relative API path/,
  );
});
