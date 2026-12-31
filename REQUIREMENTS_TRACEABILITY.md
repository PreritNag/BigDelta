# BidDelta 3.0 release traceability

Baseline after the published catalog checkpoint, before release changes. Scope combines the project plan, initial product prompt, final overrides and release sections below. See RELEASE_CHECKLIST.md for results and open gates.

|Requirement | Existing implementation | Evidence inspected | Gap | Priority | Implementation plan | Acceptance test |
|---|---|---|---|---|---|---|
|4–5 Preserve stack and data | Next, libSQL, Drizzle, PDF.js | package.json, 001.sql, baseline build | No incremental history | P0 | Add idempotent tables | Upgrade a populated DB twice |
|6 REST | Native guarded fetch | client.ts and quickstart | Provider envelopes and Connections unknown | P0 | Pin reviewed contracts, stream limits | Mock mismatch refused, valid paid call separately witnessed |
|6 MCP | SDK installed, local workflow plugin | package and manual pp 4,8 | Hosted schema unknown | P0 | Streamable HTTP negotiation and reviewed code only | Mock lifecycle then hosted capture |
|7 Credit safety | spend insert and cache | runtime.ts, core tests | No per-run ledger/reconciliation, no verified max | P0 | Atomic reservations and fail closed | Concurrency, expiry and exhaustion tests, preserve 250 |
|8–9 Complementary discovery | Ranked search and fallback | live-mock.test.ts | Search drops HTML | P0 | Feed official page to distinct link service | Two useful results from different services in one witnessed run |
|10 Investigation | Persistent queue, replay | agent.ts, browser.mjs | No state validation or cancel | P0 | Persist transitions, cancellation, safe recovery | Cancel and retry locally without billed replay |
|11–12 Sources | Gov domains, text PDFs and hashes | documents.ts | ID substring, redirects, partial scans | P0 | Pin each hop, verify identity and quality | Reject unrelated IDs and unsafe links, identify scans |
|13 Models | Gemini then Groq | runtime.ts | Truncation, no live verification | P1 | Page chunks, limits and semantic checks | Mock fallback and reject fabricated evidence, live separately |
|14–15 Terms | Golden parser and labelled fields | analysis.ts | Narrow schema and ordering | P1 | Isolate historical rules, add fields and conflicts | Annotated dates, edits, explicit removal and absence |
|16–18 Impact | Owner and blocker rules | analysis.ts, page.tsx | Incomplete company inputs and rationale | P1 | Extended context, explanations and summary | Reopened work still blocks readiness |
|19–20 Evidence and graph | Page links and React Flow | graph.tsx, browser happy path | No linked filters | P1 | Select path, compare citations | Review actual excerpts with page, time and source |
|21 Decisions | Transaction and revision check | store.ts | No rationale/history of edits | P0 | Persist notes and revisions | Atomic approval, duplicate/stale/cross-project cases |
|22–24 Experience | SSE and activity | page.tsx, API | No transport inspector | P0 | Add run details, recovery, responsive controls | Browser replay, mobile and error states |
|25–27 Security | Local auth, parameterized SQL | middleware, API, npm audit | Dependency findings and response bounds | P1 | Patch dependencies and harden input | Audit and isolated negative tests |
|28 Reporting | CSV and JSON | store, API | No print view | P1 | Selected run report | Browser print and export assertions |
|29–31 QA | MEA packet and 12 tests | tests, fixtures | No CI or independent case | P1 | Freeze public case, annotate and measure | Offline CI and reproducible metrics |
|32 Deployment | Compose with volume | config validated, engine unavailable | Health and restart | P1 | Test production server, document recovery | Startup, auth and persistence then actual container check |
|33–40 Release | Historical walkthrough | manual pp 5,7 and kickoff | No live proof | P0 | Separate backup and submission, evidence audit | Under three minutes, public repo, write-up and genuine live evidence |

## Hard gates

No authenticated Produck traffic under the current published-catalog decision. A verified ceiling for every network operation, refreshed balance and explicit payload approval are prerequisites. The MCP judging language is stronger than the REST marketing slide. Keep MCP and genuine complementary execution open until witnessed. No public release authorized.
