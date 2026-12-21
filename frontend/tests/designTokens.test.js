import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
const palette = new Map(
  [...css.matchAll(/--color-([\w-]+):\s*#([\da-f]{6});/gi)].map(([, key, hex]) => [
    key,
    hex,
  ]),
);

function luminance(hex) {
  const [r, g, b] = hex.match(/../g).map((pair) => {
    const c = parseInt(pair, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function checkContrast(text, surface) {
  assert.ok(palette.has(text), "Missing text token " + text);
  assert.ok(palette.has(surface), "Missing surface token " + surface);
  const a = luminance(palette.get(text));
  const b = luminance(palette.get(surface));
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  assert.ok(ratio >= 4.5, text + " on " + surface + " has contrast " + ratio);
}

test("FootPass body text, secondary text and action pairs meet AA contrast", () => {
  for (const text of ["ink", "secondary", "subdued", "accent"])
    checkContrast(text, "canvas");
  checkContrast("secondary", "soft");
  checkContrast("canvas", "action");
  checkContrast("on-dark", "action");
});

test("transaction status text is readable on white and corresponding tinted fills", () => {
  for (const state of ["success", "warning", "danger"]) {
    checkContrast(state, "canvas");
    checkContrast(state, state + "-soft");
  }
});
