# BidDelta 3.0

**Catch tender amendments before they become costly bid mistakes.**

Built for **Produck Quackathon 2026–27** (Team *LONELY*), BidDelta is a procurement intelligence workspace that discovers official tender notices, follows corrigenda and attachment links via **Produck MCP**, verifies every PDF by SHA-256, and surfaces evidence-backed changes for human review.

**[Live Vercel Workspace](https://big-delta-gold.vercel.app)** · **[Public Read-Only Demo](https://biddelta-tender-review.goldenpineapple1024.chatgpt.site)** · **[83-Second Demo Video](docs/BidDelta-offline.webm)** · **[Live MCP Evidence](docs/vercel-live-evidence.json)** · **[Passing CI](https://github.com/Sinhaady/BigDelta/actions/runs/53134673580)**

![BidDelta review dashboard](docs/screenshots/review-1440.png)

---

## Submission Write-Up

### What we built

Procurement teams often update a tender's submission deadline while accidentally quoting an outdated technical scope, payment milestone, or eligibility clause buried in a corrigendum or supporting PDF. **BidDelta 3.0** solves this by turning scattered tender documents into a single, evidence-backed review workspace.

Starting from a tender query or uploaded PDF, BidDelta discovers official tender notices, retrieves and SHA-256-verifies the actual issuer PDFs, extracts requirements with exact page-level citations, and compares effective terms against the bidder's draft. In the closed historical government tender, for example, the draft still assumed 20 additional use cases and a payment trigger of 5 while the amendment specified 12 and 3. Reviewers can inspect the exact source excerpt, approve individual corrections, assign owners, track reopened work, and export printable reports, CSV, or JSON — all backed by durable persistence (SQLite locally, Turso + private Vercel Blob in production).

### How we used Produck

Instead of writing fragile, hardcoded API wrappers, BidDelta connects to **Produck's hosted MCP endpoint** (`https://agentic.tryproduck.com/mcp`, Streamable HTTP, protocol `2025-11-25`) using dynamic `search` and `execute` calls in Code Mode. Each call is guarded by reviewed execution grants, route-schema hash validation, and a local credit reservation ledger so the agent cannot silently run unapproved operations.

In live investigations of the real **ICAR-CIRCOT** civil works tender (`2026_DARE_937190_1`), **two complementary services executed through Produck MCP inside the same workflow**:

1. **Exa (`exa:post:/search`)** discovered the official tender notice.
2. **Firecrawl (`firecrawl:post:/scrape`)** extracted the exact tender PDF link from that notice.
3. BidDelta downloaded the PDF, verified its SHA-256 digest against the issuer source, extracted **9 requirements and 11 page-level citations** (flagging eligibility and narrative clauses for human review), and preserved the provenance of both provider executions.

The same workflow succeeded both locally (`0a0c3654-f3f0-40bf-8637-82af6cb57e09`) and on Vercel production (`7a035f60-1bba-44f0-9252-2df642bf1a82`), alongside a separate verified Produck REST flow (`POST /search`, `GET /routes/:routeId`, `POST /call`).

---

## Why BidDelta

A bidding team can update the submission deadline and still quote an outdated technical scope, payment milestone, or eligibility clause buried in a corrigendum or supporting PDF.

BidDelta replaces manual cross-checking with a **traceable, multi-service investigation workflow**:

1. **Discover** official tender notices and supporting sources dynamically through Produck MCP (`search` → `execute`).
2. **Extract & Verify** the actual tender PDF, checking its SHA-256 digest and preserving exact page-level citations.
3. **Compare & Review** effective terms against the bidder's draft — approve individual corrections, assign owners, track reopened work, and export printable reports, CSV, or JSON.

---

## Built for Quackathon Judging Criteria

| Criterion | How BidDelta Delivers |
| --- | --- |
| **01 · Working Product** | End-to-end Next.js workspace with live SSE timeline, PDF evidence viewer, diff/comparison graph, approval workflow, responsibility tracking, durable history, and print/CSV/JSON exports. Works offline out of the box via historical demo. |
| **02 · Multi-Service Produck MCP** | Uses **dynamic `search` and `execute`** across **two real complementary APIs** — **Exa** (notice discovery) and **Firecrawl** (PDF link extraction) — inside one unified application workflow, plus separate verified REST execution. |
| **03 · Reliability & Security** | Reviewed request grants, credit reservation ledger, strict route-schema hash validation, SHA-256 PDF verification, Basic auth isolation, durable persistence (SQLite locally / Turso + private Vercel Blob in production), and **41 passing automated tests**. |

---

## How Produck MCP Powers the Workflow

BidDelta connects directly to `https://agentic.tryproduck.com/mcp` using Streamable HTTP, negotiating protocol `2025-11-25` and calling `search` and `execute` in Code Mode with reviewed grants and response validation.

```mermaid
flowchart LR
    A["Tender Query"] --> B["Produck MCP<br/>search()"]
    B --> C["Exa via execute()<br/>Discover official notice"]
    C --> D["Firecrawl via execute()<br/>Extract PDF link"]
    D --> E["Download & Verify PDF<br/>SHA-256 digest check"]
    E --> F["Extract Requirements<br/>& Page-Level Citations"]
    F --> G["Human Review Workspace<br/>Approvals · Exports · Audit"]
```

### Verified Live Runs (ICAR-CIRCOT Tender `2026_DARE_937190_1`)

Both local and hosted production runs executed **fresh** Exa and Firecrawl calls through Produck MCP against the real [ICAR-CIRCOT civil works tender PDF](https://circot.icar.gov.in/sites/default/files/E_TENDER_No_52026_27.pdf):

| Environment | Investigation ID | Produck MCP Calls | Result | Evidence |
| --- | --- | --- | --- | --- |
| **Vercel Production** | `7a035f60-1bba-44f0-9252-2df642bf1a82` | 9 MCP messages (`Exa` #6 + `Firecrawl` #9) | **9 requirements · 11 citations** (5 flagged for human review), durable in Turso + private Blob | [JSON](docs/vercel-live-evidence.json) · [Screenshot](docs/screenshots/vercel-live-integrations.png) |
| **Local Production** | `0a0c3654-f3f0-40bf-8637-82af6cb57e09` | `exa:post:/search` (2,261 ms) + `firecrawl:post:/scrape` (11,483 ms) | **9 requirements · 11 citations** (4 verified, 5 needing review), matching SHA-256 | [JSON](docs/live-icar-evidence.json) · [Screenshot](docs/screenshots/live-integrations.png) |
| **REST Check** | `433fb6b7-d0e7-4ec6-8824-95e56db8f03e` | `POST /search`, `GET /routes/:id`, `POST /call` | HTTP 200 across all 3 operations (10 Exa results incl. target PDF) | [Ledger](LIVE_VERIFICATION.md) |

---

## Product Showcase

| Evidence Viewer (Desktop) | Hosted Live Integrations (Vercel) | Mobile Review (`390px`) |
| :---: | :---: | :---: |
| ![Evidence viewer](docs/screenshots/evidence-1440.png) | ![Vercel live integrations](docs/screenshots/vercel-live-integrations.png) | ![Mobile review](docs/screenshots/review-390.png) |

---

## Quickstart (Local Demo)

Requires **Node.js 22.20+** and `npm`. No external API keys are required to run the full local historical demo.

```sh
npm ci
npm run build
npm start
```

Open **http://127.0.0.1:3000** and click **Load historical demo**.

To verify code quality and tests:

```sh
npm test        # 41 automated Vitest tests
npm run check   # TypeScript type-check
npm run lint    # ESLint across src, scripts, tests
npm run e2e     # Chromium end-to-end verification
```

For live Produck MCP or hosted deployment configuration, copy [.env.example](.env.example) into your private `.env` and follow [DEPLOYMENT.md](DEPLOYMENT.md).

---

## Tech Stack

- **App & UI:** Next.js 15, React 19, TypeScript, Tailwind CSS 4, Radix UI, React Flow (`@xyflow/react`), Lucide Icons
- **Documents & Data:** PDF.js (`pdfjs-dist`), SQLite (local), Turso / libSQL (production), Drizzle ORM, private Vercel Blob
- **Agent & Integrations:** Produck MCP (`@modelcontextprotocol/sdk` Streamable HTTP) & REST, Zod schema validation, optional Gemini / Groq structured extraction
- **Verification:** Vitest, Playwright (Chromium E2E), Docker Compose, GitHub Actions CI

---

## Repository Structure

```text
BigDelta/
├── src/
│   ├── app/                      # Next.js UI, API routes, printable report
│   ├── integrations/produck/     # Guarded MCP/REST client, catalog, ledger, approval gates
│   ├── agent.ts                  # Multi-service investigation workflow
│   ├── analysis.ts               # Requirement extraction & comparison logic
│   ├── documents.ts              # PDF parsing & SHA-256 verification
│   ├── evidence-storage.ts       # Local / Vercel Blob evidence storage
│   └── db.ts · store.ts          # Drizzle ORM schema & durable state
├── migrations/                   # SQLite/libSQL database migrations
├── fixtures/                     # Pinned sample & ICAR-CIRCOT PDFs for offline review
├── scripts/                      # Seed, live ICAR runner, smoke, E2E & container checks
├── tests/                        # Unit, transport, defense, MCP & release test suite
└── docs/                         # Demo video, sanitized live evidence JSON & screenshots
```

---

## Documentation

| Document | Contents |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System architecture and data-flow diagrams |
| [PRODUCK_INTEGRATION.md](PRODUCK_INTEGRATION.md) | Produck MCP Code Mode, REST contract, safety gates, and catalog snapshot |
| [LIVE_VERIFICATION.md](LIVE_VERIFICATION.md) | Full timestamped verification ledger for Vercel, local MCP, and REST runs |
| [API_CONTRACTS.md](API_CONTRACTS.md) | Backend endpoint contracts |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Local, Docker Compose, and Vercel + Turso + Blob deployment guide |
| [SECURITY.md](SECURITY.md) | Credential handling, isolation, and reporting policy |

---

## Verification & Known Limitations

- **Verified:** 41 automated tests, ESLint, TypeScript check, Next.js production build, Docker persistence check, Chromium E2E across 5 viewports, and live Produck MCP + REST execution against the real ICAR-CIRCOT tender.
- **Scoped hosted live mode:** On Vercel, live execution is owner-authenticated and scoped to tender `2026_DARE_937190_1` (ICAR-CIRCOT Nagpur) with a 4 MiB hosted PDF cap.
- **Billing & LLM transparency:** Produck did not return confirmed per-operation credit debits in the response envelopes, so the local ledger reserves a conservative planning estimate (10 credits/op). Live Gemini inference timed out during verification and remains disabled.
- **Human-in-the-loop:** BidDelta assists procurement review; teams remain responsible for eligibility, compliance, and final bid submission decisions.

---

## Team

| Detail | Information |
| --- | --- |
| **Team** | LONELY |
| **Team Leader** | Aditya Sa (`sinhaady14@gmail.com`) |
| **Teammate** | Prerit Nag |
| **Discord** | `adityasinha5002` |
| **Repository** | [github.com/Sinhaady/BigDelta](https://github.com/Sinhaady/BigDelta) |
