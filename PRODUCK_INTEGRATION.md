# Produck integration record · 31 December 2026

## Decision and evidence

The supplied December kickoff deck describes one MCP URL or REST API for agent discovery and calls. The image-based [manual](docs/PRODUCK%28MANUAL%29.pdf) says to configure provider keys under **Connections** (PDF page 4), judges multi-service work using MCP (page 7), and shows HTTP bearer setup for MCP (page 8). REST is presented as an integration option. Confirmation that REST alone earns the MCP judging credit is outstanding. The public August event page describes different tracks. Do not rely on it for the December rules.

The local plugin registers a workflow MCP server with saved journeys and app tools. This does not establish that the hosted agent router exposes the same tools or authentication. The preliminary inspection found no successful live call. The public quickstart was unavailable through the documentation reader. Hosted route schemas, provider availability, credential linkage, credit prices, error envelopes, workflow capture and run identifiers remain unverified. No provider claim is inferred from an installed plugin.

The repository originally contained a preliminary two-mode smoke script and thin client. They had no cache or spending ledger. The application's guarded REST path replaces that script's free-form execution body. All provider activity remains unverified until explicitly approved and observed.

## Configuration

The current ignored .env contains nonempty Produck, Google generative AI, Groq, Tavily, Exa and Firecrawl variable names. The environment check did not print secrets. No .env.local was needed. Git excludes both. The Groq model override was blank. The fallback uses openai/gpt-oss-20b hosted by Groq with a Groq key. No OpenAI credentials are used. The local Google model setting takes precedence over the example default. See [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output), [Google model catalog](https://ai.google.dev/gemini-api/docs/models) and [Groq structured outputs](https://console.groq.com/docs/structured-outputs). A catalog listing does not verify account access.

The operator must connect any required private provider credentials in Produck Connections. The server sends only the Produck bearer to the router. Local provider key variables do not demonstrate a successful connection. No direct Tavily, Exa or Firecrawl API is called. Gemini and Groq receive official document text only on a live run with LLM_LIVE=true. An approved local document may also qualify as official.

## Contract

The supplied REST base is https://agentic.tryproduck.com/api/v1 and the MCP URL is https://agentic.tryproduck.com/mcp. Both use Authorization Bearer with the server-side PRODUCK_API_KEY. The runtime uses native fetch and a fixed origin. Redirects and automatic Produck retries are disabled.

The runtime uses POST /search for a task, GET /routes/:routeId for schema checks and POST /call for one reviewed request. GET /services is reserved for the smoke check. POST /search/code and POST /execute accept async arrow functions per the supplied contract. The client refuses all remote JS until a reviewed binding exists. There is no model-to-code execution path.

PRODUCK_BINDINGS is a private JSON object describing verified, read-only, single-input routes. Its local keys queryKey, routeKey and argsKey specify confirmed wire property names. Each entry in routes must supply id, service (Exa, Tavily or Firecrawl), task (search or links), input (the reviewed query or URL field) and schemaHash (SHA-256 of the sanitized schema JSON). These are internal settings. No actual route IDs or wire parameter names have been verified. This adapter can only represent matching request shapes. Extend it after schema inspection if the contract differs. Only dynamically returned IDs matching the reviewed task are eligible. A changed schema stops that candidate. Search results are filtered to suitable government PDF links. The local downloader retrieves the PDF bytes over pinned HTTPS with redirects refused.

## Credit control and next approval

The operator manually confirmed **500 remaining**, independently of the initial allocation. Protect 250 for demo and emergency use. This session made zero authenticated Produck requests. This is not a remote balance check. No request-to-credit conversion is known.

Default settings disable all live work. The service requires PRODUCK_LIVE_MODE=true, a manually confirmed starting balance in PRODUCK_CONFIRMED_BALANCE and a conservative verified integer upper bound per router operation in PRODUCK_MAX_CHARGE. Each attempted router request reserves that upper bound atomically in SQLite before sending. Failed attempts retain their reservation. The ledger counts only this database. It cannot see billing from another client. Reconcile external spending before enabling it and keep the ledger persistent. Do not infer that a free or read-only operation has zero cost.

Concurrent identical operations share a promise. Local SQLite caches catalog, searches and schema responses for 24 hours and route responses for one hour. Cache hits are logged distinctly. Limit attempts to one per operation per run. The provider selector can try one alternate reviewed capability. The direct PDF reader can retry one transient failure. No automatic model or routing calls occur when opening a project.

Offline preview command
```powershell
npx.cmd --no-install tsx scripts/produck-smoke.ts discover
```

| Proposed first operation | Details |
| --- | --- |
| Exact endpoint | GET https://agentic.tryproduck.com/api/v1/services |
| Intended provider | Produck catalog only |
| Purpose | Inspect and cache available services before selecting any external read |
| Credentials | PRODUCK_API_KEY only |
| Read-only | Yes, no external provider execution requested |
| Credits | Undocumented and potentially billable |

The first operation still requires explicit approval and a confirmed ceiling. The smoke command also requires a trailing --approved argument for live access. Execution is a separate approval after the actual route and payload are known. The execute preview targets official MEA amendment lookup with at most three router requests on a cold cache. Its live path requires reviewed bindings. The operator must confirm the service, payload, provider access and cost before running it. No external action or recording is claimed.
