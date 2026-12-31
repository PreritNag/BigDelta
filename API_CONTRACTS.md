# Workspace API

One operator owns the entire instance. All routes share the middleware policy in SECURITY_REVIEW.md. No cross-tenant isolation is offered. IDs are UUIDs. Unless marked otherwise responses are JSON. Use same-origin requests, `x-biddelta: 1` and a positive Content-Length for mutations. Send JSON except for binary PDFs. Validation errors return a safe `error` field. Handle 400, 403, 404, 409, 413, 422, 429 and 500. Authenticated deployments require HTTP Basic over TLS.

| Method and path under /api | Input | Result |
|---|---|---|
| GET /health | none | status ok after DB query |
| GET /projects | none | summaries newest first |
| POST /projects | title, optional tender, url, profile, checklist and demo | 201 with id. Demo uses a fixed fictional profile |
| GET /projects/{id} | optional run query parameter | workspace, selected summary, phases, sanitized execution records, decisions, revisions and current items |
| POST /projects/{id}/documents | raw application/pdf up to 25 MiB | id and extraction quality |
| PUT /projects/{id}/profile | complete profile object | true |
| PUT /projects/{id}/checklist | field, value, done boolean, revision integer | true, revision advances or stale edit rejected |
| POST /projects/{id}/investigate | `{}` defaults to local, live boolean requests gated mode | 202 with run id |
| GET /runs/{id} | none | workspace scoped to run |
| GET /runs/{id}/events | optional Last-Event-ID integer | text/event-stream of steps with id, at, title, detail. Named finished event ends replay |
| POST /runs/{id}/cancel | `{}` | true for an active run |
| POST /runs/{id}/resume | `{}` | 202 for eligible failed or stale local run only |
| GET /projects/{id}/changes, /graph, /readiness | optional run | proposals, graph inputs or checklist counts |
| POST /changes/{proposal}/approve or /reject | project, optional notes up to 1500 and rationale up to 500 characters | approved or rejected. Same decision idempotent |
| POST /projects/{id}/review | run | records baseline if it belongs to the project and has a summary |
| GET /documents/{id} | none | Private PDF after digest validation, 409 on integrity mismatch. Browser links use #page=N |
| GET /projects/{id}/export | format=csv or json, optional run | current checklist with historical evidence or full workspace snapshot |
| GET /report outside /api | project and run | authenticated print page with selected investigation and current progress |

Live summaries can include `discovery`. Each record names a document and an ordered list of hops with the route, task, returned URL and execution ID. Resolve each ID against the same run’s `executions` to distinguish cached results from fresh responses. An absent trail gives no evidence of a provider contribution. Middleware can return plain text on 401, 403 and 503.

Field names and Zod definitions live in src/model.ts. Project edits use current data. Profile and checklist inputs for new investigations are snapshotted. Reported credit absence means unknown, even after a successful HTTP response. External wire contracts are in PRODUCK_INTEGRATION.md.
