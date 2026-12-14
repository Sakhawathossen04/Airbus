// Independent arithmetic for the fixed release -> integration -> review case.
// No user notes, project files or identities are needed by this endpoint.
export function verify(params) {
  const num = (key, min, max) => {
    const raw = params.get(key);
    if (
      params.getAll(key).length !== 1 ||
      !/^\d{1,5}$/.test(raw) ||
      +raw < min ||
      +raw > max
    )
      throw Error(key);
    return Number(raw);
  };
  const day = num("day", 40, 64),
    target = num("target", 50, 70),
    cap = num("cap", 0, 10000);
  const prep = num("prep", 0, 1),
    crew = num("crew", 0, 1);
  const options = [{ id: "A", cost: 0, days: 5 }];
  if (prep && cap >= 2000) options.push({ id: "B", cost: 2000, days: 3 });
  if (prep && crew && cap >= 6000)
    options.push({ id: "C", cost: 6000, days: 2 });
  const plans = options.map((p) => ({
    ...p,
    finish: day + p.days + 3,
    late: Math.max(0, day + p.days + 3 - target),
  }));
  plans.sort((a, b) => a.late - b.late || a.cost - b.cost);
  return { best: plans[0].id, plans };
}
export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET")
    return res.status(405).json({ error: "GET required" });
  try {
    const query = new URL(req.url, "https://localhost").searchParams;
    return res.status(200).json(verify(query));
  } catch {
    return res
      .status(400)
      .json({ error: "Expected day, target, cap, prep and crew in range." });
  }
}
