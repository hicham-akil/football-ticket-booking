import test from "node:test";
import assert from "node:assert/strict";
import {
  resourceValues,
  phonePattern,
  fieldLimit,
} from "../src/shared/lib/formFields.js";

test("user PATCH retains an explicit cleared phone and omits blank password", () => {
  const form = new URLSearchParams("phone=&password=&firstName=Test");
  assert.deepEqual(resourceValues(form, "users", true), { phone: "", firstName: "Test" });
  assert.deepEqual(resourceValues(form, "users", false), { firstName: "Test" });
  assert.deepEqual(
    resourceValues(new URLSearchParams("rowCount=2&seatsPerRow=5"), "zones"),
    { rowCount: 2, seatsPerRow: 5 },
  );
});

test("field limits match the API", () => {
  assert.equal(fieldLimit("stadiums", "name"), 100);
  assert.equal(fieldLimit("competitions", "name"), 80);
  assert.equal(fieldLimit("zones", "name"), 40);
  const valid = new RegExp("^" + phonePattern + "$");
  assert.ok(valid.test("+212612345678"));
  assert.ok(!valid.test("0612345678"));
});
