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
import { verify } from "../api/verify.js";
test("cross-check server and client on 144 scenarios", () => {
  for (const day of [40, 49, 54, 64])
    for (const target of [50, 55, 70])
      for (const cap of [0, 2000, 6000])
        for (const prep of [0, 1])
          for (const crew of [0, 1]) {
            const a = { day, target, cap, prep, crew };
            const ref = verify(new URLSearchParams(a)),
              client = check(a);
            assert.equal(ref.best, client.best.id);
            for (const p of ref.plans)
              assert.equal(
                p.finish,
                client.plans.find((c) => p.id === c.id).finish,
              );
          }
});
test("invalid verification queries fail closed", () => {
  for (const query of [
    "",
    "day=abc",
    "day=54&day=40&target=55&cap=3000&crew=1&prep=1",
    "day=90&target=55&cap=3000&crew=1&prep=1",
  ])
    assert.throws(() => verify(new URLSearchParams(query)));
});
test("custom baseline includes long parallel work", () => {
  const tasks = parse(raw.trim() + "\nextra,60,other,,work");
  assert.equal(
    evaluate(tasks, {
      day: 54,
      cap: 3000,
      prep: true,
      target: 55,
      revisions: 1,
      blockers: 0,
    }).original.finish,
    60,
  );
});
test("fails with useful guidance on wrong schema", () =>
  assert.throws(() => parse(raw.replace("after", "blockedBy")), /columns/));
import { candidate, retrieve, factors } from "../src/evidence.js";
test("120 constructed message checks across five syntax families", () => {
  for (let day = 40; day < 64; day++) {
    assert.equal(
      candidate("Supplier: confirmed release on day " + day + "."),
      day,
    );
    assert.equal(candidate("Planner confirms delivery day " + day), day);
    for (const t of [
      "Maybe day " + day,
      "Not confirmed day " + day,
      "Confirmed day " + day + " or day 64",
    ])
      assert.equal(candidate(t), null);
  }
});
test("retrieve matches and abstain", () => {
  assert.equal(
    retrieve("quality", [["quality review", "three days"]])[0].body,
    "three days",
  );
  assert.equal(retrieve("missing", [["review", "three days"]]).length, 0);
});
test("negative float raises the synthetic score", () =>
  assert.ok(factors(check(), { revisions: 1, blockers: 0 })[0].term > 0));
