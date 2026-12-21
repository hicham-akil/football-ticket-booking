import test from "node:test";
import assert from "node:assert/strict";
import { returnPath } from "../src/app/routes/returnPath.js";

const routes = ["/orders", "/tickets/:id", "/profile"];
const destination = (from) => returnPath(from, routes, "/matches");

test("keeps permitted paths, dynamic segments, filters and fragments intact", () => {
  for (const path of ["/profile", "/orders?page=2#past", "/tickets/42?name=A%20B#qr"]) {
    assert.equal(destination(path), path);
  }
});

test("rejects external, malformed and ambiguous redirect targets", () => {
  for (const from of [
    undefined,
    null,
    42,
    { pathname: "/profile" },
    "",
    "profile",
    "//example.invalid",
    "https://example.invalid",
    "javascript:alert(1)",
    "/\\example.invalid",
    "/tickets/..",
    "/tickets/%2e%2e",
    "/tickets/%2F",
    "/tickets/%5c",
    "/tickets/1\n",
    "/tickets/1#x\t",
  ]) {
    assert.equal(destination(from), "/matches");
  }
});

test("login loops, unknown paths and disallowed roles use the supplied default", () => {
  for (const path of ["/login", "/unknown", "/admin", "/kpi", "/profile/extra"]) {
    assert.equal(destination(path), "/matches");
  }
  assert.equal(returnPath("/orders", ["/admin", "/kpi"], "/admin"), "/admin");
});
