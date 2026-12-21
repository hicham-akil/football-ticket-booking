import test from "node:test";
import assert from "node:assert/strict";
import { date, money, enumLabel } from "../src/shared/lib/formatters.js";

test("MAD amounts retain zero, cents, negative amounts and decimal strings", () => {
  for (const [amount, expected] of [
    [0, "MAD 0.00"],
    [0.01, "MAD 0.01"],
    [-25.5, "-MAD 25.50"],
    ["12345.67", "MAD 12,345.67"],
    [" 90 ", "MAD 90.00"],
  ]) {
    assert.equal(money(amount).replace(/\s/g, " "), expected);
  }
});

test("missing and invalid prices never become free tickets", () => {
  for (const value of [
    null,
    undefined,
    "",
    "  ",
    NaN,
    Infinity,
    false,
    [],
    "oops",
    "0x10",
  ]) {
    assert.equal(money(value), "—");
  }
});

test("dates use English month names and 24-hour browser time, preserving UTC instants", () => {
  const local = new Date(2026, 2, 5, 17, 7);
  assert.equal(date(local.getTime()), "5 Mar 2026, 17:07");
  assert.equal(date(local.toISOString()), date(local.getTime()));
  assert.equal(date("2026-03-05T17:07:00"), date("2026-03-05T18:07:00+01:00"));
  assert.equal(date("2024-02-29"), "29 Feb 2024");
  for (const value of [null, undefined, "", "2026-02-29", "invalid"]) {
    assert.equal(date(value), "Date to be confirmed");
  }
});

test("English labels distinguish account roles, match, ticket and payment states", () => {
  assert.equal(enumLabel("FOR_SALE"), "For sale");
  assert.equal(enumLabel("NOT_ATTEMPTED"), "Not attempted");
  assert.equal(enumLabel("PENALTY_SHOOTOUT"), "Penalty shootout");
  assert.equal(enumLabel("ADMIN"), "Administrator");
  for (const value of [null, "", "UNRECOGNIZED", "constructor"]) {
    assert.equal(enumLabel(value), "Unknown");
  }
});
