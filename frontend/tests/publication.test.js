import test from "node:test";
import assert from "node:assert/strict";
import {
  assignedStadium,
  publicationPayload,
  zoneError,
} from "../src/features/admin/model/publication.js";

const match = { stadiumName: "City Stadium", stadiumCity: "Rabat", stadiumCountry: "MA" };
const stadium = { id: 7, name: "City Stadium", city: "Rabat", country: "MA" };
const other = { ...stadium, id: 8, city: "Tangier" };
const north = { id: 21, stadiumId: 7, name: "North", totalSeats: 50 };
const south = { ...north, id: 22, name: "South" };

test("stadium ID takes precedence and never falls back to a different venue", () => {
  const current = { ...match, stadiumId: 8 };
  assert.equal(assignedStadium(current, [stadium, other]).stadium, other);
  assert.ok(assignedStadium(current, [stadium]).error);
  assert.ok(assignedStadium({ ...match, stadiumId: null }, [stadium]).error);
});

function prices() {
  const form = new FormData();
  form.set("zone-21", "75.50");
  form.set("zone-22", "100");
  form.set("cap", "4");
  return form;
}

test("uses the unique assigned stadium, including city and country", () => {
  assert.equal(assignedStadium(match, [other, stadium]).stadium.id, 7);
  assert.equal(
    assignedStadium({ ...match, stadiumCity: "Tangier" }, [stadium, other]).stadium.id,
    8,
  );
  assert.equal(
    assignedStadium({ stadiumName: " city stadium " }, [stadium]).stadium.id,
    7,
  );
  assert.ok(assignedStadium(match, [{ ...stadium, country: "GB" }]).error);
});

test("missing or ambiguous venue metadata never selects a default", () => {
  assert.ok(assignedStadium({}, [stadium]).error);
  assert.ok(assignedStadium({ stadiumName: stadium.name }, [stadium, other]).error);
  for (const data of [null, [], [null], [other], [{ ...stadium, id: null }]]) {
    assert.ok(assignedStadium(match, data).error);
  }
});

test("rejects missing, foreign, duplicate and incomplete zones after a stadium switch", () => {
  for (const zones of [
    null,
    [],
    [null],
    [north, north],
    [{ ...north, id: null }],
    [north, { ...south, stadiumId: 8 }],
    [{ ...north, stadiumId: undefined }],
  ]) {
    assert.ok(zoneError(7, zones));
    assert.throws(() => publicationPayload(7, zones, prices()));
  }
  assert.ok(zoneError(8, [north, south]));
});

test("valid submission keeps the API shape and maps each price by zone ID", () => {
  assert.deepEqual(publicationPayload(7, [south, north], prices()), {
    zonePrices: [
      { zoneId: 22, price: 100 },
      { zoneId: 21, price: 75.5 },
    ],
    maxTicketsPerUser: 4,
  });
});

test("stale, missing, duplicate and invalid price fields cannot be submitted", () => {
  for (const value of ["", "-1", "0.001", "bad", "100000000"]) {
    const form = prices();
    form.set("zone-21", value);
    assert.throws(() => publicationPayload(7, [north, south], form));
  }
  const form = prices();
  assert.throws(() => publicationPayload(7, [north], form));
  form.append("zone-22", "90");
  assert.throws(() => publicationPayload(7, [north, south], form));
  form.delete("zone-22");
  assert.throws(() => publicationPayload(7, [north, south], form));
  for (const cap of ["invalid", "0", "1.5", "11"]) {
    const input = prices();
    input.set("cap", cap);
    assert.throws(() => publicationPayload(7, [north, south], input));
  }
});

test("free admission and an unchanged limit omit the optional cap", () => {
  const form = prices();
  form.set("zone-21", "0.00");
  form.set("cap", "");
  assert.deepEqual(publicationPayload(7, [north, south], form), {
    zonePrices: [
      { zoneId: 21, price: 0 },
      { zoneId: 22, price: 100 },
    ],
  });
});
