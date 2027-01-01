import { cancel } from "../../../workflow";
import { after } from "next/server";
import { readEvidence } from "../../../evidence-storage";
import { z } from "zod";
import { sql, check, Problem, rows, one, write } from "../../../db";
import {
  workspace,
  create,
  listing,
  updateProfile,
  project,
  edit,
  decide,
  csv,
} from "../../../store";
import { start, resume, investigate } from "../../../agent";
import { readiness } from "../../../analysis";
import { digest, limit, savePdf } from "../../../documents";
import { fields, profileSchema, type Step, type Run } from "../../../model";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 200;
const ok = (v: unknown, status = 200) =>
  Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
async function stream(req: Request, id: string) {
  const enc = new TextEncoder();
  let last = Number(req.headers.get("last-event-id") || 0),
    closed = false;
  check(Number.isSafeInteger(last) && last >= 0, "Invalid event cursor", 400);
  await one(sql`select id from agent_runs where id=${id}`);
  return new Response(
    new ReadableStream({
      cancel() {
        closed = true;
      },
      async start(ctrl) {
        try {
          let heartbeat = 0;
          while (!closed && !req.signal.aborted) {
            if (++heartbeat % 25 === 0)
              ctrl.enqueue(enc.encode(": keepalive\n\n"));
            const run = await one<Run>(
              sql`select status,updated from agent_runs where id=${id}`,
            );
            const events = await rows<Step>(
              sql`select * from execution_steps where run=${id} and id>${last} order by id`,
            );
            for (const e of events) {
              ctrl.enqueue(
                enc.encode(`id: ${e.id}\ndata: ${JSON.stringify(e)}\n\n`),
              );
              last = e.id;
            }
            if (run.status !== "running" || Date.now() - run.updated > 185000) {
              ctrl.enqueue(enc.encode("event: finished\ndata: {}\n\n"));
              break;
            }
            await new Promise((r) => setTimeout(r, 400));
          }
        } finally {
          if (!closed) ctrl.close();
        }
      },
    }),
    {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "private, no-store, no-transform",
        "X-Accel-Buffering": "no",
        "Content-Encoding": "identity",
      },
    },
  );
}
const windows = new Map<string, { reset: number; count: number }>();
function allow(key: string, max: number) {
  const now = Date.now();
  let slot = windows.get(key);
  if (!slot || slot.reset <= now) {
    slot = { reset: now + 60000, count: 0 };
    windows.set(key, slot);
  }
  check(
    ++slot.count <= max,
    "Workspace rate limit reached. Wait a minute and retry.",
    429,
  );
}
async function handler(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  try {
    const parts = (await params).path,
      [kind, id, action] = parts,
      m = req.method,
      url = new URL(req.url);
    check(parts.length <= 3, "Invalid endpoint", 404);
    if (id) z.string().uuid().parse(id);
    const get = m === "GET",
      post = m === "POST";
    if (kind !== "health") allow(get ? "read" : "write", get ? 360 : 60);
    if (!get && action === "documents") allow("pdf", 12);
    if (!get && action === "investigate") allow("runs", 10);
    if (!get) {
      const origin = req.headers.get("origin"),
        site = req.headers.get("sec-fetch-site"),
        protocol =
          req.headers.get("x-forwarded-proto") || url.protocol.slice(0, -1);
      check(
        (!site || site === "same-origin" || site === "none") &&
          (origin === null ||
            ((protocol === "http" || protocol === "https") &&
              origin === protocol + "://" + req.headers.get("host"))),
        "Cross-origin request refused",
        403,
      );
      check(
        req.headers.get("x-biddelta") === "1",
        "Use the BidDelta workspace",
        403,
      );
      const size = Number(req.headers.get("content-length"));
      check(
        !req.headers.get("transfer-encoding") &&
          !req.headers.get("content-encoding") &&
          Number.isSafeInteger(size) &&
          size > 0 &&
          size <= (action === "documents" ? limit : 64000),
        "Request size invalid",
        413,
      );
    }
    if (kind === "health" && get && !id) {
      await one(sql`select count(*) n from projects`);
      return ok({ status: "ok" });
    }
    if (kind === "projects") {
      if (!id && get) return ok(await listing());
      if (!id && post) return ok({ id: await create(await req.json()) }, 201);
      if (id && get) {
        const w = await workspace(id, url.searchParams.get("run") || undefined);
        if (!action) return ok(w);
        if (action === "changes") return ok(w.proposals);
        if (action === "graph")
          return ok({
            documents: w.docs,
            findings: w.summary?.findings || [],
            items: w.items,
          });
        if (action === "readiness")
          return ok(readiness(w.summary?.findings || [], w.items));
        if (action === "export") {
          const report = url.searchParams.get("format") === "json";
          return new Response(report ? JSON.stringify(w, null, 2) : csv(w), {
            headers: {
              "Content-Type": report
                ? "application/json"
                : "text/csv;charset=utf-8",
              "Content-Disposition":
                'attachment; filename="biddelta.' +
                (report ? "json" : "csv") +
                '"',
              "Cache-Control": "no-store",
            },
          });
        }
      }
      if (id && action === "documents" && post) {
        const p = await project(id);
        check(!p.demo, "Create a separate project for uploads");
        const count = await one<{ n: number }>(
          sql`select count(*) n from documents where project=${id}`,
        );
        check(count.n < 25, "Project document limit reached");
        const d = await savePdf(
          p,
          Buffer.from(await req.arrayBuffer()),
          "Local upload",
        );
        return ok({ id: d.id, quality: d.quality });
      }
      if (id && action === "profile" && m === "PUT") {
        await updateProfile(id, profileSchema.parse(await req.json()));
        return ok(true);
      }
      if (id && action === "checklist" && m === "PUT") {
        const i = z
          .object({
            field: z.enum(fields),
            value: z.string().trim().min(1).max(500),
            done: z.boolean(),
            revision: z.number().int().min(0),
          })
          .parse(await req.json());
        await edit(id, i.field, i.value, i.done, i.revision);
        return ok(true);
      }
      if (id && action === "review" && post) {
        const { run } = z
          .object({ run: z.string().uuid() })
          .parse(await req.json());
        const saved = await write(
          sql`update projects set reviewed=${run} where id=${id} and exists(select 1 from agent_runs where id=${run} and project=${id} and summary is not null)`,
        );
        check(saved.rowsAffected, "Investigation unavailable for review", 404);
        return ok(true);
      }
      if (id && action === "investigate" && post) {
        const { live } = z
          .object({ live: z.boolean().default(false) })
          .parse(await req.json());
        const run = await start(id, live);
        after(() => investigate(run));
        return ok({ id: run }, 202);
      }
    }
    if (kind === "runs" && id) {
      if (get && action === "events") return await stream(req, id);
      if (get && !action)
        return ok(
          await workspace(
            (await one<Run>(sql`select project from agent_runs where id=${id}`))
              .project,
            id,
          ),
        );
      if (post && action === "cancel") {
        await cancel(id);
        return ok(true);
      }
      if (post && action === "resume") {
        await resume(id);
        after(() => investigate(id));
        return ok({ id }, 202);
      }
    }
    if (
      kind === "changes" &&
      id &&
      post &&
      (action === "approve" || action === "reject")
    ) {
      const { project, notes, rationale } = z
        .object({
          project: z.string().uuid(),
          notes: z.string().trim().max(1500).default(""),
          rationale: z.string().trim().max(500).default(""),
        })
        .strict()
        .parse(await req.json());
      return ok(
        await decide(
          id,
          project,
          action === "approve" ? "approved" : "rejected",
          notes,
          rationale,
        ),
      );
    }
    if (kind === "documents" && get && id && !action) {
      const d = await one<{ hash: string }>(
        sql`select hash from documents where id=${id}`,
      );
      check(/^[a-f0-9]{64}$/.test(d.hash), "Invalid evidence record");
      const pdf = await readEvidence(d.hash);
      check(digest(pdf) === d.hash, "Evidence integrity check failed");
      return new Response(new Uint8Array(pdf), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'inline; filename="source.pdf"',
          "Cache-Control": "no-store",
          "Content-Security-Policy": "sandbox",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    return ok({ error: "Unknown endpoint" }, 404);
  } catch (e) {
    if (e instanceof Problem) return ok({ error: e.message }, e.status);
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return ok({ error: "Check the required fields and input lengths." }, 400);
    return ok(
      { error: "Could not complete the operation. Refresh and try again." },
      500,
    );
  }
}
export { handler as GET, handler as POST, handler as PUT };
