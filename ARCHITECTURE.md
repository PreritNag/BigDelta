# Architecture and decisions

## Runtime and trust boundaries

```mermaid
flowchart LR
  User[Operator] --> Auth[Host, password and CSP]
  Auth --> UI[Next workspace and report]
  UI --> API[Validated API and rate limits]
  API --> Agent[Bounded investigator]
  Agent --> Guard[Grants and SQLite reservations]
  Guard --> MCP[Hosted MCP or explicit REST]
  MCP --> Providers[Reviewed services]
  Providers --> Links[Candidate URLs]
  Links --> PDF[Official HTTPS and pinned IPv4]
  PDF --> Parser[PDF.js pages]
  Upload[Upload or historical packet] --> Parser
  Parser --> Facts[Quote and page checks]
  Parser -->|Approved official hashes| Models[Gemini then Groq]
  Models --> Facts
  Facts --> Compare[Comparison and risk]
  Compare --> DB[(SQLite WAL and PDF volume)]
  Agent --> DB
  DB --> SSE[Durable events and reports]
  SSE --> UI
  UI -->|Approve or reject| API
  API --> DB
  Fixtures[Isolated historical run] --> HTML[Read-only public HTML]
```

## Single-operator workspace

The Next App Router serves a React workspace and an authenticated print route. Radix dialogs, Tailwind, Lucide and React Flow share the same workspace model. The API validates inputs with Zod. Browser code consumes local endpoints only. The Node server owns secrets, PDF storage, Drizzle queries and outbound network access.

SQLite in WAL mode is the source of truth. SQL migrations are idempotent and run on initialization. See migrations/001.sql for projects, company profiles, run history, references, documents, facts, evidence, proposals, tasks, decisions and legacy spend. Migration 002 adds the execution ledger, reconciliations, decision notes, revision history and indexes. Migration 003 records the run context and phase transitions. The PDF files directory is adjacent to DATABASE_PATH. A digest identifies identical bytes and the project scopes document records.

## Investigation lifecycle

- An insert claims the unique running slot per project and records queued. Next after() starts bounded work. The client reads durable steps via SSE with Last-Event-ID and a final finished event. Reopening a project loads persisted events.
- src/agent.ts captures project context, creates a bounded plan, ingests approved sources, schedules missing references and saves the queue. src/workflow.ts validates phase transitions and cancellation. The durable analysis result is completed or partial. An awaiting review phase remains while proposals are pending. The database records the outcome again when all decisions close.
- The historical path begins with two locally stored MEA files. Its reviewed reference rule visits the relevant annex, and the agent loads the missing first corrigendum. src/historical.ts restricts reviewed clauses to the hash-pinned historical packet. Generic terms use labelled values, common eProcurement table text and an optional custom label. A hash match to the public ICAR file establishes provenance only.
- The live path is disabled. When approved it ranks reviewed capabilities, restricts the provider and validates the schema fingerprint. It passes eligible official index pages to a different attachment service. Only local parsing of official PDFs can establish evidence. Transport rules and credit accounting are in PRODUCK_INTEGRATION.md.
- Local PDF.js retains one text string per page. Gemini then Groq are optional approved extraction aids. Facts include raw value, normalized value, quote, page, clause when available, method and status. Chunk boundaries retain page numbers. Model excerpts never independently establish a binding term. No model generates executable code.
- Comparison retains the original, preceding and latest recorded values and current draft. It flags conflicting same-version terms, inconsistent authorities, reversed known dates and different clauses. An absent term carries forward. Explicit removal requires a supported value. Arbitrary prose and ambiguous applicability need review. Financial differences are nominal same-currency changes. No monetary gain is inferred.
- Findings and risk rationales persist in the run summary. A single transaction writes facts, evidence, work, proposals and the final snapshot. A decision checks project membership, latest run, evidence, proposal status and checklist revision. Approval resets done. Rejection leaves the checklist untouched. Edits invalidate pending proposals. Revision and decision details are durable.
- Readiness is the number of matching verified entries marked done divided by assessed requirements. Every assessed item is treated as mandatory. Missing, conflicting, unsupported and pending work cannot be counted as satisfied. Completion is bounded to this assessment. It does not determine legal eligibility.

## Reviewed Produck lifecycle

The diagram describes the adapter's 2025 protocol path. Hosted compatibility remains open.

```mermaid
sequenceDiagram
  participant A as Investigator
  participant G as Grants and ledger
  participant P as Produck MCP
  participant S as Reviewed service
  A->>G: Check exact approved payload and maximum
  alt Grant missing or insufficient reserve
    G-->>A: Stop and record gap
  else Approved cache hit
    G-->>A: Sanitized cached result, zero new reservation
  else Approved network request
    Note over G,P: Separate grant and atomic reservation per message
    G->>P: initialize
    P-->>G: Protocol, tools capability, optional session
    G->>P: notifications/initialized
    G->>P: tools/list
    P-->>G: Check code schema and length limits
    G->>P: tools/call search with reviewed program
    P-->>A: Verify route ID and schema hash
    G->>P: tools/call execute with reviewed program
    P->>S: Approved request
    S-->>P: Provider response
    P-->>G: JSON or SSE by request ID
    G-->>A: Validated result or retained failed reservation
    Note over A,S: Repeat for a separate attachment capability if eligible
    G->>P: Approved DELETE if session issued
  end
```

## Limits

Use one process and one durable volume. Network operations receive abort signals. Timeout checks and cancellation are cooperative between local steps. An in-flight parser or database write can take longer. A stale or failed local run can resume from its queue and stored documents. Live replay is disallowed. Opening a workspace expires runs inactive for over 185 seconds. Reconcile before a new live run. The service has no external queue, scheduler, notifications or background monitoring.
