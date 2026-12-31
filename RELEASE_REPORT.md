# BidDelta 3.0 · final engineering report

**Offline review is demonstrable. The live hackathon release remains blocked.** See [requirement audit](RELEASE_CHECKLIST.md) for status and acceptance evidence by section. The original scope and the pre-change matrix are recorded in [traceability](REQUIREMENTS_TRACEABILITY.md).

## 1–4 · Baseline, implementation and fixes

The existing application at 8e8557c used Next, React, TypeScript, Drizzle, SQLite, PDF.js, React Flow and SSE. A working three-document historical scenario and individual decisions were preserved. The initial REST adapter did not establish a paid run. The public catalog changes were checkpointed first.

Implemented a guarded MCP transport, complementary index and PDF discovery, reviewed operation grants, durable credit reservations, workflow stages, cancellation, richer extraction and comparison, a second public case, revision history, a decision brief, integration inspector and printable report. Improved eligibility caveats, company inputs, risk explanations, evidence review, graph paths and the production smoke checks.

Fixed discarded search result pages, unchecked response growth, unsupported claim handling, silent model text cutoff, unsafe tender pattern construction, wrong bid association for recognized IDs, EMD instructions mixed with monetary values, missing edit history, ambiguous browser checks, deployment defaults and dependency audit findings. Model-assisted planning, arbitrary PDF layout analysis and reliable OCR remain outside the verified implementation.

## 5–6 · File inventory

New files relative to the initial working branch include the following.

- migrations/002.sql, migrations/003.sql and fixtures/circot.pdf
- src/workflow.ts, src/historical.ts, src/app/review.tsx, src/app/report/page.tsx and src/app/report/print.tsx
- src/integrations/produck/{approval,catalog,ledger,limit,program,transport}.ts and public-catalog.json
- tests/{approval,release,transport}.test.ts, scripts/{reconcile.ts,persistence.mjs} and .github/workflows/ci.yml
- REQUIREMENTS_TRACEABILITY.md, API_CONTRACTS.md, SECURITY_REVIEW.md, EVALUATION.md, DEPLOYMENT.md, RELEASE_CHECKLIST.md, HACKATHON_SUBMISSION.md and RELEASE_REPORT.md

Modified package.json, package-lock.json, Dockerfile, compose.yaml, .dockerignore, .env.example, src/{agent,analysis,db,documents,middleware,model,runtime,store}.ts, the Produck REST client, the catch-all API route, workspace page, graph and CSS, browser and smoke scripts, core and live-mock tests and the seven existing documentation guides. Use `git diff --name-status 8e8557c HEAD` for exact paths.

## 7 · Persistence

Additive migrations preserve existing project and document data. New records cover run context, stages, provider observations, credit reconciliation, revision history and reviewer context. Risk and version data live in persisted run summaries. The populated migration test runs scripts twice and checks foreign keys. The isolated restart test verifies stored history and PDF bytes.

## 8–12 · Live integration evidence

| Item | Result |
|---|---|
| Produck REST | Public contract reviewed. Simulated routing and rejection tested. Zero authenticated requests |
| Produck MCP | Mock negotiation, session, tool filtering, invocation and SSE passed. No hosted tool list or real schema |
| Actual Produck services | Zero. Tavily, Exa and Firecrawl are published candidates only |
| Live investigation | None. The independent government sample was retrieved directly for evaluation, outside the product's live path |
| Gemini and Groq | Structured output adapters exercised with simulated responses. No successful real responses established |

## 13–16 · Verification, security, performance and credits

[Regression tests](TEST_REPORT.md), type checking, lint, production build, headless Chrome, authenticated restart and dependency audit passed. The [security review](SECURITY_REVIEW.md) describes the single-operator assumptions. The [evaluation](EVALUATION.md) measured 542 and 617 ms for two local MEA runs and 34 ms for ICAR after ingestion. The latter stayed partial. External latency and pricing are unknown. The preview recorded zero provider calls and zero reservations. No billable requests were sent. No remote balance or billed amount was checked. The operator's earlier 500-credit figure remains historical. The reserve floor remains 250.

## 17–19 · Deployment, judging and blockers

The Node production server and health endpoint worked on loopback with an isolated preview. Docker Compose validation passed. Docker Engine was unavailable. [GitHub Actions](https://github.com/Sinhaady/BigDelta/actions/runs/52997328214) passed on the public commit `4b095ae`. No hosted application was verified. The supplied event timeline indicates **1 January 2027 at 8 PM IST**. The [submission draft](HACKATHON_SUBMISSION.md) and [scripts](DEMO.md) distinguish the local rehearsal from the required live recording. Actual hosted discovery, two useful service contributions, authentication and price bounds, model verification, live investigation, recording and submission remain open. REST equivalence for the MCP criterion is unconfirmed.

## 20 · Run commands

The current private preview is at http://127.0.0.1:3000. To restart the same preview after it stops, use the repository root.

```powershell
$env:DATABASE_PATH='data/release-preview/workspace.db'
$env:PRODUCK_LIVE_MODE='false'
$env:LLM_LIVE='false'
npm.cmd run build
npm.cmd start
```

On a fresh checkout run `npm.cmd ci` first. Choose **Load historical demo** if the isolated DB is empty. Use the [test commands](TEST_REPORT.md) for a separate reproducible regression. No paid operator action is requested while costs are unbounded.

## 21 · Readiness

Use the historical demo to demonstrate what changed, why it matters and which team's work must be reopened. The preview shows six findings, two corrections, three blockers and 19 supporting facts. It is suitable for an offline walkthrough. Keep the live release on hold until the P0 evidence gates are satisfied.
