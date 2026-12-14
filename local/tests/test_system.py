import os, tempfile, unittest
from pathlib import Path

tmp = tempfile.TemporaryDirectory()
os.environ["AERO_DB"] = str(Path(tmp.name) / "test.db")
from fastapi.testclient import TestClient
from services.api.app import app
from packages.engine.core import ROOT, run, graph

client = TestClient(app)
text = (ROOT / "data/Golden.csv").read_text()


def post(url, data, role="pm"):
    token = client.get("/v1/session/" + role).json()["token"]
    return client.post(
        "/v1/" + url, json=data, headers={"X-Demo": "local", "X-Session": token}
    )


body = dict(day=54, source="Confirmed day 54", confirmed=True, cap=3000)


class Checks(unittest.TestCase):
    def test_schedules(self):
        for day in (40, 47, 54, 61):
            for i in range(3):
                p = run(text, day, 6000, True, True)["plans"][i]
                self.assertEqual(p["finish"], day + [8, 6, 5][i])
                self.assertEqual(
                    p["schedule"]["review"][1] - p["schedule"]["review"][0], 3
                )

    def test_resource(self):
        self.assertEqual(run(text, 54, 6000, False, True)["best"], "A")
        self.assertEqual(run(text, 54, 6000, True, False)["best"], "B")
        self.assertEqual(run(text, 54, 6000, True, True)["best"], "C")

    def test_transfer(self):
        for case in ["Cabin", "Software"]:
            self.assertEqual(
                run((ROOT / f"data/{case}.csv").read_text(), 54, 3000, True, True)[
                    "best"
                ],
                "B",
            )

    def test_invalid(self):
        for bad in [
            text.replace("delivery,work", "review,work"),
            text.replace("delivery,work", "missing,work"),
            text.replace("review,3", "review,0"),
        ]:
            with self.assertRaises(ValueError):
                graph(bad)

    def test_source(self):
        for s in ["Not day 54", "Day 55", "Day 54 or day 55", "maybe day 54"]:
            self.assertEqual(post("runs", dict(body, source=s)).status_code, 422)
        self.assertEqual(post("runs", body, "viewer").status_code, 403)

    def test_decision(self):
        a = post("runs", body).json()["id"]
        b = post("runs", body).json()["id"]
        x = dict(run_id=a, choice="B", note="Escalate delay", action="Approve")
        self.assertEqual(post("decisions", x).status_code, 409)
        x["run_id"] = b
        self.assertEqual(post("decisions", x, "analyst").status_code, 403)
        self.assertEqual(post("decisions", dict(x, choice="C")).status_code, 422)
        self.assertEqual(post("decisions", x).status_code, 200)
        self.assertEqual(post("decisions", x).status_code, 409)

    def test_report_history_and_retrieval(self):
        token = client.get("/v1/session/pm").json()["token"]
        headers = {"X-Session": token}
        key = post("runs", body).json()["id"]
        self.assertEqual(
            client.get(f"/v1/runs/{key}", headers=headers).json()["best"], "B"
        )
        for action in ("Approve", "Reject", "Revise"):
            run_id = post("runs", body).json()["id"]
            saved = post(
                "decisions",
                dict(run_id=run_id, choice="B", action=action, note="Check timing"),
            ).json()["id"]
            report = client.get(f"/v1/reports/{saved}", headers=headers).json()
            self.assertIn(action, report["Executive"])
            self.assertEqual(report["Evidence"], body["source"])
            self.assertEqual(
                client.get("/v1/history", headers=headers).json()[0]["id"], saved
            )

    def test_local_draft(self):
        from services.api.brief import draft
        from unittest.mock import patch

        with patch.dict(os.environ, {"AERO_OLLAMA_MODEL": ""}):
            self.assertEqual(
                draft({"Executive": "E", "Engineering": "D"})["mode"], "template"
            )
