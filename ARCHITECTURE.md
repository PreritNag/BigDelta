# Architecture and API contract

One Next App Router process serves a React workspace, route handlers, an investigation worker and persisted Server-Sent Events. The route returns 202 and schedules work with Next after(). SQLite is accessed through Drizzle's libSQL driver and bound SQL expressions. The idempotent migration in migrations/001.sql is the database definition. It runs on initialization. Foreign keys, WAL, unique document hashes per project and a partial unique index for active runs protect the main invariants.

Source binaries are named by SHA-256 under the database directory's files subdirectory. Files are immutable by convention. The database contains extracted page text, hashes, retrieval times, version metadata, references, facts, excerpts, reviewed snapshots, mutable checklist revisions, tasks and decisions. Approval transactions check the project, latest run, pending state, evidence and revision. They read back the changed item and task before commit. The same decision can be replayed without repeating the update.

## Requests

The base path is /api. Use JSON for write requests except PDF uploads. Include X-BidDelta set to 1 and a content length. The server checks the origin when present. Errors return a JSON error string. Data and API access share the workspace owner boundary.

| Method and path | Input and result |
| --- | --- |
| GET, POST /projects | List summaries or create from title, tender, url, optional profile, checklist and demo flag. Returns id on creation. |
| GET /projects/:id | Workspace, selected run and saved records. Optional run query selects a historical investigation. |
| PUT /projects/:id/profile | Replace profile using the keys in src/model.ts. |
| PUT /projects/:id/checklist | field, value, done and expected revision. Use revision 0 to add a field. |
| POST /projects/:id/documents | Raw PDF bytes. Returns document id and quality. |
| GET /documents/:id | Saved PDF. |
| POST /projects/:id/investigate | Empty JSON object for offline work. An explicit live boolean requires configured access. Returns run id. |
| GET /runs/:id, GET /runs/:id/events | Investigation snapshot or ordered SSE steps. Last-Event-ID resumes after that step. The finished event prompts refresh. |
| POST /runs/:id/resume | Empty object. Latest failed or expired offline run only. |
| GET /projects/:id/changes, /graph, /readiness | Decisions, graph data or deterministic readiness counts. |
| POST /projects/:id/review | Save run as the review baseline. |
| POST /changes/:id/approve, /reject | Project id in the project field. Saves the decision or returns conflict. |
| GET /projects/:id/export | CSV by default. Use format=json for the report. |

## Evidence and planning

The worker loads company and draft context, starts from available sources, follows numbered references and saves its queue and visited tasks after each retrieval. It stops on configured budgets. The default limits are 25 steps, 15 calls and 180 seconds. The operator's local external call limit may be lower. Time checks occur between tasks and network reads have their own timeouts. A long PDF parse can overrun the deadline. Offline recovery reopens saved documents. A live run must be explicitly started again.

The golden fixture checks file hashes, GeM ID and reviewed clause patterns. It follows the second notice to Annex II in the first. The original terms for scope, payment and audit are transcribed in the issuer's comparison columns. Bidder questions do not establish amendments. The selected six fields are a limited readiness assessment. The earlier hardcopy dates conflict and remain visible in evidence.

For other documents use text labels like `Issuer: Department A; EMD: INR 2500; Technical scope: 25 use cases;` and an explicit tender ID. A numbered amendment should begin with its title. For independently checked uploads, REVIEWED_PDFS can be a private JSON mapping from lowercase SHA-256 to a reviewed official HTTPS URL, configured before upload. Unattested uploads stay in review. Unambiguous dated, monetary and use-case fields from matched official records can be verified deterministically. Unsupported structures, missing sources, issuer ambiguity and conflicts need human review. Model values are candidates only. Explicit removal needs review. The engine does not infer legal eligibility.

The latest applicable ordinal wins only when evidence permits it. Different values at the same final ordinal block approval. Absent amendment fields retain their history. Readiness divides verified, matching, explicitly completed items by all tracked requirements. Unknown applicability is conservatively included. Missing and unresolved rows block readiness. No rows means no assessment.

The graph derives source, citation, requirement, impact, checklist and task nodes from the selected investigation and current checklist. Company profile values inform the review context. The implementation does not calculate full technical scores, perform OCR, interpret arbitrary RFP tables or guarantee a complete online search.
