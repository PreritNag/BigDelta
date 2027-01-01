# BidDelta release audit · 1 January 2027

Starting point `af12313`, fast-forwarded from `1b7ccbb`. Retain the existing Next.js application and staged environment template. The merged PR extends the reviewed helper grammar and route names. Its tests simulate the remote router.

| Classification at intake | Evidence | Action |
|---|---|---|
| Implemented and verified locally | 31 passing tests across seven files, locked install and audit. Historical review, ICAR parsing, approvals, SQLite and simulated transport. | Repeat against the final changes, then exercise the production UI and container. |
| Implemented, live proof outstanding | Reviewed REST and session-based MCP, structured Gemini and Groq extraction. Both model metadata checks succeeded. | Confirm account limits, review actual schemas, verify each path independently. |
| Partial | MCP currently marks a tool successful before parsing its result. Advertised code lengths are ignored. The six-call development cap cannot cover the ten-message two-provider session in the test plus a download. | Validate before settlement, test failures and distinguish requests, cache and findings in the UI. Keep the cap intact until explicitly configured. |
| Partial | Unauthenticated loopback can start configured live work. A lost worker can leave a project running indefinitely. Browser tests skip intermediate widths and the JSON download. | Require authentication for live settings, expire stale work without retry, test narrow layouts and evidence. |
| Missing | No safe public preview independent of the writable SQLite workspace. Smoke CLI supports REST only. | Generate a read-only historical review and add a guarded MCP handshake check. |
| Blocked | No fresh account balance, per-operation maximum, exact request grants or verified bindings. No free-only inference guarantee. No authenticated hosting target. | Keep those gates closed, verify the issuer download separately and collect reproducible offline evidence. |

The [release checklist](../RELEASE_CHECKLIST.md) and [verification matrix](../LIVE_VERIFICATION.md) record outcomes after this audit.
