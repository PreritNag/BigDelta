# Deployment and recovery

Use Node 22.20 and npm with the checked-in lockfile. Follow README.md locally. For a dedicated machine, use one long-running Next process and one durable volume. Serverless ephemeral filesystems and concurrent writable replicas risk lost evidence or budget overspend.

## Local container

Set WORKSPACE_PASSWORD in a private environment, using a unique password at least 16 characters long. Compose reads .env or shell variables. The username is owner. No model or Produck keys are required or passed through by Compose.

```powershell
docker compose config --quiet
docker compose build
docker compose up -d
docker compose ps
docker compose logs --tail 30 bid
```

Open http://127.0.0.1:3000, authenticate and check /api/health. Load the historical demo. Inspect the SSE timeline and open a PDF. Run `docker compose restart bid`, sign in and verify the same project, decisions and PDF remain available. Stop via `docker compose down` without deleting volumes. Run `node scripts/container.mjs` for an isolated build and restart check with a random password and port. It retains its test volume. Compose uses init, two CPUs, 1536 MiB memory and a 210-second stop grace period. BIDDELTA_PORT overrides the loopback port. The image copies explicit inputs and excludes environment files. See [verification](LIVE_VERIFICATION.md).

## Hosted strategy

Use a private VM with the same single service, persistent workspace:/app/data, encrypted disk, restricted operator access and managed TLS. Keep the upstream bound to loopback. Reject non-HTTPS requests, strip untrusted forwarding headers, set the upstream Host to the public host, forward the HTTPS scheme and disable buffering, compression and caching for /api/runs/*/events. Allow at least 220 seconds for long responses. Restrict uploads to 25 MiB and limit request and connection rates. Check authenticated health from inside the network. Set a CPU and memory limit after measuring the actual workload. Vercel's durable remote storage path is described below.

## Read-only judge deployment

[Public historical review](https://biddelta-tender-review.goldenpineapple1024.chatgpt.site) serves the generated index alone. Run `npm run judge` to rebuild output/judge/index.html from a new isolated database. The generator disables both live flags. Upload only the generated HTML. No private workspace, server endpoints or provider credentials are needed. Sites hosts this version after the logged-out Vercel request returned 403.

## Full Vercel workspace

[Production workspace](https://big-delta-gold.vercel.app) uses Basic authentication with username `owner` and the private workspace password. The separate read-only demonstration is public.

The Vercel project runs Node 22 with Fluid compute. Turso Starter stores projects, facts, reports, decisions and reservations. Private Vercel Blob stores the evidence PDFs under content-hash paths. PDF reads go through the authenticated application and verify their recorded SHA-256. Local development and Docker continue to use local SQLite and disk.

| Production setting | Purpose |
| --- | --- |
| TURSO_DATABASE_URL / TURSO_AUTH_TOKEN | Database credentials injected by Turso |
| BLOB_READ_WRITE_TOKEN | Private evidence store credential |
| REQUIRE_AUTH / WORKSPACE_PASSWORD | Mandatory authentication with a strong password |
| NEXT_PUBLIC_BIDDELTA_HOSTED | true, displays the hosted upload limit |
| PRODUCK_LIVE_SCOPE | JSON with the exact approved tender and department |
| LLM_LIVE | false until model inference is verified |

Hosted PDF uploads and retrievals support up to 4 MiB to fit Vercel's function payload limit. The local container supports PDFs up to 25 MiB. The PDF worker, its support assets, fixture files and migrations are explicitly included in the deployment trace.

```powershell
npx vercel link --project big-delta
npx vercel deploy --prod
```

Keep the Turso and private Blob integrations connected. The .vercelignore file excludes local workspace storage, credentials and generated output. Configure provider grants only for reviewed operations. Free-tier resource quotas and provider consumption are account-dependent.

The historical demonstration was seeded in Turso. A separate process reopened its six findings and verified all three PDF hashes from private Blob storage. The deployed workspace also passed upload, SSE, saved-report and evidence checks. A fresh authenticated ICAR live investigation executed both Exa and Firecrawl. See [hosted verification](docs/vercel-live-evidence.json).

## Backup and restoration

Stop the writer and confirm there are no active investigations. Copy the complete data directory or snapshot the stopped workspace volume to encrypted, access-controlled storage. Keep the DB, WAL, SHM if present, files directory, application commit and environment configuration separately secured. Never copy only a live SQLite file.

Restore to a new empty volume or separate directory, preserving the original. Keep live flags false. Set DATABASE_PATH to the restored file for Node. Start the same version first, verify /api/health, run SQLite integrity_check and foreign_key_check, compare project and decision counts, then reopen a few evidence PDFs and verify their SHA-256. Retain the old copy until checked. Before resuming external activity confirm settlement and reconcile credits against the dashboard. A restored ledger may predate charges. Roll back code and data together if a migration fails.
