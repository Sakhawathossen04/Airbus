import Papa from "papaparse";
import model from "./model.json" with { type: "json" };

export function parse(text) {
  const { data, errors, meta } = Papa.parse(text.trim(), {
    header: true,
    skipEmptyLines: true,
  });
  if (
    !["id", "days", "team", "after", "kind"].every((k) =>
      meta.fields?.includes(k),
    )
  )
    throw Error("Required columns: id, days, team, after, kind.");
  if (errors.length || data.length < 3 || data.length > 200)
    throw Error("Use the sample CSV format with 3–200 rows.");
  const graph = new Map();
  for (const row of data) {
    const { id, team, days, after, kind } = row;
    if (
      ![id, team].every((t) => t && /^[\w-]{1,32}$/.test(t)) ||
      graph.has(id) ||
      !/^\d+$/.test(days) ||
      +days > 60 ||
      (+days === 0) !== (id === "delivery")
    )
      throw Error("Check IDs, durations and teams.");
    graph.set(id, {
      id,
      team,
      days: +days,
      after: after.trim().split(/\s+/).filter(Boolean),
      kind,
    });
  }
  for (const [key, n, dep, kind] of [
    ["delivery", 0, "", "release"],
    ["integration", 5, "delivery", "work"],
    ["review", 3, "integration", "gate"],
  ]) {
    const item = graph.get(key);
    if (
      !item ||
      item.days !== n ||
      item.after.join(" ") !== dep ||
      item.kind !== kind
    )
      throw Error("Keep the three reference tasks from the sample.");
  }
  const ordered = [],
    seen = new Set(),
    pending = new Set();
  function visit(k) {
    if (seen.has(k)) return;
    if (pending.has(k) || !graph.has(k))
      throw Error("Missing or circular dependency: " + k);
    pending.add(k);
    const item = graph.get(k);
    item.after.forEach(visit);
    pending.delete(k);
    seen.add(k);
    ordered.push(item);
  }
  graph.forEach((t) => visit(t.id));
  return ordered;
}

// Deterministic priority schedule, one simultaneous assignment per team.
function schedule(rows, day, index) {
  const busy = new Map(),
    ends = new Map();
  return rows.map((t) => {
    const start =
      t.id === "delivery"
        ? day
        : Math.max(busy.get(t.team) || 0, ...t.after.map((k) => ends.get(k)));
    const end = start + (t.id === "integration" ? [5, 3, 2][index] : t.days);
    if (t.days) busy.set(t.team, end);
    ends.set(t.id, end);
    return { ...t, start, end };
  });
}

export function evaluate(rows, s) {
  let seed = 27;
  const shocks = Array.from({ length: 1000 }, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const u = seed / 4294967296;
    return (
      Math.round(
        u < 0.25 ? Math.sqrt(36 * u) - 3 : 9 - Math.sqrt(108 * (1 - u)),
      ) +
      s.revisions +
      2 * s.blockers
    );
  }).sort((a, b) => a - b);
  const plans = [
    "Wait for delivery",
    "Prepare in advance",
    "Add a second crew",
  ].map((name, i) => {
    const cost = [0, 2000, 6000][i],
      reason =
        cost > s.cap
          ? "Over budget"
          : i && !s.prep
            ? "No prep slot"
            : i === 2 && !s.crew
              ? "No extra crew"
              : "";
    const tasks = schedule(rows, s.day, i),
      finish = Math.max(...tasks.map((t) => t.end));
    return {
      id: "ABC"[i],
      name,
      cost,
      reason,
      tasks,
      finish,
      late: Math.max(finish - s.target, 0),
      p50: finish + shocks[499],
      p90: finish + shocks[899],
    };
  });
  const best = plans
    .filter((p) => !p.reason)
    .sort((a, b) => a.late - b.late || a.cost - b.cost)[0];
  const margin = s.target - plans[0].finish;
  const factors = { margin, revisions: s.revisions, blockers: s.blockers };
  const z = Object.entries(factors).reduce(
    (sum, [key, v]) => sum + model.weights[key] * v,
    model.intercept,
  );
  const risk =
    margin >= -14 && margin <= 20
      ? (100 / (1 + Math.exp(-z))).toFixed(1)
      : null;
  const tasks = schedule(rows, 40, 0);
  const original = { tasks, finish: Math.max(...tasks.map((t) => t.end)) };
  return { plans, best, risk, margin, original };
}
