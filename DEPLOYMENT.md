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

Open http://127.0.0.1:3000, authenticate and check /api/health. Load the historical demo. Inspect the SSE timeline and open a PDF. Run `docker compose restart bid`, sign in and verify the same project, decisions and PDF remain available. Stop via `docker compose down` without deleting volumes. Configuration was checked locally. The Docker Desktop Linux engine pipe was unavailable, so build and restart inside containers remain release gates. Production Node restart has a separate test.

## Hosted strategy

Use a private VM with the same single service, persistent workspace:/app/data, encrypted disk, restricted operator access and managed TLS. Keep the upstream bound to loopback. Reject non-HTTPS requests, strip untrusted forwarding headers, set the upstream Host to the public host, forward the HTTPS scheme and disable buffering, compression and caching for /api/runs/*/events. Allow at least 220 seconds for long responses. Restrict uploads to 25 MiB and limit request and connection rates. Check authenticated health from inside the network. Set a CPU and memory limit after measuring the actual workload. No hosting or publication has been performed.

## Backup and restoration

Stop the writer and confirm there are no active investigations. Copy the complete data directory or snapshot the stopped workspace volume to encrypted, access-controlled storage. Keep the DB, WAL, SHM if present, files directory, application commit and environment configuration separately secured. Never copy only a live SQLite file.

Restore to a new empty volume or separate directory, preserving the original. Keep live flags false. Set DATABASE_PATH to the restored file for Node. Start the same version first, verify /api/health, run SQLite integrity_check and foreign_key_check, compare project and decision counts, then reopen a few evidence PDFs and verify their SHA-256. Retain the old copy until checked. Before resuming external activity confirm settlement and reconcile credits against the dashboard. A restored ledger may predate charges. Roll back code and data together if a migration fails.
