import test from "node:test";
import assert from "node:assert/strict";
import { checkInOutcome } from "../src/features/admin/model/checkIn.js";

test("USED means success only for a newly accepted check-in", () => {
  const first = checkInOutcome({ valid: true, status: "USED", matchId: 1 }, 1);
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

test("admission is never confirmed for another match or an unbound success", () => {
  const accepted = { valid: true, status: "USED", matchId: 11 };
  assert.equal(checkInOutcome(accepted, 11).accepted, true);
  assert.equal(checkInOutcome(accepted).title, "Check-in not confirmed");
  assert.equal(checkInOutcome(accepted, 22).title, "Check-in not confirmed");
  assert.equal(
    checkInOutcome({ ...accepted, matchId: null }, 11).title,
    "Check-in not confirmed",
  );
});

test("staff see the exact admission refusal and never receive permission to enter", () => {
  for (const message of [
    "Ticket is for a different match",
    "Admission has not opened yet",
    "Admission window has closed",
    "Match is not open for admission",
    "Match not found",
  ]) {
    const result = checkInOutcome({ valid: false, message, status: "VALID" }, 11);
    assert.equal(result.title, "Check-in refused");
    assert.equal(result.message, "Do not admit. " + message + ".");
    assert.ok(!result.accepted);
  }
});

test("coded responses distinguish cancellation, replacement and repeat admission", () => {
  const used = { valid: false, status: "USED", matchId: 2 };
  assert.equal(
    checkInOutcome({ ...used, code: "ALREADY_USED" }, 2).title,
    "Already checked in",
  );
  assert.match(
    checkInOutcome({ ...used, code: "MATCH_CANCELLED" }, 2).message,
    /cancelled/,
  );
  assert.match(
    checkInOutcome({ valid: false, code: "REPLACED_QR" }, 2).message,
    /replaced/,
  );
  assert.equal(
    checkInOutcome({ ...used, valid: true, code: "WRONG_MATCH" }, 2).accepted,
    undefined,
  );
});
