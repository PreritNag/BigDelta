# Verification record · 31 December 2026

All tests ran locally on Windows with Node 22.20. The test suite uses fresh SQLite paths. Vitest simulates external HTTP calls with test keys, a mocked approval plan for transport tests and a separate real preflight test. The browser and restart scripts force both live flags off. No external credentials are required.

| Check | Observed result |
|---|---|
| `npm.cmd run check` | Passed strict TypeScript |
| `npm.cmd run lint` | Passed ESLint |
| `npm.cmd test` | 26 passed across five files. One formatted release run took 3.75 seconds |
| `npx.cmd --no-install tsx scripts/produck-smoke.ts discover` | Read 55 public records locally and displayed three candidates. No network |
| `npm.cmd run build` | Production Next 15.5.31 build passed, including /report |
| `npm.cmd run e2e` | Headless installed Chrome against a fresh production server passed |
| `node scripts/persistence.mjs` | Authenticated production restart passed. Anonymous health and document reads returned 401 |
| `npm.cmd audit --omit=dev` | Zero reported after fixes |
| `docker compose config --quiet` | Passed with a temporary password. Engine unavailable, no container runtime result |
| Local seeded production preview | Health ok, live false, 3 PDFs, 6 findings, 19 evidence entries, 2 proposals and zero provider execution records |

Browser coverage includes CSRF rejection, an unseen project with no evidence, offline catalog, SSE replay after a cursor, the recovered reference, graph filtering, evidence inspection, rationale and notes, individual approval, reload, reopened work, CSV contents, the selected print report and navigation at 390 pixels. The desktop and mobile screenshots and first two pages of the four-page PDF rehearsal were visually inspected. Test artifacts remain in ignored data/. No live provider success is implied.

## Reproduce from the repository root

```powershell
npm.cmd ci
$env:DATABASE_PATH='data/local-verification/workspace.db'
$env:PRODUCK_LIVE_MODE='false'
$env:LLM_LIVE='false'
npm.cmd run check
npm.cmd run lint
npm.cmd test -- --reporter=verbose
npm.cmd run build
npm.cmd run e2e
node scripts/persistence.mjs
```

Use installed Chrome, or set `$env:CHROME_CHANNEL='chromium'` after `npx.cmd playwright install chromium`. The GitHub workflow installs dependencies and Chromium on Linux and runs the offline checks without project secrets. Hosted CI was not run. A clean CI install and a Docker image remain unverified. The scripts run against isolated databases but share the local PDF folder when their DB paths have the same parent.

## Limits

See EVALUATION.md for the exact samples. No real Produck traffic, MCP negotiation, Gemini/Groq response, external performance trace, cloud deployment, independently reviewed ground truth or organizer submission has been verified. The cancellation unit test covers queued cancellation. Mid-parser interruption, process kills during a paid request and all government portal variations were not exercised.
