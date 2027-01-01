# BidDelta 3.0

**Catch tender amendments before they become costly bid mistakes.**

BidDelta is a procurement intelligence workspace built for **Produck Quackathon 2026–27**. It helps procurement, finance and engineering teams discover tender documents, compare amendments with bid commitments and review evidence-backed corrections.

[Public GitHub repository](https://github.com/Sinhaady/BigDelta) · [Full Vercel workspace](https://big-delta-gold.vercel.app) | [Public read-only demo](https://biddelta-tender-review.goldenpineapple1024.chatgpt.site) · [83-second demo video](docs/BidDelta-offline.webm)

![BidDelta review dashboard](docs/screenshots/review-1440.png)

## Hackathon submission

| Item | Details |
| --- | --- |
| Project | BidDelta 3.0 |
| GitHub repository | [Sinhaady/BigDelta](https://github.com/Sinhaady/BigDelta) |
| Repository visibility | Public |
| Full deployment | [Password-protected Vercel workspace](https://big-delta-gold.vercel.app) |
| Public demo | [Explore the historical tender review](https://biddelta-tender-review.goldenpineapple1024.chatgpt.site) |
| Demo video | [Watch or download the 83-second walkthrough](docs/BidDelta-offline.webm) |
| Live Produck evidence | [Verified MCP integration](docs/live-icar-evidence.json) |

### What we built

Tender requirements change through corrigenda and supporting documents. A bid may use the correct deadline while still committing to outdated technical requirements or payment milestones.

BidDelta discovers relevant tender sources, retrieves documents, extracts requirements and compares the effective terms with the bidder's draft. Each finding includes its supporting source, page and excerpt. Reviewers can approve individual corrections, assign responsibility and track reopened work. The workspace preserves investigation history and exports printable reports, CSV and JSON.

### How we used Produck

BidDelta integrates with Produck through its hosted MCP endpoint using dynamic service discovery, route-schema inspection and reviewed Code Mode execution.

In a genuine investigation of the ICAR-CIRCOT tender for civil works in Nagpur, two complementary services executed through Produck in the same application workflow:

1. **Exa** discovered the official tender notice.
2. **Firecrawl** extracted the tender PDF link from that notice.
3. BidDelta retrieved the PDF, verified its document hash, extracted requirements and preserved the provenance of each provider contribution.

The investigation identified **nine requirements and 11 source citations**. Four requirements were verified and five require human review. Separate Produck REST discovery, schema retrieval and Exa execution also succeeded.

[Live execution screenshot](docs/screenshots/live-integrations.png) · [Sanitized local execution evidence](docs/live-icar-evidence.json) | [Vercel live execution evidence](docs/vercel-live-evidence.json) | [Hosted screenshot](docs/screenshots/vercel-live-integrations.png) · [Official tender PDF](https://circot.icar.gov.in/sites/default/files/E_TENDER_No_52026_27.pdf)

### Team and contact

| Detail | Information |
| --- | --- |
| Team name | *LONELY* |
| Team leader | *Aditya Sa* |
| Contact email | *sinhaady14@gmail.com* |
| Teammates | *Prerit Nag* |
| Discord handle | *adityasinha5002* |

## Product features

- Tender and corrigendum discovery through Produck MCP.
- PDF extraction, document comparison and evidence-linked findings.
- Company checklist, reviewer approvals and responsibility tracking.
- Streaming investigation timeline and provider execution provenance.
- Durable investigation history and report exports.

[Mobile review](docs/screenshots/review-390.png) · [Evidence viewer](docs/screenshots/evidence-1440.png)

## Technology stack

Next.js, React, TypeScript, SQLite, Drizzle ORM, PDF.js, React Flow, Radix UI, Produck MCP and REST, and optional Gemini/Groq structured extraction.

[Architecture diagrams](ARCHITECTURE.md) · [API contracts](API_CONTRACTS.md) · [Produck integration](PRODUCK_INTEGRATION.md)

## Run locally

Use Node.js 22.20 and npm.

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:3000 and choose **Load historical demo**. Local review needs no external API credentials.

Copy [.env.example](.env.example) into your private environment when configuring live access. Use a persistent database and PDF directory. The [deployment guide](DEPLOYMENT.md) covers authentication and persistent container hosting.

For the full hosted workspace, sign in as the authorized owner. Approved live execution is scoped to tender ID 2026_DARE_937190_1 and department ICAR CIRCOT Nagpur. Hosted PDFs are capped at 4 MiB.

## Verification and limitations

- 41 automated tests passed, along with lint, TypeScript, production build and Chromium end-to-end checks.
- Docker and authenticated SQLite restart preserved investigation evidence.
- Hosted Produck MCP and REST execution were verified through the live ICAR investigation.
- The read-only website and recorded demo present the historical workflow. The authenticated Vercel workspace uses Turso for durable records and private Blob for PDF evidence. Gemini inference remains pending.
- Actual provider billing was unavailable. Model inference through Gemini timed out during the two verification attempts.

[Passing CI](https://github.com/Sinhaady/BigDelta/actions/runs/53134673580) · [Live verification report](LIVE_VERIFICATION.md) · [Security review](SECURITY_REVIEW.md) · [Release checklist](RELEASE_CHECKLIST.md)

BidDelta supports human procurement review. Reviewers remain responsible for eligibility, compliance and final submission decisions.
