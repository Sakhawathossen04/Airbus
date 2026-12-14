import csv, io, json, math, random, re
from pathlib import Path
import networkx as nx
from ortools.sat.python import cp_model

ROOT = Path(__file__).resolve().parents[2]
MODEL = json.loads((ROOT / "ml/model.json").read_text())


def graph(text):
    g = nx.DiGraph()
    rows = list(csv.DictReader(io.StringIO(text.lstrip("\ufeff"))))
    if not 3 <= len(rows) <= 200:
        raise ValueError("Expected 3 to 200 tasks")
    for row in rows:
        task = row.get("id", "")
        if (
            not all(
                re.fullmatch(r"[A-Za-z0-9_-]{1,32}", k or "")
                for k in (task, row.get("team"))
            )
            or task in g
        ):
            raise ValueError("Invalid or duplicate task ID or team")
        if (
            not (row.get("days") or "").isdigit()
            or not int(task != "delivery") <= int(row["days"]) <= 60
        ):
            raise ValueError("Check duration for " + task)
        g.add_node(task, d=int(row["days"]), team=row["team"], kind=row.get("kind"))
    for row in rows:
        for p in (row.get("after") or "").split():
            if p not in g:
                raise ValueError("Unknown dependency " + p)
            g.add_edge(p, row["id"])
    if not nx.is_directed_acyclic_graph(g):
        raise ValueError("Cycle involving " + str(nx.find_cycle(g)[0]))
    for task, days, kind, parents in [
        ("delivery", 0, "release", set()),
        ("integration", 5, "work", {"delivery"}),
        ("review", 3, "gate", {"integration"}),
    ]:
        if (
            task not in g
            or g.nodes[task]["d"] != days
            or g.nodes[task]["kind"] != kind
            or set(g.predecessors(task)) != parents
        ):
            raise ValueError("Preserve the demo contract for " + task)
    return g


def solve(g, day, mode):
    model = cp_model.CpModel()
    starts = {}
    ends = {}
    teams = {}
    for task, a in g.nodes(data=True):
        dur = (5, 3, 2)[mode] if task == "integration" else a["d"]
        start = starts[task] = model.new_int_var(0, 13000, "s" + task)
        ends[task] = start + dur
        if dur:
            teams.setdefault(a["team"], []).append(
                model.new_fixed_size_interval_var(start, dur, task)
            )
    model.add(starts["delivery"] == day)
    for a, b in g.edges:
        model.add(ends[a] <= starts[b])
    for jobs in teams.values():
        model.add_no_overlap(jobs)
    finish = model.new_int_var(0, 13000, "finish")
    model.add_max_equality(finish, list(ends.values()))
    model.minimize(finish)
    solver = cp_model.CpSolver()
    solver.parameters.num_workers = 1
    solver.parameters.max_time_in_seconds = 1.5
    status = solver.solve(model)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return None
    schedule = {k: [solver.value(starts[k]), solver.value(ends[k])] for k in starts}
    if mode:
        schedule["advance_prep"] = [day - 2, day]
    return dict(
        finish=solver.value(finish),
        schedule=schedule,
        optimal=status == cp_model.OPTIMAL,
    )


def run(text, day, cap, prep, crew, revisions=1, blockers=0, seed=27):
    g = graph(text)
    rng = random.Random(seed)
    shocks = [
        round(rng.triangular(-3, 9, 0)) + revisions + 2 * blockers for _ in range(1000)
    ]
    plans = []
    for i, cost in enumerate([0, 2000, 6000]):
        reason = (
            "Over budget"
            if cost > cap
            else "Preparation unavailable"
            if i and not prep
            else "Extra crew unavailable"
            if i == 2 and not crew
            else ""
        )
        res = None if reason else solve(g, day, i)
        opt = dict(key="ABC"[i], cost=cost, reason=reason)
        if not res:
            opt["reason"] = reason or "No schedule verified"
        else:
            # Sensitivity to a shared residual project completion shock, not full rescheduling.
            finish = res["finish"]
            samples = sorted(finish + x for x in shocks)
            opt.update(
                res, p50=samples[499], p90=samples[899], late=max(0, finish - 55)
            )
        plans.append(opt)
    valid = [p for p in plans if not p["reason"]]
    if not valid or plans[0]["reason"]:
        raise ValueError("No reference schedule available")
    best = min(valid, key=lambda p: (p["late"], p["cost"]))
    vals = dict(margin=55 - plans[0]["finish"], revisions=revisions, blockers=blockers)
    z = MODEL["intercept"] + sum(v * MODEL["weights"][k] for k, v in vals.items())
    risk = round(100 / (1 + math.exp(-z)), 1) if -14 <= vals["margin"] <= 20 else None
    return dict(
        plans=plans,
        best=best["key"],
        risk=risk,
        features=vals,
        seed=seed,
        tasks=len(g),
        edges=list(g.edges),
    )
