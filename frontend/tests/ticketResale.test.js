import test from "node:test";
import assert from "node:assert/strict";
import {
  resaleTicketId,
  canResellTicket,
} from "../src/features/tickets/model/ticketResale.js";

const now = Date.parse("2026-12-21T10:00:00Z");
const ticket = { id: 22, status: "VALID", kickoffAt: now + 1000, originalPrice: 100 };

test("only a single positive ticket ID can select a resale ticket", () => {
  assert.equal(resaleTicketId(["22"]), 22);
  for (const values of [
    [],
    [""],
    ["21", "22"],
    ["0"],
    ["-1"],
    ["1.5"],
    [" 22"],
    ["1e2"],
    ["22/../21"],
    ["2147483648"],
    ["not-a-ticket"],
  ]) {
    assert.equal(resaleTicketId(values), null);
  }
});

test("resale requires the exact selected ticket, regardless of list order", () => {
  const other = { ...ticket, id: 21 };
  for (const tickets of [
    [ticket, other],
    [other, ticket],
  ]) {
    assert.deepEqual(
      tickets.filter((t) => canResellTicket(t, 22, now)),
      [ticket],
    );
  }
  assert.equal(canResellTicket(null, 22, now), false);
  assert.equal(canResellTicket(ticket, undefined, now), false);
  assert.equal(canResellTicket({ ...ticket, id: null }, null, now), false);
});

test("resale rejects unavailable tickets, invalid caps and kickoff boundaries", () => {
  for (const status of ["USED", "CANCELLED", "FOR_SALE", undefined]) {
    assert.equal(canResellTicket({ ...ticket, status }, 22, now), false);
  }
  for (const originalPrice of [null, 0, -1, "bad", Infinity]) {
    assert.equal(canResellTicket({ ...ticket, originalPrice }, 22, now), false);
  }
  assert.equal(canResellTicket(ticket, 22, now + 1000), false);
  assert.equal(canResellTicket({ ...ticket, kickoffAt: null }, 22, now), false);
});

test("server-side sales pauses hide listing actions without changing ticket validity", () => {
  assert.equal(canResellTicket({ ...ticket, resaleOpen: false }, 22, now), false);
  assert.equal(canResellTicket({ ...ticket, resaleOpen: true }, 22, now), true);
});
