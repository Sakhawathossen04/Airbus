"""Train on synthetic project families. Hold out entire templates."""

import json, random, hashlib
from pathlib import Path
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss
from xgboost import XGBClassifier

root = Path(__file__).resolve().parents[1]
features = ["margin", "revisions", "blockers"]


def generate():
    r = random.Random(2026)
    rows = []
    for t in range(100):
        base = r.randint(-8, 14)
        for j in range(10):
            margin = base + r.randint(-6, 6)
            rev = r.randint(0, 4)
            blocks = r.randint(0, 3)
            noise = round(r.triangular(-3, 9, 0)) + rev + 2 * blocks
            rows.append(
                [t, j, margin, rev, blocks, noise - margin, int(noise > margin)]
            )
    return pd.DataFrame(
        rows, columns=["template", "variant", *features, "finish_minus_due", "late"]
    )


if __name__ == "__main__":
    df = generate()
    path = root / "data/cohort.csv"
    df.to_csv(path, index=False)
    X = df[features]
    y = df.late
    results = {}
    for name, m in [
        ("logistic", LogisticRegression()),
        (
            "tree",
            XGBClassifier(
                n_estimators=60,
                max_depth=3,
                learning_rate=0.1,
                n_jobs=1,
                random_state=7,
            ),
        ),
    ]:
        m.fit(X[:700], y[:700])
        val = m.predict_proba(X[700:850])[:, 1]
        test = m.predict_proba(X[850:])[:, 1]
        results[name] = {
            "validation_AP": float(average_precision_score(y[700:850], val)),
            "validation_Brier": float(brier_score_loss(y[700:850], val)),
            "test_AP": float(average_precision_score(y[850:], test)),
            "test_Brier": float(brier_score_loss(y[850:], test)),
        }
        if name == "logistic":
            weights = dict(
                intercept=m.intercept_[0], weights=dict(zip(features, m.coef_[0]))
            )
        else:
            m.save_model(root / "ml/tree.json")
    results["cohort_sha256"] = hashlib.sha256(path.read_bytes()).hexdigest()
    results["baseline_AP"] = float(
        average_precision_score(y[850:], (df.margin[850:] < 0).astype(int))
    )
    for file, obj in [("evaluation", results), ("model", weights)]:
        (root / f"ml/{file}.json").write_text(json.dumps(obj, indent=2))
    print(results)
