"""Generate fictional, calendar-relative demonstration records."""

import csv
from pathlib import Path

root = Path(__file__).parent
for case in ["Cabin", "Software", "Golden"]:
    rows = [
        ["delivery", 0, "supply", "", "release"],
        ["integration", 5, "integration", "delivery", "work"],
        ["review", 3, "quality", "integration", "gate"],
    ]
    if case == "Cabin":
        for i in range(117):
            rows.append(
                [
                    f"T{i:03}",
                    1 + i % 2,
                    "team" + str(i % 6),
                    "" if i < 6 else f"T{i - 6:03}",
                    "work",
                ]
            )
        rows[-1][4] = "gate"
    if case == "Software":
        rows[0][2] = "access"
        rows[1][2] = "development"
        rows[2][2] = "testing"
    with (root / (case + ".csv")).open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "days", "team", "after", "kind"])
        w.writerows(rows)
