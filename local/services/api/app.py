"""Local, single-project review service. Only bind on loopback."""

import os, sqlite3, json, secrets, re
from contextlib import closing
from fastapi import FastAPI, HTTPException, Request, Depends
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field
from typing import Literal
from packages.engine.core import ROOT, run

app = FastAPI(title="AeroSynapse local")
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
)
db = os.getenv("AERO_DB", str(ROOT / "ops/reviews.sqlite"))
tokens = {role: secrets.token_urlsafe() for role in ("viewer", "analyst", "pm")}


def connect():
    conn = sqlite3.connect(db, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


with closing(connect()) as c:
    c.executescript("""
    CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY,inputs TEXT,result TEXT,created DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS decisions(id INTEGER PRIMARY KEY,run_id INTEGER UNIQUE,choice TEXT,action TEXT,note TEXT,created DEFAULT CURRENT_TIMESTAMP);
    """)


def auth(request: Request):
    token = request.headers.get("X-Session", "")
    for role, t in tokens.items():
        if secrets.compare_digest(t, token):
            return role
    raise HTTPException(403, "Choose a demo role")


@app.middleware("http")
async def local(request, call_next):
    if request.method == "POST" and request.headers.get("X-Demo") != "local":
        return JSONResponse({"detail": "Local client required"}, 403)
    return await call_next(request)


@app.get("/v1/session/{role}")
def session(role: Literal["pm", "analyst", "viewer"]):
    return {"token": tokens[role]}


class Inputs(BaseModel):
    project: Literal["Cabin", "Software", "Golden"] = "Cabin"
    csv: str = Field("", max_length=50000)
    source: str = Field(max_length=500)
    day: int = Field(ge=35, le=100)
    cap: int = Field(ge=0, le=100000)
    prep: bool = True
    crew: bool = True
    confirmed: bool = False
    revisions: int = Field(1, ge=0, le=4)
    blockers: int = Field(0, ge=0, le=3)


@app.post("/v1/runs")
def calculate(x: Inputs, role=Depends(auth)):
    if role == "viewer":
        raise HTTPException(403, "Analyst or PM required")
    matches = re.findall(r"\bday\s+(\d+)\b", x.source.lower())
    if (
        not x.confirmed
        or matches != [str(x.day)]
        or re.search(
            r"\b(not|tentative|maybe|unconfirmed|possibly|pending)\b", x.source, re.I
        )
    ):
        raise HTTPException(
            422, "Resolve the source first. Use one confirmed day and matching number."
        )
    x.csv = x.csv or (ROOT / "data" / (x.project + ".csv")).read_text()
    try:
        result = run(x.csv, x.day, x.cap, x.prep, x.crew, x.revisions, x.blockers)
    except ValueError as e:
        raise HTTPException(422, str(e))
    with closing(connect()) as c, c:
        key = c.execute(
            "insert into runs(inputs,result) values (?,?)",
            (x.model_dump_json(), json.dumps(result)),
        ).lastrowid
    return dict(id=key, **result)


@app.get("/v1/runs/{key}")
def read(key: int, role=Depends(auth)):
    with closing(connect()) as c:
        row = c.execute("select * from runs where id=?", (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Unknown run")
        return dict(
            id=key, inputs=json.loads(row["inputs"]), **json.loads(row["result"])
        )


class Decision(BaseModel):
    run_id: int
    choice: Literal["A", "B", "C"]
    action: Literal["Approve", "Reject", "Revise"]
    note: str = Field(min_length=5, max_length=400)


@app.post("/v1/decisions")
def commit(x: Decision, role=Depends(auth)):
    if role != "pm":
        raise HTTPException(403, "Project manager only")
    if len(x.note.strip()) < 5:
        raise HTTPException(422, "Explain your decision")
    with closing(connect()) as c, c:
        c.execute("begin immediate")
        row = c.execute("select * from runs order by id desc limit 1").fetchone()
        if not row or x.run_id != row["id"]:
            raise HTTPException(409, "Stale run. Recalculate.")
        opt = json.loads(row["result"])["plans"]["ABC".index(x.choice)]
        if opt["reason"]:
            raise HTTPException(422, "Unavailable option")
        try:
            key = c.execute(
                "insert into decisions(run_id,choice,action,note) values (?,?,?,?)",
                (x.run_id, x.choice, x.action, x.note),
            ).lastrowid
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Decision already recorded")
        return {"id": key}


@app.get("/v1/history")
def history(role=Depends(auth)):
    with closing(connect()) as c:
        return [
            dict(r)
            for r in c.execute("select * from decisions order by id desc limit 50")
        ]


@app.get("/v1/reports/{key}")
def report(key: int, role=Depends(auth)):
    with closing(connect()) as c:
        row = c.execute("select * from decisions where id=?", (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Unknown decision")
        r = read(row["run_id"], role)
        p = r["plans"]["ABC".index(row["choice"])]
        return {
            "Executive": f"SYNTHETIC / {r['inputs']['project']} / {row['action']} {row['choice']} / €{p['cost']} / {p['late']} days late",
            "Engineering": f"Run {r['id']} / finish day {p['finish']} / quality {p['schedule']['review']} / "
            + ("Escalate residual delay" if p["late"] else "Check readiness"),
            "Evidence": r["inputs"]["source"],
            "PM rationale": row["note"],
            "Recorded UTC": row["created"],
        }


@app.get("/v1/brief/{key}")
def summary(key: int, role=Depends(auth)):
    from services.api.brief import draft

    return draft(report(key, role))


app.mount("/", StaticFiles(directory=ROOT / "apps/web", html=True))
