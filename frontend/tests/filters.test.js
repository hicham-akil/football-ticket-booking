import test from "node:test";
import assert from "node:assert/strict";
import { filterQuery, dayBoundary } from "../src/shared/lib/filters.js";

const params = (s, resale) => filterQuery(new URLSearchParams(s), resale);

test("local date range maps to the corresponding UTC instants", () => {
  const { query } = params("from=2026-03-22T00:00:00&to=2026-03-22");
  assert.equal(query.get("from") + "Z", new Date(2026, 2, 22).toISOString());
  assert.equal(
    query.get("to") + "Z",
    new Date(2026, 2, 22, 23, 59, 59, 999).toISOString(),
  );
  assert.equal(dayBoundary("2025-02-29", false), null);
  assert.ok(params("from=2026-01-02&to=2026-01-01").error);
});

test("page numbers, identifiers, amounts and request scope are validated", () => {
  for (const page of ["-1", "NaN", "2.5", "2147483648"])
    assert.equal(params("page=" + page).page, 0);
  assert.ok(params("teamId=-1").error);
  assert.ok(params("matchId=oops", true).error);
  assert.ok(params("minPrice=9&maxPrice=2", true).error);
  assert.ok(params("minPrice=0.003", true).error);
  const { query, error } = params(
    "page=2&matchId=42&maxPrice=0&status=SOLD&size=99",
    true,
  );
  assert.equal(error, "");
  assert.equal(query.get("matchId"), "42");
  assert.equal(query.get("status"), "ACTIVE");
  assert.equal(query.get("size"), "12");
});
