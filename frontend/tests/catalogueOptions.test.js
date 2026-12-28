import test from "node:test";
import assert from "node:assert/strict";
import { api, publicApi } from "../src/shared/api/axios.js";
import { allPages } from "../src/shared/api/services.js";
import { getKpiSummary } from "../src/features/admin/api/adminService.js";

test("compact public filters preserve pagination and full admin and weekly reads", async (t) => {
  const calls = [];
  for (const client of [api, publicApi]) {
    const adapter = client.defaults.adapter;
    t.after(() => {
      client.defaults.adapter = adapter;
    });
    client.defaults.adapter = async (config) => {
      calls.push(config);
      const page = config.params.page;
      const data = { content: [{ id: page + 1 }], totalPages: 2 };
      return { status: 200, data: { data }, config, headers: {} };
    };
  }
  const params = { published: "true" };
  for (const path of ["/teams", "/competitions", "/matches"]) {
    const rows = await allPages(path, {
      publicOnly: true,
      params: path === "/matches" ? params : {},
    });
    assert.deepEqual(rows, [{ id: 1 }, { id: 2 }]);
    assert.ok(calls.splice(0).every((c) => c.params.view === "options"));
  }
  await allPages("/teams");
  await allPages("/matches", { params });
  await allPages("/matches", {
    publicOnly: true,
    params: { ...params, from: "2030-01-01" },
  });
  assert.ok(calls.every((c) => !c.params.view));
  assert.deepEqual(params, { published: "true" });
  const range = { from: "2026-01-01", to: "2026-01-31" };
  await getKpiSummary(range);
  assert.equal(calls.at(-1).url, "/admin/kpi/summary");
  assert.deepEqual(calls.at(-1).params, range);
});
