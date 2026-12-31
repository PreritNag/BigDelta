# BidDelta 3.0

BidDelta reviews a company's tender checklist against source documents. It follows references to earlier amendments, keeps page evidence and proposes individual corrections. An approved edit reopens work for its owner. No submission, signature or payment is performed.

## Run locally

Use Node 22.20 or a compatible newer Node 22 with npm. From the repository root in PowerShell run

```powershell
npm.cmd ci
npm.cmd run seed
npm.cmd run build
npm.cmd start
```

Open http://127.0.0.1:3000. For development use `npm.cmd run dev` instead of building and starting. The seed is optional. In an empty workspace choose **Load historical demo**. The demo reads bundled official PDFs without network access. It is a closed 2024 tender, and Meridian Systems is fictional.

The local demo needs no key. Keep an existing .env or .env.local private. See [.env.example](.env.example). Next loads both. The standalone seed and tests do not load Next environment files. Export DATABASE_PATH into the process if you use a custom location with the seed.

## Review a tender

1. Choose **New tender**, enter the project name and a bid ID, source URL or PDF. Expand the checklist for existing values. Edit the company profile in the sidebar. Each project has its own company record.
2. Add PDFs in **Documents**. Use text PDFs up to 25 MB each. Start the investigation. The timeline names missing references. An ID or URL alone in offline mode produces a partial result. It never loads another tender's findings.
3. Inspect a requirement or graph node. Compare the evidence to the source pages. Review each proposal individually. **Checklist** lets the reviewer edit values and explicitly complete work. Approval alone cannot satisfy a requirement.
4. Mark a run reviewed to compare later results. Use the run menu to see previous evidence. Current checklist and activity remain current. Export a checklist CSV or JSON report.

Open **Investigation → Published Produck catalog** to see the three shortlisted services and the authentication types listed in the public quickstart. The same preview is available with `npx.cmd --no-install tsx scripts/produck-smoke.ts discover`. The preview reads a bundled snapshot without checking account access or calling the router.

Read [the integration record](PRODUCK_INTEGRATION.md) before any live operation. [Architecture](ARCHITECTURE.md) covers supported document formats and limits. [Progress and release audit](PROGRESS.md), [test report](TEST_REPORT.md) and [demo script](DEMO.md) track the submission.

## Checks

```powershell
npm.cmd run check
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run e2e
```

Playwright uses installed Chrome, an isolated SQLite file, and a free loopback port. Set CHROME_CHANNEL to msedge if necessary. It starts and stops its own production server. Do not run another build or dev server against .next during this check.

## Deployment

Run `docker compose up --build` on a machine running Docker with Linux containers. Compose binds port 3000 to loopback and persists /app/data on the workspace volume. Load the fixture from the UI. Keep a single instance, persist and back up the entire volume, and stop the process before copying SQLite files.

For remote access set a long random ASCII WORKSPACE_PASSWORD on the server, use Basic username `owner`, and terminate HTTPS at a trusted reverse proxy with SSE buffering disabled. Keep the upstream inaccessible directly. This is a single operator workspace. Do not share an instance across untrusted bidders. The provided Compose configuration disables paid integrations. Verify access controls and storage on the host before accepting sensitive files.
