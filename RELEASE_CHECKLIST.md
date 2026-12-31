# Release audit

The classifications below use **tested** for implemented and independently exercised by local regression or browser checks, **unverified** for implemented but not live-verified, **partial** for incomplete scope, **blocked** for external dependencies and **deferred** for optional work. No third-party QA or judging result is implied.

| Release sections and blueprint | Status | Evidence or outstanding condition |
|---|---|---|
| 1–5, 36, 38 · preserve implementation and inspect all inputs | Tested | REQUIREMENTS_TRACEABILITY.md, local history and unchanged stack. Solo development overrides two-person schedule |
| 6 · REST runtime | Unverified | Native fetch client, six guarded operations, mocks in transport and live-mock tests. Account route schemas, wire envelopes and Connections unknown |
| 6 · hosted MCP | Unverified | Protocol adapter and mock initialization, schema checks, SSE and termination. Real tools, helper programs and authenticated lifecycle blocked |
| 6, 34 · REST judging equivalence | Blocked | Kickoff offers REST. Manual specifically emphasizes MCP. No explicit equivalence decision |
| 7 · reserve, reconciliation, grants | Tested locally | approval.test.ts, transport.test.ts, ledger.ts. No external cap, automatic balance sync or verified provider charge field |
| 8–9 · complementary selection | Partial | Two useful mock service contributions. Ranking, schema and failure tests. No successful live service pair |
| 10 · investigation and recovery | Tested locally | agent.ts, workflow.ts, 003.sql. MEA reference recovery, failed resume and cancellation. Cooperative deadlines, no automatic live replay |
| 11 · live procurement discovery | Blocked | Public official ICAR download was performed separately for evaluation. No Produck investigation occurred |
| 11–12 · PDF ingestion and identity | Partial | MEA and ICAR, digest deduplication, scanned and unrelated ID tests. General layout reconstruction, multilingual tables and portal restrictions remain limitations |
| 13 · Gemini and Groq | Unverified | Exact quotes, chunking, mock success, fallback and rejection. No actual response, paid timing or model-based planning |
| 14–15 · terms and version history | Partial | Supported fields, custom label, date conflicts, explicit removal, added and unchanged tests. Complex legal applicability and arbitrary narrative clauses need human review |
| 16–18 · company impact, risk and readiness | Tested for supported scope | analysis.ts, review.tsx and persisted snapshots. Deterministic owners, reviewer context, risk explanations, blockers and distinction between edits and completed work. No legal adjudication |
| 19–20 · evidence and graph | Tested | Browser filters and graph selection, PDF page navigation, exact excerpts beside source details. No pixel-level PDF highlights |
| 21 · transactional corrections | Tested | Approval scope, duplicate decision, rejection, stale revision, audit notes and reopened work exercised |
| 22 · integration inspector | Unverified for live data | Browser empty historical state and simulated ledger tests. Live run IDs and charges need verification |
| 23–24 · enterprise UX | Partial | Desktop and mobile rehearsal, onboarding, partial results, filtered graph and recovery controls. No formal accessibility certification |
| 25 · persistence | Tested | Migrations applied twice over populated DB. Revision trigger, snapshots, FK checks, authenticated restart and PDF retrieval |
| 26–27 · security and reliability | Partial | SECURITY_REVIEW.md, audit, negative tests and bounded network reads. No hostile-load, exhaustive DNS or full crash testing |
| 28 · selected-run report, CSV and JSON | Tested locally | Browser CSV and printed report plus workspace JSON health check. Reports distinguish current work from historical evidence |
| 29–31, 33 · cases and measurements | Tested on small set | EVALUATION.md. Synthetic gaps, ID mismatch, conflicts, scans, real documents, no broad accuracy or savings claim |
| 30 · hosted CI | Tested on published revision | [GitHub Actions](https://github.com/Sinhaady/BigDelta/actions/runs/52997328214) passed on the public commit `4b095ae`. The follow-up changes have local checks only. |
| 32 · deployment | Partial | Node startup, protected health and restart passed. Docker Compose configuration passed, Linux daemon unavailable. No cloud service |
| 34–35 · documentation and demo | Partial | Separate offline and live scripts, submission draft and operating guides. Repository public. Live footage and submission outstanding |
| 37, 39–40 · final release | Blocked | No live service pair, complete live tender investigation, uploaded video or public submission |
| P2 · OCR, monitoring, notifications and additional analytics | Deferred | Scanned originals require a text copy. Print-to-PDF replaces native PDF generation |

## Before recording or publishing

1. Reconfirm current settled credits, independently verify a maximum for every proposed operation, and request exact approval. Stop with the public snapshot if the floor cannot be secured.
2. Inspect hosted MCP schemas and verified provider Connections. Approve one exact bounded sequence. Require actual complementary output from two separate services in one run. Distinguish fresh versus cached events. Review every cited page.
3. Verify the two model paths separately with approved document hashes. Compare billed results with reservations. Verify the container and backup procedure on a machine with Docker Engine.
4. Check the official submission channel, remove sensitive material, review redistribution rights and obtain publication authorization. Submit the public repository, short write-up and under-three-minute video only once ready.
