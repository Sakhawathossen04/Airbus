import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parse, evaluate } from "../src/engine.js";
const raw = fs.readFileSync("public/Cabin.csv", "utf8"),
  rows = parse(raw);
const check = (values = {}) =>
  evaluate(rows, {
    target: 55,
    day: 54,
    cap: 3000,
    prep: true,
    crew: true,
    revisions: 1,
    blockers: 0,
    ...values,
  });
test("full fixture and finish days", () => {
  assert.equal(rows.length, 120);
  assert.deepEqual(
    check().plans.map((p) => p.finish),
    [62, 60, 59],
  );
});
test("resource and cost gates", () => {
  assert.equal(check().best.id, "B");
  assert.equal(check({ cap: 6000 }).best.id, "C");
  assert.equal(check({ prep: false }).best.id, "A");
  assert.equal(check({ crew: false, cap: 6000 }).best.id, "B");
});
test("no unnecessary spend", () =>
  assert.equal(check({ day: 40 }).best.id, "A"));
test("cyclic imports rejected", () =>
  assert.throws(() => parse(raw.replace("team0,,work", "team0,T006,work"))));
test("range guard", () =>
  assert.equal(check({ day: 64, target: 50 }).risk, null));
