# BidDelta 3.0

BidDelta checks a company’s bid against a chain of tender documents. It follows missing references, compares effective terms with the working checklist and reopens the responsible team’s work only after an operator approves a correction.

**Release status** · Offline workflow tested. Live Produck, Gemini, Groq and Docker runtime proof remain open. Keep the 250-credit reserve intact. No external execution is needed for the local demo.

## Start on Windows

Use Node 22.20 and npm in this repository. For a clean checkout run

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open http://127.0.0.1:3000. Choose **Load historical demo** or select the existing historical project and run an investigation. Use `npm.cmd run dev` for local editing. The optional `npm.cmd run seed` adds a historical project to the configured database. Standalone scripts read process variables. Next also loads local environment files. Keep these files private.

## Use the workspace

1. Enter a project name, tender ID, department, reviewed official URL or uploaded PDF in **New tender**. Include the exact ID to establish identity. Add existing company terms and edit the company profile. Without a reviewed live plan, a title or URL alone leaves an evidence gap.
2. Attach unlocked text PDFs under **Documents**. **Run investigation** uses local evidence by default. Watch the investigation timeline and inspect missing references. An unsupported document or unconfirmed tender remains open for review.
3. Open the executive summary, table or impact graph. Inspect the exact quote, page, version and provenance. Review the proposed edit and enter a rationale. Approval changes the checklist and reopens the task. Record completion separately.
4. Inspect **Activity** for decisions and revisions, **Integrations** for recorded operations and the run selector for previous findings. **Export** provides current CSV, investigation JSON and a print view with the selected investigation and current checklist.

For a second offline case, create a project with ID `2026_DARE_937190_1` and attach `fixtures/circot.pdf`. Its public file digest is pinned. Expect a partial review. The official PDF contains more obligations than the eight annotated fields.

## Verification and operating guides

See [judging evidence and outstanding requirements](HACKATHON_SUBMISSION.md#judging-evidence). To exercise two simulated MCP services with a real PDF and no paid requests, run `npm.cmd test -- tests/mcp-investigation.test.ts`. The test checks the source trail, cached replay and revoked approval.

- [Traceability](REQUIREMENTS_TRACEABILITY.md), [plan](IMPLEMENTATION_PLAN.md), [progress](PROGRESS.md) and [release gates](RELEASE_CHECKLIST.md)
- [Architecture](ARCHITECTURE.md), [API](API_CONTRACTS.md), [Produck](PRODUCK_INTEGRATION.md) and [private settings template](.env.example)
- [Security](SECURITY_REVIEW.md), [deployment](DEPLOYMENT.md), [test commands](TEST_REPORT.md) and [evaluation](EVALUATION.md)
- [Demo scripts](DEMO.md), [submission draft](HACKATHON_SUBMISSION.md) and [release report](RELEASE_REPORT.md)

The MEA packet is a selected closed historical case and the company is fictional. BidDelta never submits bids, signs documents, initiates payments or guarantees eligibility.
