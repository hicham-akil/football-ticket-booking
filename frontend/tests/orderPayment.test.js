import test from "node:test";
import assert from "node:assert/strict";
import { checkPayment } from "../src/features/orders/model/orderPayment.js";

const order = {
  id: 7,
  userId: 11,
  matchId: 1,
  status: "PENDING",
  paymentStatus: "NOT_ATTEMPTED",
  orderedAt: new Date().toISOString(),
};
const paid = { ...order, status: "PAID", paymentStatus: "ACCEPTED" };
const declined = { ...order, paymentStatus: "DECLINED" };
const interrupted = async () => {
  throw new Error("Connection lost");
};

function setup(t) {
  return {
    booking: { order },
    userId: 11,
    isCurrent: () => true,
    accepted: true,
    get: t.mock.fn(async () => order),
    post: t.mock.fn(async () => paid),
  };
}

test("payment checks the current order and preserves the payment contract", async (t) => {
  const api = setup(t);
  assert.equal((await checkPayment(api)).outcome, "paid");
  assert.deepEqual(api.get.mock.calls[0].arguments, ["/orders/7"]);
  const [path, body] = api.post.mock.calls[0].arguments;
  assert.equal(path, "/orders/7/pay");
  assert.match(body.paymentReference, /^[a-f0-9-]{36}$/);
  assert.deepEqual(body, { paymentReference: body.paymentReference, accepted: true });
});

test("decline permits a deliberate retry only after a fresh order read", async (t) => {
  const api = setup(t);
  api.post.mock.mockImplementationOnce(async () => declined);
  const result = await checkPayment({ ...api, accepted: false });
  assert.equal(result.outcome, "declined");
  assert.equal(api.post.mock.calls[0].arguments[1].accepted, false);
  api.get.mock.mockImplementationOnce(async () => declined);
  assert.equal((await checkPayment(api)).outcome, "paid");
  assert.equal(api.get.mock.callCount(), 2);
  assert.notEqual(
    api.post.mock.calls[0].arguments[1].paymentReference,
    api.post.mock.calls[1].arguments[1].paymentReference,
  );
});

test("lost response reconciles a committed payment without a second POST", async (t) => {
  const api = setup(t);
  api.post.mock.mockImplementation(interrupted);
  api.get.mock.mockImplementationOnce(async () => paid, 1);
  assert.equal((await checkPayment(api)).outcome, "paid");
  assert.equal(api.get.mock.callCount(), 2);
  assert.equal(api.post.mock.callCount(), 1);
});

test("failed verification remains uncertain and a manual check only reads", async (t) => {
  const api = setup(t);
  api.post.mock.mockImplementation(interrupted);
  api.get.mock.mockImplementationOnce(interrupted, 1);
  assert.equal((await checkPayment(api)).outcome, "uncertain");
  api.booking.uncertain = true;
  assert.equal((await checkPayment({ ...api, accepted: undefined })).outcome, "pending");
  assert.equal((await checkPayment(api)).outcome, "pending");
  assert.equal(api.post.mock.callCount(), 1);
});

test("simultaneous submissions cannot send two payments", async (t) => {
  const api = setup(t);
  const results = await Promise.all([checkPayment(api), checkPayment(api)]);
  assert.deepEqual(
    results.map((r) => r.outcome),
    ["paid", "busy"],
  );
  assert.equal(api.post.mock.callCount(), 1);
});

test("malformed payment response requires verification before reporting success", async (t) => {
  const api = setup(t);
  api.post.mock.mockImplementation(async () => ({ status: "PAID" }));
  api.get.mock.mockImplementationOnce(interrupted, 1);
  assert.equal((await checkPayment(api)).outcome, "uncertain");
  api.get.mock.mockImplementation(async () => paid);
  assert.equal((await checkPayment({ ...api, accepted: undefined })).outcome, "paid");
  assert.equal(api.post.mock.callCount(), 1);
});

test("leaving checkout during verification prevents a late submission", async (t) => {
  const api = setup(t);
  await checkPayment({ ...api, isCurrent: () => false });
  assert.equal(api.post.mock.callCount(), 0);
});

test("already paid, cancelled, expired and inconsistent responses prevent payment", async (t) => {
  const api = setup(t);
  for (const [data, outcome] of [
    [paid, "paid"],
    [{ ...order, status: "CANCELLED" }, "cancelled"],
    [{ ...order, orderedAt: "2020-01-01T00:00:00Z" }, "expired"],
    [{ ...order, orderedAt: null }, "uncertain"],
    [{ ...order, userId: 22 }, "uncertain"],
    [{ ...order, id: 8 }, "uncertain"],
    [{ ...order, matchId: 2 }, "uncertain"],
    [{ ...order, paymentStatus: "ACCEPTED" }, "uncertain"],
    [null, "uncertain"],
  ]) {
    api.get.mock.mockImplementation(async () => data);
    assert.equal((await checkPayment(api)).outcome, outcome);
  }
  api.get.mock.mockImplementation(interrupted);
  assert.equal((await checkPayment(api)).outcome, "uncertain");
  assert.equal(api.post.mock.callCount(), 0);
});

test("a verified pending order cannot override a payment conflict", async (t) => {
  const api = setup(t);
  api.post.mock.mockImplementation(async () => {
    throw Object.assign(new Error("Lock expired"), { response: { status: 409 } });
  });
  assert.equal((await checkPayment(api)).outcome, "conflict");
  assert.equal((await checkPayment(api)).outcome, "conflict");
  assert.equal(api.post.mock.callCount(), 1);
  api.get.mock.mockImplementation(async () => paid);
  assert.equal((await checkPayment(api)).outcome, "paid");
});
