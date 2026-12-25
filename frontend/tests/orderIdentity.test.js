import assert from "node:assert/strict";
import test from "node:test";
import { api } from "../src/shared/api/axios.js";
import { createOrder } from "../src/features/orders/api/orderService.js";

test("order retries use the same key only for the same reservation", async (t) => {
  const adapter = api.defaults.adapter;
  t.after(() => {
    api.defaults.adapter = adapter;
  });
  const keys = [];
  const bodies = [];
  api.defaults.adapter = async (config) => {
    keys.push(config.headers.get("Idempotency-Key"));
    bodies.push(JSON.parse(config.data));
    return { status: 200, data: { data: { id: 1 } }, config, headers: {} };
  };
  const order = { matchId: 4, seatIds: [10, 2] };
  await createOrder(order, "2030-01-01T12:00:00Z");
  await createOrder({ ...order, seatIds: [2, 10] }, "2030-01-01T13:00:00+01:00");
  await createOrder(order, "2030-01-01T12:15:00Z");
  await createOrder(order);
  assert.deepEqual(bodies[0], { matchId: 4, seatIds: [10, 2] });
  assert.match(keys[0], /^[a-z0-9-]{1,128}$/);
  assert.equal(keys[0], keys[1]);
  assert.notEqual(keys[0], keys[2]);
  assert.equal(keys[3], undefined);
});
