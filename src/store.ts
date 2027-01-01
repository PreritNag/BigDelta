import { database, rows, one, write, check, sql, uid, json } from "./db";
import {
  input,
  demoInput,
  labels,
  type Workspace,
  type Run,
  type Source,
  type Project,
  type Profile,
  type Summary,
  type Item,
  type Field,
  type Proposal,
  type Step,
} from "./model";
import { official } from "./documents";
import { enabled } from "./runtime";
export async function create(raw: unknown) {
  const parsed = input.parse(raw),
    p = parsed.demo ? input.parse(demoInput) : parsed;
  check(
    !p.url || official(p.url),
    "Enter a reviewed official HTTPS URL with only public tender references.",
    400,
  );
  const id = uid();
  const db = await database();
  await db.transaction(async (tx) => {
    await tx.run(
      sql`insert into projects values(${id},${p.title},${p.tender},${p.url},${Number(p.demo)},${Date.now()},null)`,
    );
    await tx.run(
      sql`insert into company_profiles values(${id},${json(p.profile)})`,
    );
    for (const [field, value] of Object.entries(p.checklist))
      if (value)
        await tx.run(
          sql`insert into checklist_items values(${id},${field},${value},1,1)`,
        );
  });
  return id;
}
export const project = (id: string) =>
  one<Project>(sql`select * from projects where id=${id}`);
export const listing = () =>
  rows<Project & { status: string; pending: number }>(
    sql`select p.*,r.status,(select count(*) from change_proposals where run=r.id and status='pending') pending from projects p left join agent_runs r on r.id=(select id from agent_runs where project=p.id order by started desc limit 1) order by p.created desc`,
  );
export async function updateProfile(id: string, profile: Profile) {
  await project(id);
  await write(
    sql`update company_profiles set profile=${json(profile)} where project=${id}`,
  );
}
export async function edit(
  id: string,
  field: Field,
  value: string,
  done: boolean,
  revision: number,
) {
  await project(id);
  const db = await database();
  await db.transaction(async (tx) => {
    const current = await tx.get<Item>(
      sql`select * from checklist_items where project=${id} and field=${field}`,
    );
    check(
      (current?.revision || 0) === revision,
      "Checklist changed. Refresh first.",
    );
    await tx.run(
      sql`insert or replace into checklist_items values(${id},${field},${value},${revision + 1},${Number(done)})`,
    );
    await tx.run(
      sql`update tasks set status=${done ? "Complete" : "Open"},updated=${Date.now()} where project=${id} and field=${field}`,
    );
    await tx.run(
      sql`update change_proposals set status='stale' where field=${field} and status='pending' and run in (select id from agent_runs where project=${id})`,
    );
  });
}
export async function workspace(
  id: string,
  runId?: string,
): Promise<Workspace> {
  const p = await project(id);
  // A stopped worker cannot emit a final event. Retain its ledger and checkpoint.
  await write(sql`update agent_runs set status='failed',updated=${Date.now()}
    where project=${id} and status='running' and updated<${Date.now() - 185000}`);
  const runs = await rows<Run>(
    sql`select id,project,status,mode,started,updated from agent_runs where project=${id} order by started desc`,
  );
  const selected = runId ? runs.find((r) => r.id === runId) : runs[0];
  check(!runId || selected, "Unknown investigation", 404);
  const rid = selected?.id || "";
  const profile = JSON.parse(
    (
      await one<{ profile: string }>(
        sql`select profile from company_profiles where project=${id}`,
      )
    ).profile,
  );
  const items = await rows<Item>(
    sql`select c.*,t.owner,t.status from checklist_items c left join tasks t using(project,field) where c.project=${id}`,
  );
  const docs = await rows<Source>(
    sql`select id,project,source,hash,issuer,retrieved,version,published,quality,authority from documents where project=${id} and (${!runId ? 1 : 0} or id in (select document from run_documents where run=${rid})) order by retrieved`,
  );
  const events = await rows<Step>(
    sql`select * from execution_steps where run=${rid} order by id`,
  );
  const proposals = await rows<Proposal>(
    sql`select * from change_proposals where run=${rid}`,
  );
  const audit = await rows<Proposal>(
    sql`select p.*,a.at,a.actor,details.notes,details.rationale from approvals a left join decision_details details on details.proposal=a.proposal join change_proposals p on p.id=a.proposal join agent_runs r on r.id=p.run where r.project=${id} order by a.at desc`,
  );
  const summary: Summary | null = selected
    ? JSON.parse(
        (
          await one<{ summary: string }>(
            sql`select summary from agent_runs where id=${rid}`,
          )
        ).summary,
      )
    : null;
  const [snap] = await rows<{ profile: string; items: string }>(
    sql`select * from snapshots where run=${rid}`,
  );
  return {
    ...p,
    snapshot: snap
      ? { profile: JSON.parse(snap.profile), items: JSON.parse(snap.items) }
      : undefined,
    phases: await rows(
      sql`select stage,at from phases where run=${rid} order by id`,
    ),
    executions: await rows(
      sql`select id,service,transport,operation,request,status,ms,started,reserved,reported,estimate,sources,remote from provider_executions where run=${rid} order by id`,
    ),
    revisions: await rows(
      sql`select field,revision,value,done,at from revisions where project=${id} order by at desc,revision desc limit 200`,
    ),
    profile,
    items,
    runs,
    selected,
    docs,
    events,
    proposals,
    audit,
    summary,
    live: enabled() && !p.demo && liveScopeMatches(p, profile),
  };
}
function liveScopeMatches(p: Project, profile: Profile) {
  const raw = process.env.PRODUCK_LIVE_SCOPE;
  if (!raw) return true;
  try {
    const scope = JSON.parse(raw);
    return (
      p.tender === scope.tender &&
      profile.department === scope.department &&
      !p.url
    );
  } catch {
    return false;
  }
}
export async function decide(
  id: string,
  project: string,
  decision: "approved" | "rejected",
  notes = "",
  rationale = "",
) {
  const db = await database();
  return db.transaction(
    async (tx) => {
      const p = await tx.get<
        Proposal & { revision: number; owner: string; verification: string }
      >(
        sql`select p.*,e.status verification,t.owner from change_proposals p join agent_runs r on r.id=p.run join evidence e on e.fact=p.fact join tasks t on t.project=r.project and t.field=p.field where p.id=${id} and r.project=${project}`,
      );
      check(p, "Unknown proposal", 404);
      if (p.status === decision) return decision;
      check(
        p.status === "pending" && p.verification === "Verified",
        "Decision closed or evidence not verified",
      );
      const latest = await tx.get<Run>(
        sql`select id from agent_runs where project=${project} order by started desc limit 1`,
      );
      check(latest?.id === p.run, "A newer investigation exists");
      const item = await tx.get<Item>(
        sql`select * from checklist_items where project=${project} and field=${p.field}`,
      );
      check(
        item?.revision === p.revision && item.value === p.prior,
        "Stale checklist revision",
      );
      if (decision === "approved") {
        await tx.run(
          sql`update checklist_items set value=${p.proposed},revision=revision+1,done=0 where project=${project} and field=${p.field}`,
        );
        await tx.run(
          sql`update tasks set status='Reopened',updated=${Date.now()} where project=${project} and field=${p.field}`,
        );
        const saved = await tx.get<Item>(
          sql`select * from checklist_items join tasks using(project,field) where project=${project} and field=${p.field}`,
        );
        check(
          saved?.value === p.proposed &&
            saved.revision === p.revision + 1 &&
            !saved.done &&
            saved.status === "Reopened",
          "Verification failed",
        );
      }
      await tx.run(
        sql`insert into approvals values(${id},${decision},${Date.now()},'Workspace owner')`,
      );
      await tx.run(
        sql`insert into decision_details values(${id},${notes},${rationale})`,
      );
      await tx.run(
        sql`update change_proposals set status=${decision} where id=${id}`,
      );
      return decision;
    },
    { behavior: "immediate" },
  );
}
export function csv(w: Workspace) {
  const data = [
    [
      "Requirement",
      "Original",
      "Effective",
      "Checklist",
      "Verification",
      "Review",
      "Owner",
      "Source",
      "Version",
      "Evidence",
    ],
  ];
  const seen = new Set<string>();
  for (const f of w.summary?.findings || []) {
    seen.add(f.field);
    const i = w.items.find((i) => i.field === f.field),
      e = f.history.at(-1);
    data.push([
      labels[f.field],
      f.original,
      f.effective,
      i?.value || "",
      f.status,
      i?.status || (i?.done ? "Complete" : "Pending"),
      f.owner,
      e?.source || "",
      e?.version || "",
      f.history
        .map((h) => h.version + " p." + h.page + " " + h.clause)
        .join(" | "),
    ]);
  }
  for (const i of w.items)
    if (!seen.has(i.field))
      data.push([
        labels[i.field],
        "",
        "",
        i.value,
        "Unverified",
        i.done ? "Complete" : "Pending",
        "",
        "",
        "",
        "",
      ]);
  return (
    "\ufeff" +
    data
      .map((row) =>
        row
          .map(
            (x) =>
              '"' +
              (/^\s*[=+@-]|^[\r\n\t]/.test(x) ? "'" : "") +
              x.replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n")
  );
}
