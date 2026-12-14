# AeroSynapse

An independent, synthetic project recovery simulator. Compare a supplier delay against a fixed milestone, review constraints and record a decision. No company data, official endorsement or live integration.

## Web workspace

Use Node 22.12+ or 24. Run `npm ci`, `npm test`, then `npm run dev`. For Vercel, import the repository root as Vite with `npm run build` and output `dist`. No secrets or external database required.

Start on day 54 with a €3,000 cap. B recovers two days. Try €6,000 to enable C, then switch off preparation to force A. Inspect Tasks before approving. CSV imports use the three required rows in public/Golden.csv and optional extra tasks with space-separated dependencies. Additional tasks share team capacity. The browser schedules in dependency order and does not claim global optimality. The baseline uses the complete imported task set with a day-40 release. For custom schedules use the task table to inspect individual assignments.

Schedules and forecasts run in the browser. For built-in scenarios, Check against server sends day, target, cap, preparation and crew flags to /api/verify. The stateless Vercel function separately checks eligible options, days, costs and ranking. It does not authenticate users, store records or verify forecasts. Use Vercel for this optional endpoint. Plain Vite runs the workspace offline without the check. Decision history is local to this origin and browser profile. Export includes this scenario, its task inputs and the pinned comparison. Saved decision notes are excluded. Use synthetic information only. Clearing site data removes decisions.

## Optional local Python lab

From local/ on Python 3.12, create a virtual environment, install requirements.txt, run `python -m unittest -v` and `python run_local.py`. This separate original prototype uses FastAPI, SQLite, CP-SAT and a simpler operator screen. Keep it on localhost. Role selection is illustrative. It is excluded from Vercel builds.

Install local/ml/requirements.txt from the local folder with `python -m pip install -r ml/requirements.txt` and execute `python -m ml.train` to regenerate the two candidate models. Copy ml/model.json to ../src/model.json after evaluation to update the browser logistic baseline. Scores are trained on simulated margin, revisions and blockers. Completion shocks are sensitivity estimates, not operational predictions.


## Review workflow

Select a plan, pin it in Compare scenarios, then change budget or capacity. Inspect projected finish percentiles and Challenge this plan before deciding. Search the Tasks view by ID, team or predecessor. Print brief opens the browser print dialog. A pin is session-only. CSV data never goes to the verification endpoint. Forecast scores are demonstration data.

Run the UI smoke test after deployment with Python Playwright and Chromium installed: python tests/browser_audit.py https://aerosynapse-ai.vercel.app/ . This creates screenshots in an ignored folder using a fresh browser context. It tests no live customer data.

## Evidence and forecasting
Resolve a controlled release message in Evidence inbox before review. Changing the release or project invalidates the link. A simulated statement is not proof of supplier consent. The copilot ranks local record snippets by term matches. Guided mode adds prompts. Dependencies shows the explicit graph. The Python endpoint /api/forecast recomputes the browser score from numeric features only. It reads the frozen weights. It is not an independent validation dataset.

In local/, run python -m ml.calibration for the held-out descriptive bins. Optional local generation uses GET /v1/brief/{decision_id} with the demo role header. Set AERO_OLLAMA_MODEL to an installed model on loopback port 11434 before launching. It receives only two summary fields. Any generation requires review. Otherwise a deterministic template is used. Human testing, secure shared accounts and managed storage are outside this demonstrator.

## Optional private PostgreSQL profile
The public Vercel app is stateless. To test persistent storage in the separate local lab, from local/ install ops/requirements.txt and supply AERO_DATABASE_URL for a dedicated empty PostgreSQL database. Set AERO_PM_KEY, AERO_ANALYST_KEY and AERO_VIEWER_KEY to distinct random secrets of at least 32 ASCII characters. Generate each with Python secrets.token_hex(32). Do not reuse or commit credentials. The local browser asks for the corresponding role key. With no database URL and no keys set, use SQLite demo mode. These are shared role credentials for a single private test workspace, not enterprise accounts.

Alternatively set the three role variables and PG_PASS to separate random hex values, then run docker compose up --build inside local/. Keep the service bound to localhost. For the separate Linux smoke test install pgserver==0.1.4 and run python -m tests.check_postgres as a non-root user with port 55387 available. This launches an ephemeral test database and discards it on completion. Do not use production data.
