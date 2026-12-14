from packages.engine.core import run, ROOT
from time import perf_counter
from statistics import median

text = (ROOT / "data/Cabin.csv").read_text()
times = []
for _ in range(20):
    t = perf_counter()
    r = run(text, 54, 6000, True, True)
    times.append(perf_counter() - t)
    assert [p["finish"] for p in r["plans"]] == [62, 60, 59]
print("Synthetic 120 tasks / 3 options / 20 engine runs, Linux CPU")
print("Median %.4fs | nearest-rank p95 %.4fs" % (median(times), sorted(times)[18]))
