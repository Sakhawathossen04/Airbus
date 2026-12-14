import model from "./model.json" with { type: "json" };
// Only extract unambiguous confirmations. Never apply without human review.
export function candidate(text) {
  const clean = text.trim();
  const m =
    /^(?:supplier|planner|procurement|engineering)?\s*(?::|—|-)?\s*(?:confirmed|confirms)\s+(?:(?:release|delivery|arrival)\s+)?(?:on\s+)?day\s+(\d{2})[.!]?$/i.exec(
      clean,
    );
  return m && +m[1] >= 40 && +m[1] <= 64 ? Number(m[1]) : null;
}
export function factors(result, state) {
  return Object.entries({
    margin: result.margin,
    revisions: state.revisions,
    blockers: state.blockers,
  }).map(([key, value]) => ({
    key,
    value,
    weight: model.weights[key],
    term: value * model.weights[key],
  }));
}
export function retrieve(q, docs) {
  const tokens = new Set(
    q
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.filter(
        (w) =>
          w.length > 2 &&
          !["the", "and", "how", "for", "are", "can"].includes(w),
      ),
  );
  return docs
    .map(([title, body]) => ({
      title,
      body,
      score: [...tokens].filter((w) =>
        (title + " " + body).toLowerCase().includes(w),
      ).length,
    }))
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
