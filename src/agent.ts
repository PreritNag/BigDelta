import { advance, controllers } from "./workflow";
import {
  sql,
  write,
  one,
  rows,
  database,
  check,
  uid,
  json,
  Problem,
} from "./db";
import { workspace } from "./store";
import { compare, extractFacts } from "./analysis";
import {
  references,
  fixture,
  savePdf,
  download,
  matchesTender,
  pdfLink,
} from "./documents";
import { discover, closeRun, modelFacts, type Log } from "./runtime";
import type { DocumentData, Run, Summary, Fact, DiscoveryHop } from "./model";
const bound = (value: string | undefined, max: number) =>
  Math.max(1, Math.min(Number(value) || max, max));
const timeout = bound(process.env.AGENT_TIMEOUT_MS, 180000);
type State = {
  queue: string[];
  seen: string[];
  missing: string[];
  calls: number;
  steps: number;
};
type Stored = Run & { checkpoint: string };
const logFor =
  (run: string): Log =>
  async (title, detail = "") => {
    await write(
      sql`insert into execution_steps(run,at,title,detail) values(${run},${Date.now()},${title},${detail.slice(0, 1800)})`,
    );
  };
export async function start(project: string, live = false) {
  const w = await workspace(project);
  check(!live || w.live, "Live integration unavailable");
  const run = uid(),
    now = Date.now();
  const state: State = {
    queue: w.demo
      ? ["fixture:0", "fixture:2"]
      : live
        ? [
            "search:original tender and all corrigenda",
            ...(w.url ? [w.url] : []),
          ]
        : [],
    seen: [],
    missing: [],
    calls: 0,
    steps: 0,
  };
  const r = await write(
    sql`insert or ignore into agent_runs values(${run},${project},'running',${w.demo ? "Historical fixture" : live ? "Live" : "Local PDFs"},${now},${now},${json(state)},null)`,
  );
  check(r.rowsAffected, "An investigation is running");
  return run;
}
export async function resume(id: string) {
  const r = await one<Run>(sql`select * from agent_runs where id=${id}`);
  check(
    r.mode !== "Live",
    "Start a newly approved live run to avoid replaying charged calls.",
  );
  const result = await write(
    sql`update or ignore agent_runs set status='running',updated=${Date.now()} where id=${id} and (status='failed' or (status='running' and updated<${Date.now() - timeout - 5000})) and id=(select id from agent_runs where project=${r.project} order by started desc limit 1)`,
  );
  check(result.rowsAffected, "Run already active or closed");
  await write(
    sql`insert into phases(run,stage,at) values(${id},'queued',${Date.now()})`,
  );
  await logFor(id)(
    "Investigation resumed",
    "Restoring saved documents and queue",
  );
}
export async function investigate(id: string) {
  const run = await one<Stored>(sql`select * from agent_runs where id=${id}`);
  if (run.status !== "running") return;
  const log = logFor(id),
    state: State = JSON.parse(run.checkpoint),
    live = run.mode === "Live";
  const deadline = Date.now() + timeout;
  const control = new AbortController();
  const signal = AbortSignal.any([
    control.signal,
    AbortSignal.timeout(Math.ceil(timeout)),
  ]);
  controllers.set(id, control);
  function tick(external = false) {
    signal.throwIfAborted();
    check(
      ++state.steps <= bound(process.env.MAX_AGENT_STEPS, 25) &&
        Date.now() < deadline,
      "Investigation budget exhausted",
    );
    if (external)
      check(
        ++state.calls <= bound(process.env.MAX_EXTERNAL_CALLS, 15),
        "External request limit reached",
      );
  }
  const call = () => tick(true);
  const save = () =>
    write(
      sql`update agent_runs set checkpoint=${json(state)},updated=${Date.now()} where id=${id}`,
    );
  try {
    await advance(id, "planning");
    const w = await workspace(run.project);
    check(w.docs.length <= 40, "Too many documents for one investigation");
    const previous = w.reviewed
      ? (await workspace(w.id, w.reviewed)).summary
      : null;
    await log(
      "Investigation started",
      run.mode + " · " + (w.tender || w.title),
    );
    await log(
      "Plan created",
      `Review ${w.profile.name || "company"} against ${w.demo ? "the historical MEA packet" : live ? "official sources and attached PDFs" : "attached PDFs"}. Resolve references, verify clauses and compare ${w.items.length} checklist items.`,
    );
    await advance(id, "retrieving");
    const docs = new Map<string, DocumentData>();
    const paths = new Map<string, DiscoveryHop[]>();
    const discovery: NonNullable<Summary["discovery"]> = [];
    const add = async (d: DocumentData) => {
      if (docs.has(d.hash)) return;
      docs.set(d.hash, d);
      await write(
        sql`insert or ignore into run_documents values(${id},${d.id})`,
      );
      await log(
        "Document retrieved",
        d.version +
          " · " +
          d.authority +
          " · " +
          d.pages.length +
          " pages · " +
          d.quality,
      );
    };
    const stored = await rows<Omit<DocumentData, "pages"> & { pages: string }>(
      sql`select * from documents where project=${w.id} and (authority='User upload' or (authority='Official' and not exists(select 1 from run_documents rd join agent_runs a on a.id=rd.run where rd.document=documents.id and a.mode='Live')) or id in (select document from run_documents where run=${id}))`,
    );
    for (const d of stored) await add({ ...d, pages: JSON.parse(d.pages) });
    const numbers = (d: DocumentData) => references(d.version);
    const refs = (d: DocumentData) =>
      references(
        (d.authority === "Official fixture" && d.version === "Corrigendum 1"
          ? d.pages.slice(13)
          : d.pages
        ).join(" "),
      ).filter((n) => !numbers(d).includes(n));
    const resolved = (n: number) =>
      [...docs.values()].some(
        (d) =>
          numbers(d).includes(n) &&
          d.quality === "Extracted" &&
          (w.demo ||
            (!!w.tender && matchesTender(w.tender, d.pages.join(" ")))),
      );
    const scheduled = new Set<number>();
    while (true) {
      if (!state.queue.length) {
        for (const d of docs.values())
          for (const n of refs(d)) {
            if (!resolved(n) && !scheduled.has(n)) {
              scheduled.add(n);
              await log(
                "Missing reference detected",
                d.version + " → Corrigendum " + n,
              );
              if (w.demo && n === 1) state.queue.push("fixture:1");
              else if (live) state.queue.push("search:corrigendum " + n);
            }
          }
        if (!state.queue.length) break;
        await advance(id, "replanning");
        await save();
        await advance(id, "retrieving");
        await log(
          "Plan updated",
          "Retrieve the referenced amendment before comparison",
        );
      }
      const task = state.queue[0];
      if (!state.seen.includes(task)) {
        tick();
        try {
          if (task.startsWith("fixture:"))
            await add(await fixture(w, Number(task.slice(8))));
          else if (live) {
            if (task.startsWith("search:") || !pdfLink(task)) {
              await advance(id, "discovering");
              const goal = `${w.tender || w.title} ${w.profile.department || ""} official government PDF ${task.startsWith("search:") ? task.slice(7) : "attachments"}`;
              const candidates = await discover(
                id,
                goal,
                task.startsWith("search:") ? "" : task,
                call,
                log,
                "",
                signal,
                paths,
              );
              if (!candidates.length) {
                state.missing.push("No eligible PDF returned for " + goal);
                await log(
                  "Discovery incomplete",
                  "Review the route activity and supply the missing document.",
                );
              }
              state.queue.push(...candidates);
            } else {
              call();
              await log("Local PDF download", task);
              let finalUrl = task;
              const redirect = (next: string) => {
                call();
                finalUrl = next;
              };
              let bytes: Buffer;
              try {
                bytes = await download(
                  task,
                  deadline - Date.now(),
                  signal,
                  0,
                  redirect,
                );
              } catch (err) {
                if (err instanceof Problem) throw err;
                call();
                await log(
                  "Retry initiated",
                  "Transient PDF read failure · final attempt",
                );
                bytes = await download(
                  task,
                  deadline - Date.now(),
                  signal,
                  0,
                  redirect,
                );
              }
              const doc = await savePdf(w, bytes, finalUrl);
              if (doc.authority === "Official") {
                const hops = paths.get(task);
                if (hops && !docs.has(doc.hash))
                  discovery.push({ document: doc.id, hops });
                await add(doc);
              } else
                state.missing.push("Unconfirmed tender ID · " + doc.version);
            }
          }
        } catch (e) {
          if (!live) throw e;
          state.missing.push(
            e instanceof Problem ? e.message : "External retrieval failed",
          );
          await log("Retrieval incomplete", state.missing.at(-1));
        }
        if (live && (task.startsWith("search:") || !pdfLink(task)))
          await advance(id, "retrieving");
        state.seen.push(task);
      }
      state.queue.shift();
      await save();
    }
    if (
      !w.demo &&
      docs.size &&
      ![...docs.values()].some((d) => d.version === "Original tender")
    )
      state.missing.push("Original tender not identified");
    if (!docs.size)
      state.missing.push(
        "No matching documents. Attach a PDF to investigate offline.",
      );
    await closeRun(id, log);
    await advance(id, "extracting");
    await log("Extracting requirements", docs.size + " documents available");
    const facts: Fact[] = [];
    for (const d of docs.values()) {
      tick();
      if (d.quality !== "Extracted")
        state.missing.push(d.version + " needs a text copy");
      for (const n of refs(d)) {
        await write(
          sql`insert or replace into document_references values(${id},${d.id},${String(n)},${Number(resolved(n))})`,
        );
        if (!resolved(n)) state.missing.push("Corrigendum " + n);
        else await log("Reference resolved", d.version + " → Corrigendum " + n);
      }
      const local = extractFacts(d, w.profile.custom);
      if (local.length >= 200)
        state.missing.push("Field limit reached. Review remaining text.");
      if (
        !w.demo &&
        !local.length &&
        d.quality === "Extracted" &&
        (!live || process.env.LLM_LIVE !== "true")
      )
        state.missing.push(
          "Unsupported layout or unknown fields in " + d.version,
        );
      if (live)
        try {
          local.push(
            ...(
              await modelFacts(
                d,
                call,
                async (title, detail) => {
                  await log(title, detail);
                  if (title === "Model coverage incomplete")
                    state.missing.push(title);
                },
                signal,
              )
            ).filter(
              (f) =>
                !local.some(
                  (a) => a.field === f.field && a.normalized === f.normalized,
                ),
            ),
          );
        } catch {
          state.missing.push("Model extraction incomplete");
        }
      facts.push(...local);
    }
    await advance(id, "verifying");
    await log("Validating evidence", facts.length + " candidate facts");
    signal.throwIfAborted();
    if (
      !facts.some((f) => !["identifier", "issuer"].includes(f.field)) &&
      docs.size
    )
      state.missing.push("No supported requirement labels found");
    if (!w.demo && [...docs.values()].some((d) => d.authority !== "Official"))
      state.missing.push("Source authority or tender ID requires review");
    if (!w.demo && docs.size) {
      if (!w.tender)
        state.missing.push(
          "Confirm the project tender ID before relying on the results.",
        );
      const originals = [...docs.values()].filter(
        (d) => d.version === "Original tender",
      );
      if (originals.length !== 1)
        state.missing.push("Confirm the baseline document");
      const issuers = new Set(
        [...docs.values()].map((d) => d.issuer.toLowerCase().trim()),
      );
      if (issuers.size !== 1 || issuers.has(""))
        state.missing.push("Confirm the issuer across all documents");
      const amendments = [...docs.values()].flatMap(numbers);
      if (new Set(amendments).size !== amendments.length)
        state.missing.push(
          "Conflicting amendment numbers. Confirm applicability.",
        );
      if (amendments.length && [...docs.values()].some((d) => !d.published))
        state.missing.push(
          "Confirm publication dates before applying amendments.",
        );
      for (let n = 1; n < Math.max(0, ...amendments); n++)
        if (!amendments.includes(n))
          state.missing.push("Confirm amendment " + n);
    }
    await advance(id, "comparing");
    await log(
      "Comparing requirements",
      "Checking the current bid against the source evidence",
    );
    const findings = compare(
      facts,
      w.items,
      w.profile,
      !!state.missing.length,
      previous?.findings,
    );
    const verified = findings.filter((f) => f.status === "Verified").length;
    await log(
      "Evidence checked",
      `${verified} of ${findings.length} requirements verified`,
    );
    for (const f of findings)
      if (f.kind === "Conflicting") await log("Conflicting values", f.field);
    const previousIds = previous
      ? (await workspace(w.id, w.reviewed!)).docs.map((d) => d.id)
      : [];
    const summary: Summary = {
      identity: facts.filter(
        (f) => f.field === "issuer" || f.field === "identifier",
      ),
      ...(live ? { discovery } : {}),
      documents: [...docs.values()].map((d) => d.id),
      references: await rows(
        sql`select document,target,resolved from document_references where run=${id}`,
      ),
      findings,
      missing: [...new Set(state.missing)],
      added: [...docs.values()]
        .filter((d) => !previousIds.includes(d.id))
        .map((d) => d.version),
      duration: Date.now() - run.started,
      calls: state.calls,
      steps: state.steps,
    };
    await log("Preparing report", "Saving citations and checklist decisions");
    const status =
      state.missing.length || verified < findings.length
        ? "partial"
        : "completed";
    const db = await database();
    await db.transaction(async (tx) => {
      signal.throwIfAborted();
      check(
        (await tx.get<Run>(sql`select status from agent_runs where id=${id}`))
          ?.status === "running",
        "Investigation stopped",
      );
      const current = await tx.all<{ field: string; revision: number }>(
        sql`select field,revision from checklist_items where project=${w.id}`,
      );
      check(
        current.length === w.items.length &&
          current.every((row) =>
            w.items.some(
              (item) =>
                item.field === row.field && item.revision === row.revision,
            ),
          ),
        "Checklist edited during investigation. Start a fresh run.",
      );
      await tx.run(
        sql`insert into snapshots values(${id},${json(w.profile)},${json(w.items)})`,
      );
      for (const f of facts) {
        await tx.run(
          sql`insert into extracted_facts values(${f.id},${id},${f.document},${f.field},${f.value},${f.normalized},${f.unit},${f.method})`,
        );
        await tx.run(
          sql`insert into evidence values(${f.id},${f.page},${f.clause},${f.excerpt},${f.status})`,
        );
      }
      for (const f of findings) {
        await tx.run(
          sql`insert or ignore into checklist_items values(${w.id},${f.field},'',1,0)`,
        );
        await tx.run(
          sql`insert into tasks values(${w.id},${f.field},${f.owner},${f.blocker ? "Open" : "Complete"},${Date.now()}) on conflict(project,field) do update set owner=excluded.owner,status=case when tasks.status='Reopened' and excluded.status='Open' then 'Reopened' else excluded.status end,updated=excluded.updated`,
        );
        if (f.kind === "Outdated company draft" && f.status === "Verified") {
          await tx.run(
            sql`insert into change_proposals values(${uid()},${id},${f.field},${f.revision},${f.draft},${f.effective},'pending',${f.history.at(-1)!.id})`,
          );
          await tx.run(
            sql`insert into execution_steps(run,at,title,detail) values(${id},${Date.now()},'Correction proposed',${f.action})`,
          );
        }
      }
      signal.throwIfAborted();
      await tx.run(
        sql`update agent_runs set status=${status},updated=${Date.now()},summary=${json(summary)},checkpoint=${json(state)} where id=${id}`,
      );
      await tx.run(
        sql`insert into execution_steps(run,at,title,detail) values(${id},${Date.now()},${"Investigation " + status},${summary.duration + " ms · " + state.calls + " external requests"})`,
      );
    });
  } catch (e) {
    if (
      control.signal.aborted ||
      (await one<Run>(sql`select status from agent_runs where id=${id}`))
        .status === "cancelled"
    )
      return;
    await log(
      "Investigation failed",
      signal.aborted
        ? "Investigation timeout"
        : e instanceof Problem
          ? e.message
          : "Document processing or storage failure",
    );
    await write(
      sql`update agent_runs set status='failed',updated=${Date.now()} where id=${id} and status='running'`,
    );
  } finally {
    controllers.delete(id);
    await closeRun(id, log);
  }
}
