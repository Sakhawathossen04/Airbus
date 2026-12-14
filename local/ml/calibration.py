"""Descriptive calibration on the fixed synthetic holdout, no refitting."""

from pathlib import Path
import json, math, csv

root = Path(__file__).resolve().parents[1]
model = json.loads((root / "ml/model.json").read_text())
rows = list(csv.DictReader((root / "data/cohort.csv").open()))[850:]
scores = [
    (
        1
        / (
            1
            + math.exp(
                -model["intercept"]
                - sum(v * int(r[k]) for k, v in model["weights"].items())
            )
        ),
        int(r["late"]),
    )
    for r in rows
]
print("Lower edge,Count,Mean forecast,Observed late share")
for i in range(5):
    pairs = [(x, y) for x, y in scores if i / 5 <= x < (i + 1) / 5]
    if pairs:
        print(
            i / 5,
            len(pairs),
            *[round(sum(col) / len(col), 4) for col in zip(*pairs)],
            sep=",",
        )
