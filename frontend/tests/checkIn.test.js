import test from "node:test";
import assert from "node:assert/strict";
import { checkInOutcome } from "../src/features/admin/model/checkIn.js";

test("USED means success only for a newly accepted check-in", () => {
  const first = checkInOutcome({ valid: true, status: "USED" });
  assert.equal(first.accepted, true);
  assert.match(first.message, /now marked as used/);
  const repeat = checkInOutcome({ valid: false, status: "USED" });
  assert.equal(repeat.title, "Already checked in");
  assert.match(repeat.message, /Do not admit again/);
});

test("a cancelled match can refuse a ticket whose own status is VALID", () => {
  const outcome = checkInOutcome({
    valid: false,
    status: "VALID",
    message: "Match was cancelled",
    ticketId: 21,
  });
  assert.equal(outcome.title, "Check-in refused");
  assert.match(outcome.message, /match was cancelled/);
});

test("invalid, replaced and unavailable tickets explain the refusal", () => {
  assert.equal(checkInOutcome({ valid: false }).title, "Invalid QR code");
  assert.match(
    checkInOutcome({
      valid: false,
      message: "Ticket QR code was replaced by a resale transfer",
    }).message,
    /replaced/,
  );
  for (const status of ["CANCELLED", "FOR_SALE"]) {
    const outcome = checkInOutcome({ valid: false, status, ticketId: 21 });
    assert.equal(outcome.title, "Invalid ticket");
    assert.match(outcome.message, /Do not admit/);
  }
});

test("missing or contradictory responses cannot confirm entry", () => {
  for (const result of [null, {}, { valid: true, status: "VALID" }, { status: "USED" }]) {
    const outcome = checkInOutcome(result);
    assert.equal(outcome.title, "Check-in not confirmed");
    assert.match(outcome.message, /before trying again/);
  }
});
