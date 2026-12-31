# Produck integration record · 31 December 2026

## Decision and evidence

The supplied December kickoff deck describes one MCP URL or REST API for agent discovery and calls. The image-based [manual](docs/PRODUCK%28MANUAL%29.pdf) says to configure provider keys under **Connections** (PDF page 4), judges multi-service work using MCP (page 7), and shows HTTP bearer setup for MCP (page 8). REST is presented as an integration option. Confirmation that REST alone earns the MCP judging credit is outstanding. The public August event page describes different tracks. Do not rely on it for the December rules.

The local plugin registers a workflow MCP server with saved journeys and app tools. This does not establish that the hosted agent router exposes the same tools or authentication. The preliminary inspection found no successful live call. The [public quickstart](https://agentic.tryproduck.com/quickstart) was read directly on 31 December 2026. It documents bearer-authenticated REST and a Streamable HTTP MCP server with search and execute. Hosted route schemas, provider access for this account, credential linkage, credit prices, error envelopes, workflow capture and run identifiers remain unverified. No provider claim is inferred from an installed plugin.

The repository originally contained a preliminary two-mode smoke script and thin client. They had no cache or spending ledger. The application's guarded REST path replaces that script's free-form execution body. All provider activity remains unverified until explicitly approved and observed.

## Public catalog · offline

The operator chose to keep the 250-credit reserve strict and use the published catalog. The authenticated GET /services request was held. There is no current authorization to run it under unknown pricing. The [pricing page](https://agentic.tryproduck.com/pricing) lists plan credits without a per-operation price or guaranteed maximum for this lookup. A local reservation cannot enforce a remote limit.

The [snapshot](src/integrations/produck/public-catalog.json) stores the public identifiers, names, route counts and advertised authentication for 55 services. It is separate from the authenticated SQLite cache. BidDelta displays the following candidates under Investigation → Published Produck catalog. Reading the snapshot requires no API key or network access.

| Candidate | Provider ID | Published routes | Advertised authentication |
| --- | --- | --- | --- |
| Exa | exa | 64 | API key or bearer |
| Firecrawl | firecrawl | 62 | Bearer |
| Tavily | tavily | 10 | Bearer |

Counts cover the full provider catalog for each service. They do not establish which routes can perform a particular task or which credentials are connected. There are no authenticated discovery results, route schemas or execution traces in this snapshot.

## Configuration

The current ignored .env contains nonempty Produck, Google generative AI, Groq, Tavily, Exa and Firecrawl variable names. The environment check did not print secrets. No .env.local was needed. Git excludes both. The Groq model override was blank. The fallback uses openai/gpt-oss-20b hosted by Groq with a Groq key. No OpenAI credentials are used. The local Google model setting takes precedence over the example default. See [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output), [Google model catalog](https://ai.google.dev/gemini-api/docs/models) and [Groq structured outputs](https://console.groq.com/docs/structured-outputs). A catalog listing does not verify account access.

The operator must connect any required private provider credentials in Produck Connections. The server sends only the Produck bearer to the router. Local provider key variables do not demonstrate a successful connection. No direct Tavily, Exa or Firecrawl API is called. Gemini and Groq receive official document text only on a live run with LLM_LIVE=true. An approved local document may also qualify as official.

## Contract

The supplied REST base is https://agentic.tryproduck.com/api/v1 and the MCP URL is https://agentic.tryproduck.com/mcp. Both use Authorization Bearer with the server-side PRODUCK_API_KEY. The runtime uses native fetch and a fixed origin. Redirects and automatic Produck retries are disabled.

The runtime uses POST /search for a task, GET /routes/:routeId for schema checks and POST /call for one reviewed request. GET /services is reserved for the smoke check. POST /search/code and POST /execute accept async arrow functions per the supplied contract. The client refuses all remote JS until a reviewed binding exists. There is no model-to-code execution path.

When live access is configured, provider IDs come from the public snapshot. Multiple reviewed services for the same task trigger a provider ranking request with `{query}`. A single eligible service skips this step. Each selected provider requires a scoped search with `{query, provider}`. Only explicit `candidates[].routeId` matches against reviewed bindings can progress. The provider ranking envelope still needs confirmation from an approved response. Unrecognized rankings stop the operation. The documented call identifier is `route_id`. The quickstart shows `path_params` for a GitHub example. It does not establish the argument envelope of any web search route.

PRODUCK_BINDINGS is a private JSON object for reviewed read-only operations. Each entry in routes supplies id, service (Exa, Tavily or Firecrawl), task (search or links), input (a verified query or URL field), schemaHash (SHA-256 of sanitized schema JSON) and argsKey (the reviewed argument container). A shared argsKey may be supplied at the root. Legacy queryKey and routeKey, if present, must match query and route_id. No real candidate route IDs, hashes or input schemas have been confirmed. The schema check blocks changed candidates. Only government PDF links qualify for the local HTTPS downloader, which pins the address and refuses redirects.

## Credit control and next steps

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

The first operation remains paused until the charge can be bounded within the reserve and the operator authorizes a live test. The smoke command also requires a trailing --approved argument for live access. Execution is a separate approval after the actual route and payload are known. The execute preview targets official MEA amendment lookup with at most three router requests on a cold cache. Its live path requires exactly one reviewed search provider to fit the three-request limit. The operator must confirm the service, payload, provider access and cost before running it. No external action or recording is claimed.
