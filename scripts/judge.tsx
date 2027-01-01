import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mkdirSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { labels } from "../src/model";
import { executive } from "../src/app/review";

// Always build from the reviewed historical packet, never an operator's database.
process.env.DATABASE_PATH =
  "data/judge-" + crypto.randomUUID() + "/workspace.db";
process.env.PRODUCK_LIVE_MODE = "false";
process.env.LLM_LIVE = "false";
const { create, workspace } = await import("../src/store");
const { start, investigate } = await import("../src/agent");
const project = await create({ demo: true, title: "Historical demo" });
const run = await start(project);
await investigate(run);
const w = await workspace(project, run);
assert.equal(w.selected?.status, "completed");
assert.equal(w.executions.length, 0);
assert.equal(w.docs.length, 3);
assert.equal(w.summary?.findings.length, 6);
const { score, pending } = executive(w);
const findings = [...w.summary!.findings].sort(
  (a, b) => Number(b.blocker) - Number(a.blocker),
);
const html = renderToStaticMarkup(
  <html lang="en">
    {/* Standalone HTML rendered by React DOM outside Next's router. */}
    {/* eslint-disable-next-line @next/next/no-head-element */}
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width,initial-scale=1" />
      <meta name="referrer" content="no-referrer" />
      <meta
        httpEquiv="Content-Security-Policy"
        content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
      />
      <title>BidDelta · Historical bid review</title>
      <style>{`
*{box-sizing:border-box}body{margin:0;background:#f4f7f7;color:#182f39;font:16px/1.55 system-ui,sans-serif}
main,nav{width:min(100% - 32px,960px);margin:auto}nav,summary,.counts{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
nav{padding:20px 0;border-bottom:1px solid #ccd8d6}nav b{font-size:22px;letter-spacing:-1px;color:#086959}
a{color:#006452;text-underline-offset:4px}nav a{margin-left:auto}h1{font-size:clamp(30px,5vw,46px);line-height:1.1;letter-spacing:-.04em;margin:8px 0 16px}
header{padding:40px 0 24px}small,p,aside{color:#425765}p{max-width:76ch}small{display:block;font-size:14px}
.counts{border-block:1px solid #ccd8d6;gap:32px;padding:20px 0}.counts b{display:block;font-size:26px;color:#006452}
summary{cursor:pointer;padding:20px;justify-content:space-between}summary:after{content:"+";font-size:22px;color:#086959}details[open] summary:after{content:"−"}
details{background:white;border:1px solid #d7e1df;border-radius:8px;margin:12px 0}summary strong{flex:1 1 220px}summary span{flex:1 1 260px}
section{padding:0 20px 20px;overflow-wrap:anywhere}blockquote{margin:12px 0 18px;background:#eef6f3;border-left:3px solid #087961;padding:14px}
aside{margin:28px 0 52px}a:focus-visible,summary:focus-visible{outline:3px solid #087961}h2{font-size:20px;margin:30px 0 6px}
@media print{body{background:white}details::details-content{display:block;content-visibility:visible}blockquote{break-inside:avoid}}
`}</style>
    </head>
    <body>
      <nav>
        <b>▲ BidDelta</b>
        <small>Read-only historical demo</small>
        <a href="https://github.com/Sinhaady/BigDelta">Source code ↗</a>
      </nav>
      <main>
        <header>
          <small>Ministry of External Affairs · {w.tender}</small>
          <h1>{w.title}</h1>
          <p>
            Meridian Systems is a fictional bidder. Its draft still uses two
            superseded terms. Open each requirement to compare the draft with
            the original and amended clauses.
          </p>
        </header>
        <div className="counts">
          {[
            [score.satisfied + " / " + score.total, "Requirements satisfied"],
            [pending, "Proposed corrections"],
            [w.docs.length, "Source documents"],
          ].map(([v, k]) => (
            <div key={k}>
              <b>{v}</b>
              {k}
            </div>
          ))}
        </div>
        <h2>Requirement review</h2>
        {findings.map((f) => (
          <details key={f.field} open={f.field === "scope"}>
            <summary>
              <strong>
                {labels[f.field]}
                <small>
                  {f.owner} · {f.kind}
                </small>
              </strong>
              <span>
                <small>Draft · {f.draft || "Missing"}</small>Effective ·{" "}
                {f.effective || "Review required"}
              </span>
            </summary>
            <section>
              <p>{f.impact}</p>
              {f.history.map((h) => (
                <div key={h.id}>
                  <a
                    href={h.source + "#page=" + h.page}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {h.version} · page {h.page} · {h.clause} ↗
                  </a>
                  <blockquote>{h.excerpt}</blockquote>
                </div>
              ))}
            </section>
          </details>
        ))}
        <h2>Investigation timeline</h2>
        <details>
          <summary>Review the saved steps</summary>
          <section>
            <ol>
              {w.events.map((e) => (
                <li key={e.id}>
                  <b>{e.title}</b>
                  <small>{e.detail}</small>
                </li>
              ))}
            </ol>
          </section>
        </details>
        <aside>
          Closed tender. BidDelta processed three selected public PDFs locally.
          This review used no hosted Produck calls or model inference. Check the
          full tender record before relying on a clause.
        </aside>
      </main>
    </body>
  </html>,
);
mkdirSync("output/judge", { recursive: true });
writeFileSync("output/judge/index.html", "<!doctype html>" + html);
console.info("Read-only historical demo built", run);
