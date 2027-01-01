import { labels, type Workspace, type Finding } from "../model";
import { equivalent, readiness } from "../analysis";
const stamp = (n: number) =>
  new Date(n).toLocaleString("en-GB", { timeZone: "Asia/Kolkata" }) + " IST";
export function executive(w: Workspace) {
  const findings = w.summary?.findings || [],
    score = readiness(findings, w.items);
  const changed = findings.filter(
    (f) =>
      f.status === "Verified" &&
      (!f.original ||
        !equivalent(f.field, f.original, f.effective) ||
        f.kind === "Outdated company draft"),
  );
  const priority = ["Critical", "High", "Unknown", "Medium", "Low"];
  const actions = findings
    .flatMap((f) => {
      const item = w.items.find((i) => i.field === f.field);
      if (
        f.status === "Verified" &&
        item?.done &&
        equivalent(f.field, item.value, f.effective)
      )
        return [];
      const action =
        f.status !== "Verified"
          ? "Confirm source evidence"
          : !item?.value
            ? "Prepare entry"
            : equivalent(f.field, item.value, f.effective)
              ? "Complete reopened work"
              : "Update company entry";
      return [{ ...f, action }];
    })
    .sort(
      (a, b) => priority.indexOf(a.severity) - priority.indexOf(b.severity),
    );
  const docs = w.docs
    .filter((d) => !w.summary?.documents || w.summary.documents.includes(d.id))
    .sort(
      (a, b) =>
        Number(a.version.match(/\d+/)?.[0] || 0) -
        Number(b.version.match(/\d+/)?.[0] || 0),
    );
  const versions = new Set(
    findings
      .filter((f) => f.status === "Verified")
      .flatMap((f) => f.history.map((h) => h.document)),
  );
  return {
    score,
    actions,
    changed,
    docs,
    latest: docs.filter((d) => versions.has(d.id)).at(-1),
    amendments: docs.filter((d) => /amendment|corrigendum/i.test(d.version)),
    teams: [...new Set(actions.map((f) => f.owner))],
    pending: w.proposals.filter((p) => p.status === "pending").length,
  };
}
export function Brief({ w }: { w: Workspace }) {
  const { score, actions, changed, docs, latest, amendments, teams, pending } =
    executive(w);
  return (
    <div className="brief">
      {w.summary?.identity?.map((h) => (
        <a
          key={h.id}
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
          {labels[h.field]} · {h.value} · p. {h.page} · {h.status} ↗
        </a>
      ))}
      <p>
        <b>{w.snapshot?.profile.name || w.profile.name || "Company review"}</b>{" "}
        · {docs.length} documents · {amendments.length} amendments ·{" "}
        {changed.length} verified differences · {pending} pending decisions
      </p>
      <p>
        Latest version supporting a verified term · {latest?.version || "None"}.{" "}
        {score.blockers} open requirements, including{" "}
        {actions.filter((a) => a.severity === "Critical").length} critical at
        investigation. {teams.join(" · ")}
      </p>
      {actions.slice(0, 3).map((a) => (
        <p key={a.field}>
          <strong>{a.owner}</strong> · {a.action} for{" "}
          {labels[a.field].toLowerCase()}. {a.impact}
        </p>
      ))}
      <small>
        {w.demo
          ? "Closed historical tender. Only the selected packet was assessed."
          : "Coverage is limited to the documents and terms shown. Confirm the issuer’s full notice before submission."}{" "}
        {w.summary?.missing.join(" · ")}
      </small>
    </div>
  );
}
export function Evidence({ w, f }: { w: Workspace; f: Finding }) {
  const history = [...f.history];
  // Put paired old and new wording from the same amendment side by side.
  if (
    history.length > 2 &&
    history.every((h) => h.document === history[0].document)
  )
    history.sort(
      (a, b) =>
        a.page - b.page || a.clause.localeCompare(b.clause) || a.rank - b.rank,
    );
  return (
    <>
      <p>
        <b>{f.severity} risk at investigation</b> · {f.rationale}
      </p>
      <p>
        {f.financialImpact} {f.complianceImpact} {f.urgency}
      </p>
      {f.previousValue && (
        <small>Previous effective value · {f.previousValue}</small>
      )}
      <div className="citationGrid">
        {history.map((h) => {
          const doc = w.docs.find((d) => d.id === h.document);
          return (
            <div key={h.id} className="excerpt">
              <small>
                {h.rank === 0
                  ? "Original terms"
                  : h.rank < (f.history.at(-1)?.rank || 0)
                    ? "Earlier terms"
                    : "Latest recorded terms"}{" "}
                · {h.method} · {h.status}
              </small>
              <a
                href={"/api/documents/" + h.document + "#page=" + h.page}
                target="_blank"
                rel="noreferrer"
              >
                {h.version} · p. {h.page} {h.clause} ↗
              </a>
              <blockquote>{h.excerpt}</blockquote>
              {doc && (
                <small>
                  {doc.authority} · {doc.published || "Issue date unknown"}
                  <br />
                  Recorded {stamp(doc.retrieved)}
                </small>
              )}
              {h.source.startsWith("https://") && (
                <a href={h.source} target="_blank" rel="noreferrer">
                  {new URL(h.source).hostname} ↗
                </a>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
export function DiscoveryEvidence({ w }: { w: Workspace }) {
  if (w.selected?.mode !== "Live" || !w.summary) return null;
  const records = w.summary.discovery ?? [];
  return (
    <>
      <h2>How the agent found each PDF</h2>
      {!records.length && (
        <p>No provider result was traced to a new matching PDF in this run.</p>
      )}
      {records.map(({ document, hops }) => {
        const doc = w.docs.find((d) => d.id === document);
        if (!doc) return null;
        return (
          <div className="excerpt" key={document}>
            <a
              href={"/api/documents/" + document}
              target="_blank"
              rel="noreferrer"
            >
              {doc.version} · {doc.quality} ↗
            </a>
            <ol>
              {hops.map((h) => {
                const call = w.executions.find((c) => c.id === h.execution);
                return (
                  <li key={h.execution}>
                    <b>{call?.service || "Unknown service"}</b> ·{" "}
                    {h.task === "search"
                      ? "Tender search"
                      : "Attachment lookup"}{" "}
                    · {call?.transport} ·{" "}
                    {call?.status === "cached"
                      ? "cached result"
                      : call?.status === "success"
                        ? "fresh response"
                        : "unconfirmed"}
                    <br />
                    <small>
                      Operation #{h.execution} · {h.route} · {h.url}
                    </small>
                  </li>
                );
              })}
            </ol>
            <p>
              Supported findings ·{" "}
              {w.summary?.findings
                .filter((f) => f.history.some((h) => h.document === document))
                .map((f) => labels[f.field])
                .join(", ") || "None"}
            </p>
          </div>
        );
      })}
    </>
  );
}
export function Inspector({ w }: { w: Workspace }) {
  const x = w.executions,
    summary = w.summary;
  return (
    <section>
      <div className="sectionHead">
        <h2>Integration activity</h2>
        <span className="mode">{w.selected?.mode || "No run"}</span>
      </div>
      <div className="pad">
        <b>{w.tender || w.title}</b>
        {w.selected && <small>Investigation {w.selected.id}</small>}
        <div className="transportGrid">
          {["MCP", "REST"].map((transport) => {
            const records = x.filter((c) => c.transport === transport);
            const fresh = records.filter(
              (c) =>
                c.status === "success" &&
                (c.operation === "call" || c.request === "execute"),
            );
            return (
              <div key={transport}>
                <strong>Produck {transport}</strong>
                <p>
                  {fresh.length
                    ? fresh.length + " successful execution responses"
                    : "No verified provider execution"}
                </p>
                <small>
                  {records.filter((c) => c.status === "cached").length} cached ·{" "}
                  {records.filter((c) => c.status === "failed").length} failed ·{" "}
                  {records.filter((c) => c.status === "reserved").length}{" "}
                  unsettled
                </small>
              </div>
            );
          })}
        </div>
        <p>
          {w.events.find((e) => e.title === "Plan created")?.detail ||
            "Run an investigation to record an objective."}
        </p>
        <p>{w.phases.map((p) => p.stage).join(" → ")}</p>
        <DiscoveryEvidence w={w} />
        <div className="traceStats">
          <div>
            <small>Reserved ceiling</small>
            <strong>{x.reduce((n, c) => n + c.reserved, 0)} credits</strong>
          </div>
          <div>
            <small>Reported charge</small>
            <strong>
              {!x.some((c) => c.reserved)
                ? "No calls"
                : x.some((c) => c.reserved && c.reported === null)
                  ? "Unknown"
                  : x.reduce((n, c) => n + (c.reported || 0), 0)}
            </strong>
          </div>
          <div>
            <small>Reserve floor</small>
            <strong>250 credits</strong>
          </div>
        </div>
        <p>
          Remote balance unverified. Failed calls retain their reservation until
          reconciliation.
        </p>
        {!x.length && (
          <p className="notice">
            No Produck requests recorded for this investigation.
          </p>
        )}
        {x.map((c) => (
          <details className="event" key={c.id} open>
            <summary>
              #{c.id} · {c.transport} · {c.service} / {c.operation} ·{" "}
              {c.status === "reserved"
                ? w.selected?.status === "running"
                  ? "Running"
                  : "Unverified"
                : c.status}
            </summary>
            <p>
              {stamp(c.started)} · {c.ms === null ? "No timing" : c.ms + " ms"}{" "}
              · {c.request} · {c.sources ?? "—"} eligible links
            </p>
            <small>
              Reserved {c.reserved} · Reported {c.reported ?? "Unknown"} ·
              Estimate {c.estimate ?? "Unknown"} · Remote run ID{" "}
              {c.remote || "Unavailable"}
            </small>
          </details>
        ))}
        <h2>Selection and recovery</h2>
        {w.events
          .filter((e) =>
            /plan|select|discover|route|provider|fallback|alternative|matched|unavailable|schema|cache|incomplete/i.test(
              e.title,
            ),
          )
          .map((e) => (
            <p key={e.id}>
              <b>{e.title}</b> · {e.detail}
            </p>
          ))}
        {summary && (
          <p>
            {executive(w).docs.length} documents in the run · {summary.duration}{" "}
            ms elapsed
          </p>
        )}
      </div>
    </section>
  );
}
