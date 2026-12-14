# AeroSynapse

An independent, synthetic project recovery simulator. Compare a supplier delay against a fixed milestone, review constraints and record a decision. No company data, official endorsement or live integration.

## Web workspace

Use Node 22.12+ or 24. Run `npm ci`, `npm test`, then `npm run dev`. For Vercel, import the repository root as Vite with `npm run build` and output `dist`. No secrets or external database required.

Start on day 54 with a €3,000 cap. B recovers two days. Try €6,000 to enable C, then switch off preparation to force A. Inspect Tasks before approving. CSV imports use the three required rows in public/Golden.csv and optional extra tasks with space-separated dependencies. Additional tasks share team capacity. The browser schedules in dependency order and does not claim global optimality. The schedule plot uses a day-48 reference from the original three-task case. For custom schedules use the task table to inspect individual assignments.

All computation runs in the browser. Decision history is local to this origin and browser profile. Export includes the full local history and task inputs. Use synthetic information only. Clearing site data removes decisions.

## Optional local Python lab

From local/ on Python 3.12, create a virtual environment, install requirements.txt, run `python -m unittest -v` and `python run_local.py`. This separate original prototype uses FastAPI, SQLite, CP-SAT and a simpler operator screen. Keep it on localhost. Role selection is illustrative. It is excluded from Vercel builds.

Install local/ml/requirements.txt from the local folder with `python -m pip install -r ml/requirements.txt` and execute `python -m ml.train` to regenerate the two candidate models. Copy ml/model.json to ../src/model.json after evaluation to update the browser logistic baseline. Scores are trained on simulated margin, revisions and blockers. Completion shocks are sensitivity estimates, not operational predictions.
