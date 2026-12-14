"""Optional isolated smoke test. Run in a fresh process with pgserver installed."""

import os, tempfile, secrets
import pgserver
from fastapi.testclient import TestClient

with tempfile.TemporaryDirectory() as tmp:
    import subprocess
    from pathlib import Path

    bindir = Path(pgserver.__file__).parent / "pginstall/bin"
    password = secrets.token_hex(24)
    pwfile = Path(tmp) / "password"
    pwfile.write_text(password + "\n")
    data = Path(tmp) / "db"
    subprocess.run(
        [
            bindir / "initdb",
            "-D",
            data,
            "-U",
            "postgres",
            "-A",
            "scram-sha-256",
            "--pwfile",
            pwfile,
            "--no-locale",
            "-E",
            "UTF8",
        ],
        check=True,
    )
    subprocess.run(
        [
            bindir / "pg_ctl",
            "-D",
            data,
            "-l",
            Path(tmp) / "log",
            "-o",
            "-h 127.0.0.1 -p 55387 -c unix_socket_directories=''",
            "-w",
            "start",
        ],
        check=True,
    )
    try:
        os.environ["AERO_DATABASE_URL"] = (
            f"postgresql://postgres:{password}@127.0.0.1:55387/postgres"
        )
        keys = {r: secrets.token_hex(32) for r in ("viewer", "analyst", "pm")}
        for r, v in keys.items():
            os.environ["AERO_" + r.upper() + "_KEY"] = v
        from services.api.app import app

        c = TestClient(app)

        def headers(r):
            return {"X-Demo": "local", "X-Session": keys[r]}

        assert c.get("/v1/session/pm").json() == {"restricted": True}
        assert c.get("/v1/history").status_code == 403
        body = {"day": 54, "source": "Confirmed day 54", "confirmed": True, "cap": 3000}
        assert (
            c.post("/v1/runs", json=body, headers=headers("viewer")).status_code == 403
        )
        run = c.post("/v1/runs", json=body, headers=headers("analyst")).json()
        assert run["best"] == "B"
        choice = {
            "run_id": run["id"],
            "note": "Confirm slot",
            "action": "Revise",
            "choice": "B",
        }
        assert (
            c.post("/v1/decisions", json=choice, headers=headers("analyst")).status_code
            == 403
        )
        assert (
            c.post("/v1/decisions", json=choice, headers=headers("pm")).status_code
            == 200
        )
        assert (
            c.post("/v1/decisions", json=choice, headers=headers("pm")).status_code
            == 409
        )
        assert (
            c.get("/v1/history", headers=headers("viewer")).json()[0]["choice"] == "B"
        )
        print("PASS: PostgreSQL isolated role, decision, duplicate and history checks")
    finally:
        subprocess.run(
            [bindir / "pg_ctl", "-D", data, "-m", "fast", "-w", "stop"], check=True
        )
