import { z } from "zod";
import { notFound } from "next/navigation";
import { workspace } from "../../store";
import { labels } from "../../model";
import { Brief, DiscoveryEvidence, executive } from "../review";
import Print from "./print";
export const dynamic = "force-dynamic";
export default async function Report({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; run?: string }>;
}) {
  const q = z
    .object({ project: z.string().uuid(), run: z.string().uuid() })
    .safeParse(await searchParams);
  if (!q.success) notFound();
  const w = await workspace(q.data.project, q.data.run).catch(() => null);
  if (!w?.summary || !w.selected) notFound();
  const { docs, score, actions } = executive(w);
  return (
    <div className="report">
      <Print />
      <small>
        BIDDELTA / INVESTIGATION REPORT · {w.selected.mode} ·{" "}
        {w.selected.status}
      </small>
      <h1>{w.title}</h1>
      <p>
        {w.tender} · {new Date(w.selected.started).toISOString()} ·{" "}
        {w.selected.id}
      </p>
      <h2>Executive summary</h2>
      <Brief w={w} />
      <DiscoveryEvidence w={w} />
      <h2>Document register and amendment sequence</h2>
      {docs.map((d) => (
        <div key={d.id}>
          <strong>
            {d.version} · {d.published || "Undated"}
          </strong>{" "}
          · {d.issuer} · {d.authority} · {d.quality}
          <p>
            {d.source} · Recorded {new Date(d.retrieved).toISOString()}
          </p>
          <small>SHA-256 {d.hash}</small>
        </div>
      ))}
      <h2>Readiness against the current checklist</h2>
      <p>
        {score.status} · {score.satisfied}/{score.total} satisfied ·{" "}
        {score.verified} verified · {score.outdated} outdated · {score.missing}{" "}
        missing · {score.conflicting} conflicts · {score.unresolved} unresolved
        · {score.pending} pending work
      </p>
      {actions.map((a) => (
        <p key={a.field}>
          {a.owner} · {labels[a.field]} · {a.action}
        </p>
      ))}
      <h2>Changes, risk at investigation and evidence</h2>
      {w.summary.findings.map((f) => (
        <div key={f.field}>
          <h3>
            {labels[f.field]} · {f.owner} · {f.status}
          </h3>
          <p>
            Original {f.original || "Unknown"} → previous{" "}
            {f.previousValue || "—"} → effective {f.effective || "Unresolved"}
          </p>
          <p>
            Draft at investigation · {f.draft || "Missing"} · Current entry ·{" "}
            {w.items.find((i) => i.field === f.field)?.value || "Missing"}
          </p>
          <p>
            {f.severity} · {f.rationale} {f.impact} {f.financialImpact}{" "}
            {f.complianceImpact}
          </p>
          {f.history.map((h) => (
            <p key={h.id}>
              <a
                href={
                  (h.source.startsWith("https://")
                    ? h.source
                    : "/api/documents/" + h.document) +
                  "#page=" +
                  h.page
                }
                target="_blank"
                rel="noreferrer"
              >
                {h.version} p. {h.page} {h.clause}
              </a>{" "}
              · {h.method} · {h.status} · “{h.excerpt}”
            </p>
          ))}
        </div>
      ))}
      <h2>Decisions for this run</h2>
      {w.proposals.length === 0 && <p>No corrections proposed.</p>}
      {w.proposals.map((p) => {
        const a = w.audit.find((e) => e.id === p.id);
        return (
          <p key={p.id}>
            {labels[p.field]} · {p.prior} → {p.proposed} · {p.status}{" "}
            {a?.at && new Date(a.at).toISOString()} {a?.actor} {a?.rationale}{" "}
            {a?.notes}
          </p>
        );
      })}
      <h2>Limitations</h2>
      <p>
        {w.summary.missing.join(" · ")} Checklist progress does not establish
        legal eligibility. Confirm remaining obligations with the issuing
        authority before bidding.
      </p>
    </div>
  );
}
