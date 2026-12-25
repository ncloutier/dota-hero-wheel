import test from "node:test";
import assert from "node:assert/strict";
import { boundariesPassed } from "../static/click.mjs";

test("a boundary passes the pointer half a slice from center", () => {
  const step = Math.PI / 6;
  assert.equal(boundariesPassed(0, step), 0);
  assert.equal(boundariesPassed(step * 0.49, step), 0);
  assert.equal(boundariesPassed(step * 0.51, step), 1);
  assert.equal(boundariesPassed(step, step), 1);
});

test("a full turn passes one boundary per slice", () => {
  for (const count of [5, 12, 127]) {
    const step = Math.PI * 2 / count;
    assert.equal(boundariesPassed(Math.PI * 2 + step * 0.1, step), count);
  }
});
