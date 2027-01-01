"use client";
import { useState, useEffect, useCallback, type FormEvent } from "react";
import { Brief, Inspector, Evidence } from "./review";
import dynamic from "next/dynamic";
import { Dialog } from "radix-ui";
import {
  LayoutDashboard,
  ScanSearch,
  Files,
  ListChecks,
  History,
  Plus,
  ChevronRight,
  Play,
  Download,
  FolderOpen,
  Building2,
  Check,
  ArrowRight,
  ShieldCheck,
  Clock3,
  TriangleAlert,
  FileText,
  Network,
  Table2,
  FileDown,
  ChevronDown,
  Layers,
  CalendarDays,
  Wallet,
  Shield,
  Boxes,
  X,
  PanelLeft,
  ArrowUpRight,
  Activity,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import {
  labels,
  profileLabels,
  fields,
  type Workspace,
  type Project,
  type Step,
  type Field,
  type Finding,
} from "../model";
import { equivalent, readiness } from "../analysis";
import { publishedCatalog } from "../integrations/produck/catalog";
import { Button } from "./button";
const Graph = dynamic(() => import("./graph"), { ssr: false });
const uploadMaxMb = process.env.NEXT_PUBLIC_BIDDELTA_HOSTED === "true" ? 4 : 25;
const nav = [
  ["Bid review", LayoutDashboard],
  ["Investigation", ScanSearch],
  ["Checklist", ListChecks],
  ["Documents", Files],
  ["Activity", History],
  ["Integrations", Activity],
] as const;
const icons = {
  scope: Boxes,
  payment: Wallet,
  deadline: CalendarDays,
  deposit: Clock3,
  audit: Shield,
  emd: Building2,
};
const date = (n: number) =>
  new Date(n).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
const compact = (s: string) =>
  s
    .replace(" (Standardisation Testing and Quality Certification)", "")
    .replace("additional use cases", "use cases")
    .replace(" till 1100 hours", " · 11:00")
    .replace(" till 1500 hours", " · 15:00")
    .replace("Rs 21,75,000/-", "₹21,75,000") || "—";
async function api<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T> {
  const r = await fetch("/api/" + path, {
    signal: AbortSignal.timeout(body instanceof File ? 60000 : 20000),
    method,
    cache: "no-store",
    headers: {
      "x-biddelta": "1",
      "Content-Type":
        body instanceof File ? "application/pdf" : "application/json",
    },
    body: body instanceof File ? body : body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw Error(
      "Workspace connection interrupted. Refresh to check saved changes before retrying.",
    );
  });
  if (r.status === 401) throw Error("Sign in again to access the workspace.");
  if (r.status === 413) throw Error("PDF exceeds the deployment upload limit.");
  if (r.status === 503)
    throw Error(
      "Workspace unavailable. Check the server and authentication settings.",
    );
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("Unexpected server response. Refresh and try again.");
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Action failed");
  return data;
}
type Entry = Project & { status?: string; pending: number };
export default function Page() {
  const [w, set] = useState<Workspace>(),
    [projects, list] = useState<Entry[]>([]),
    [tab, go] = useState(0),
    [modal, show] = useState(""),
    [field, select] = useState<Field>("scope"),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [ready, loaded] = useState(false),
    [graph, view] = useState(false),
    [filter, filterBy] = useState("All"),
    [query, search] = useState(""),
    [menu, toggle] = useState(false),
    [notice, notify] = useState("");
  const load = useCallback(async (id?: string, run?: string) => {
    const entries = await api<Entry[]>("projects");
    list(entries);
    const key =
      id ||
      entries.find((p) => p.id === localStorage.getItem("bid"))?.id ||
      entries[0]?.id;
    if (key) {
      const next = await api<Workspace>(
        "projects/" + key + (run ? "?run=" + run : ""),
      );
      set(next);
      localStorage.setItem("bid", key);
    }
    loaded(true);
  }, []);
  useEffect(() => {
    load().catch((e) => {
      fail(e.message);
      loaded(true);
    });
  }, [load]);
  const run = w?.selected,
    active = run?.status === "running",
    rid = run?.id,
    pid = w?.id,
    path = "projects/" + pid;
  useEffect(() => {
    if (!rid || !active || !pid) return;
    let disposed = false;
    let loading = false;
    async function refresh() {
      if (disposed || loading) return;
      loading = true;
      try {
        const next = await api<Workspace>("projects/" + pid);
        if (!disposed) {
          set((current) => (current?.selected?.id === rid ? next : current));
          if (next.selected?.status !== "running")
            list(await api<Entry[]>("projects"));
        }
      } catch (e) {
        if (!disposed) fail(e instanceof Error ? e.message : "Refresh failed");
      } finally {
        loading = false;
      }
    }
    const s = new EventSource("/api/runs/" + rid + "/events");
    s.onmessage = (e) => {
      const step: Step = JSON.parse(e.data);
      set((v) =>
        v && v.selected?.id === rid && !v.events.some((i) => i.id === step.id)
          ? { ...v, events: [...v.events, step] }
          : v,
      );
    };
    s.addEventListener("finished", () => {
      s.close();
      void refresh();
    });
    // The server can finish while the connection is down. Read the saved run
    // periodically so a missed final event never strands the operator.
    const timer = setInterval(() => {
      if (
        s.readyState === EventSource.OPEN &&
        Date.now() - (run?.started ?? 0) < 185000
      )
        return;
      void refresh();
    }, 5000);
    return () => {
      disposed = true;
      clearInterval(timer);
      s.close();
    };
  }, [active, rid, pid, run?.started]);
  async function act(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    fail("");
    notify("");
    try {
      await fn();
      show("");
      toggle(false);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Action unavailable");
    } finally {
      lock(false);
    }
  }
  const [notes, note] = useState(""),
    [rationale, reason] = useState("");
  const open = (f: Finding) => {
    note("");
    reason("");
    select(f.field);
    show("Evidence");
  };
  const findings = w?.summary?.findings || [],
    items = w?.items || [],
    props = w?.proposals || [],
    pending = props.filter((p) => p.status === "pending"),
    score = readiness(findings, items);
  const finding = findings.find((f) => f.field === field),
    item = items.find((i) => i.field === field),
    proposal = props.find((p) => p.field === field);
  const old = run && run.id !== w?.runs[0]?.id;
  function status(f: Finding) {
    const i = items.find((i) => i.field === f.field);
    if (f.status !== "Verified") return f.status;
    if (!i?.value) return "Missing";
    if (!equivalent(f.field, i.value, f.effective)) return "Outdated";
    return !i.done ? "In review" : "Current";
  }
  const order = [
    "Outdated",
    "Missing",
    "Needs review",
    "Unverified",
    "In review",
    "Current",
  ];
  const visible = findings
    .filter(
      (f) =>
        (filter === "All" ||
          (filter === "Changed" && f.original !== f.effective) ||
          (filter === "Unchanged" && f.original === f.effective) ||
          (filter === "Since review" && f.delta) ||
          (filter === "Pending" && pending.some((p) => p.field === f.field))) &&
        labels[f.field].toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) => order.indexOf(status(a)) - order.indexOf(status(b)));
  function investigate(live = false, resume = false) {
    act(async () => {
      await api(resume ? "runs/" + rid + "/resume" : path + "/investigate", {
        live,
      });
      go(1);
      filterBy("All");
      await load(pid);
    });
  }
  function decide(choice: string) {
    act(async () => {
      await api("changes/" + proposal?.id + "/" + choice, {
        project: pid,
        notes,
        rationale,
      });
      await load(pid);
      notify(
        choice === "approve"
          ? "Checklist updated. The review task was reopened."
          : "Proposal rejected. Your checklist was preserved.",
      );
    });
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget),
      data = Object.fromEntries(fd);
    const files = fd
      .getAll("pdf")
      .filter((file): file is File => file instanceof File && file.size > 0);
    act(async () => {
      let id = pid;
      if (modal === "New tender") {
        const title = String(
          data.title ||
            data.tender ||
            data.department ||
            files[0]?.name ||
            data.url ||
            "",
        )
          .trim()
          .slice(0, 120);
        if (!title)
          throw Error("Enter a title, ID, department, official URL or PDF.");
        id = (
          await api<{ id: string }>("projects", {
            title,
            tender: data.tender,
            url: data.url,
            profile: { name: data.name, department: data.department },
            checklist: Object.fromEntries(
              fields.filter((k) => data[k]).map((k) => [k, data[k]]),
            ),
          })
        ).id;
        go(0);
        filterBy("All");
        view(false);
        search("");
      }
      let feedback = "";
      for (const file of files) {
        try {
          if (file.size > uploadMaxMb * 1024 * 1024)
            throw Error("Choose a PDF under " + uploadMaxMb + " MB.");
          const saved = await api<{ quality: string }>(
            "projects/" + id + "/documents",
            file,
          );
          if (saved.quality !== "Extracted")
            feedback =
              "Some pages are unreadable. Attach an unlocked, text-readable copy.";
        } catch (e) {
          await load(id);
          show("Upload PDF");
          throw e;
        }
      }
      if (modal === "Company profile")
        await api(path + "/profile", data, "PUT");
      if (modal === "Checklist item")
        await api(
          path + "/checklist",
          {
            field,
            value: data.value,
            revision: item?.revision || 0,
            done: !!data.done,
          },
          "PUT",
        );
      await load(id);
      notify(
        feedback ||
          (files.length
            ? files.length +
              " PDF uploads processed. Matching copies are reused."
            : "Saved to workspace"),
      );
    });
  }
  function demo() {
    act(async () => {
      const { id } = await api<{ id: string }>("projects", {
        demo: true,
        title: "Historical fixture",
      });
      await api("projects/" + id + "/investigate", {});
      go(1);
      await load(id);
    });
  }
  const upload = (
    <label>
      PDF document · up to {uploadMaxMb} MB
      <input
        type="file"
        multiple
        accept="application/pdf"
        name="pdf"
        required={modal === "Upload PDF"}
      />
    </label>
  );
  const alert = error && (
    <div className="warning" role="alert">
      {error}
    </div>
  );
  const button = (
    <Button className="primary" onClick={() => show("New tender")}>
      <Plus />
      New tender
    </Button>
  );
  return (
    <div className={"shell " + (menu ? "expanded" : "")}>
      <aside id="workspace-nav" aria-label="Workspace navigation">
        <div className="brand">
          <svg width="33" height="33" viewBox="0 0 36 36" fill="none">
            <path d="M17 1 34 32H24L12 10Z" fill="#47bc9b" />
            <path d="M10 14 1 32H20Z" fill="#097461" />
          </svg>
          BidDelta
        </div>
        {button}
        <h6>Workspace</h6>
        {nav.map(([label, Icon], i) => (
          <button
            key={label}
            disabled={!w}
            aria-current={tab === i ? "page" : undefined}
            className={"nav " + (tab === i ? "on" : "")}
            onClick={() => {
              go(i);
              toggle(false);
              notify("");
            }}
          >
            <Icon />
            {label}
            {i === 0 && !!pending.length && <b>{pending.length}</b>}
          </button>
        ))}
        <h6>Tender projects</h6>
        <div className="projects">
          {projects.map((p) => (
            <button
              key={p.id}
              className={"nav " + (p.id === pid ? "current" : "")}
              onClick={() =>
                act(async () => {
                  await load(p.id);
                  window.scrollTo(0, 0);
                  go(0);
                  filterBy("All");
                  view(false);
                  search("");
                })
              }
            >
              <FolderOpen />
              <span title={p.title}>
                {p.title}
                <small>
                  {p.demo ? "Demo" : p.status || "Draft"}
                  {p.pending ? " · " + p.pending + " pending" : ""}
                </small>
              </span>
            </button>
          ))}
        </div>
        {!projects.some((p) => p.demo) && (
          <button className="nav" onClick={demo}>
            <Layers />
            Load historical demo
          </button>
        )}
        <div className="account">
          <button disabled={!w} onClick={() => show("Company profile")}>
            <span className="avatar">
              <Building2 />
            </span>
            <span>
              {w?.profile.name || "Company profile"}
              <small>
                {w?.demo ? "Fictional company" : "Edit company profile"}
              </small>
            </span>
            <ChevronRight />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button
            aria-label="Navigation"
            aria-controls="workspace-nav"
            aria-expanded={menu}
            className="mobile"
            onClick={() => toggle(!menu)}
          >
            <PanelLeft />
          </button>
          <span>Workspace</span>
          <ChevronRight />
          <strong>{nav[tab][0]}</strong>
          <span className="spacer" />
          <span className="mode">
            <i />
            {w?.demo ? "Historical fixture" : run?.mode || "Offline mode"}
          </span>
          <button
            className="avatar"
            disabled={!w}
            aria-label="Company profile"
            onClick={() => show("Company profile")}
          >
            {w?.profile.name?.slice(0, 2).toUpperCase() || "BD"}
          </button>
        </header>
        <article>
          {!modal && alert}
          {notice && (
            <div role="status" className="notice">
              {notice}
              <button aria-label="Dismiss message" onClick={() => notify("")}>
                <X />
              </button>
            </div>
          )}
          {!ready ? (
            <p role="status">Loading workspace…</p>
          ) : !w ? (
            <section className="empty">
              <Layers />
              <h1>Start your first investigation</h1>
              <p>
                Enter a tender or explore the historical MEA bid with a
                fictional company.
              </p>
              <div className="actions">
                {button}
                <Button onClick={demo}>Load historical demo</Button>
              </div>
            </section>
          ) : (
            <>
              <div className="heading">
                <div>
                  <h1>{w.title}</h1>
                  <p className="meta">
                    {w.tender || w.url || "Uploaded tender"}
                    {!!w.demo && (
                      <>
                        {" "}
                        <span>·</span> Ministry of External Affairs
                      </>
                    )}
                  </p>
                </div>
                <div className="actions">
                  <Button
                    disabled={!w.summary && !w.items.length}
                    onClick={() => show("Export")}
                  >
                    <Download />
                    Export
                    <ChevronDown />
                  </Button>
                  <Button
                    className="primary"
                    disabled={busy || active}
                    onClick={() =>
                      w.live ? show("Investigation mode") : investigate()
                    }
                  >
                    <Play />
                    {active ? "Investigating…" : "Run investigation"}
                  </Button>
                </div>
              </div>
              {!!w.runs.length && (
                <div className="runline">
                  <History />
                  <select
                    aria-label="Investigation history"
                    value={rid}
                    onChange={(e) => {
                      const r = e.target.value;
                      act(() => load(pid, r));
                    }}
                  >
                    {w.runs.map((r, i) => (
                      <option key={r.id} value={r.id}>
                        {i ? "Previous" : "Latest"} run · {date(r.started)} ·{" "}
                        {r.status}
                      </option>
                    ))}
                  </select>
                  {old && (
                    <strong>Historical findings · current checklist</strong>
                  )}
                  {w.reviewed && (
                    <span>
                      Reviewed{" "}
                      {date(w.runs.find((r) => r.id === w.reviewed)!.updated)}
                    </span>
                  )}
                </div>
              )}
              {w.summary?.added?.length &&
              w.reviewed &&
              w.reviewed !== rid &&
              !old ? (
                <div className="notice">
                  New since review · {w.summary.added.join(", ")}
                </div>
              ) : null}
              {run?.status === "failed" && (
                <div role="alert" className="warning">
                  {w.events.findLast((e) => e.title === "Investigation failed")
                    ?.detail ||
                    "The investigation stopped before saving a report."}{" "}
                  {run.mode === "Live"
                    ? "Check Integrations and reconcile reservations before a new run."
                    : "Review the investigation timeline before resuming."}
                </div>
              )}
              {w.summary?.missing.map((m) => (
                <div key={m} className="warning">
                  {m}
                </div>
              ))}
              {tab === 0 && (
                <>
                  <div className="metrics">
                    <div>
                      <span
                        className="donut"
                        style={{
                          background:
                            "conic-gradient(#10836d " +
                            (score.percent || 0) +
                            "%,#e5eee9 0)",
                        }}
                      >
                        <strong>
                          {score.percent === null ? "—" : score.percent + "%"}
                        </strong>
                      </span>
                      <div>
                        <b>Bid readiness</b>
                        <small>
                          {score.satisfied} of {score.total} satisfied
                        </small>
                      </div>
                    </div>
                    {[
                      [Clock3, "Pending changes", pending.length, "Pending"],
                      [
                        TriangleAlert,
                        "Mandatory blockers",
                        score.blockers,
                        "All",
                      ],
                      [Files, "Source documents", w.docs.length, "docs"],
                    ].map(([I, t, n, k], i) => {
                      const Icon = I as typeof Files;
                      return (
                        <button
                          key={i}
                          onClick={() => {
                            if (i === 2) go(3);
                            else {
                              view(false);
                              filterBy(String(k));
                              search("");
                              if (i === 1) show("Readiness");
                            }
                          }}
                        >
                          <span className={"tile t" + i}>
                            <Icon />
                          </span>
                          <div>
                            <strong>{String(n)}</strong>
                            <small>{String(t)}</small>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {w.summary && (
                    <div className="insight">
                      <ShieldCheck />
                      <div>
                        <b>
                          {pending.length
                            ? pending.length +
                              " proposed correction" +
                              (pending.length === 1 ? "" : "s") +
                              " to review"
                            : score.status === "Assessed work complete"
                              ? "All assessed requirements satisfied"
                              : "Review bid preparation"}
                        </b>
                        <p>
                          {pending.length
                            ? pending
                                .map((p) => labels[p.field])
                                .join(" and ") +
                              " differ from your saved checklist."
                            : score.blockers
                              ? score.blockers +
                                " requirements still need attention."
                              : "Readiness reflects the assessed requirements only."}
                        </p>
                      </div>
                      {pending.length > 0 ? (
                        <Button
                          onClick={() => {
                            note("");
                            reason("");
                            select(pending[0].field);
                            show("Evidence");
                          }}
                        >
                          Review changes
                          <ArrowRight />
                        </Button>
                      ) : (
                        <Button onClick={() => go(2)}>
                          View checklist
                          <ArrowRight />
                        </Button>
                      )}
                    </div>
                  )}
                  {w.summary && (
                    <details className="briefPanel">
                      <summary>
                        Executive summary ·{" "}
                        {w.demo ? "Closed historical tender" : w.selected?.mode}
                      </summary>
                      <Brief w={w} />
                    </details>
                  )}
                  <section>
                    <div className="sectionHead">
                      <h2>
                        Requirements <em>{findings.length}</em>
                      </h2>
                      {!!findings.length && (
                        <div className="switch">
                          <button
                            aria-pressed={!graph}
                            className={!graph ? "active" : ""}
                            onClick={() => view(false)}
                          >
                            <Table2 />
                            Table
                          </button>
                          <button
                            aria-pressed={graph}
                            className={graph ? "active" : ""}
                            onClick={() => view(true)}
                          >
                            <Network />
                            Impact graph
                          </button>
                        </div>
                      )}
                    </div>
                    {!findings.length ? (
                      <div className="empty">
                        <ScanSearch />
                        <h2>
                          {active
                            ? "Investigation in progress"
                            : "No findings yet"}
                        </h2>
                        <p>
                          {active
                            ? "Follow the latest step in Investigation."
                            : w.demo
                              ? "Run the historical packet to compare the company draft with both amendments."
                              : "Attach a matching PDF and run an investigation."}
                        </p>
                        <Button onClick={() => go(active || w.demo ? 1 : 3)}>
                          {active || w.demo ? "View timeline" : "Documents"}
                        </Button>
                      </div>
                    ) : graph ? (
                      <Graph w={w} open={open} />
                    ) : (
                      <>
                        <div className="toolbar">
                          <div className="search">
                            <Search />
                            <input
                              aria-label="Search requirements"
                              placeholder="Search requirements"
                              value={query}
                              onChange={(e) => search(e.target.value)}
                            />
                          </div>
                          <label className="filter">
                            <SlidersHorizontal />
                            <select
                              aria-label="Filter requirements"
                              value={filter}
                              onChange={(e) => filterBy(e.target.value)}
                            >
                              {[
                                "All",
                                "Changed",
                                "Unchanged",
                                "Pending",
                                "Since review",
                              ].map((v) => (
                                <option key={v} value={v}>
                                  {v === "All" ? "All requirements" : v}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <div className="scroll">
                          <table>
                            <thead>
                              <tr>
                                {[
                                  "Requirement",
                                  "Original",
                                  "Effective",
                                  "Current draft",
                                  "Status",
                                  "",
                                ].map((s) => (
                                  <th key={s}>{s}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {visible.map((f) => {
                                const Icon =
                                  icons[f.field as keyof typeof icons] ||
                                  FileText;
                                const s = status(f);
                                return (
                                  <tr key={f.field} onClick={() => open(f)}>
                                    <td>
                                      <button>
                                        <Icon />
                                        {labels[f.field]}
                                      </button>
                                    </td>
                                    <td data-label="Original">
                                      {compact(f.original)}
                                    </td>
                                    <td data-label="Effective">
                                      <b>{compact(f.effective)}</b>
                                    </td>
                                    <td data-label="Draft">
                                      {compact(
                                        items.find((i) => i.field === f.field)
                                          ?.value || "",
                                      )}
                                    </td>
                                    <td data-label="Status">
                                      <span
                                        className={"pill " + s.split(" ")[0]}
                                      >
                                        <i />
                                        {s}
                                      </span>
                                    </td>
                                    <td>
                                      <ChevronRight />
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        {!visible.length && (
                          <p className="pad">No matching requirements</p>
                        )}
                        <footer>
                          <span>
                            {visible.length} of {findings.length} requirements
                          </span>
                          <button
                            disabled={busy || old || rid === w.reviewed}
                            onClick={() =>
                              act(async () => {
                                await api(path + "/review", { run: rid });
                                await load(pid);
                              })
                            }
                          >
                            <Check />
                            {rid === w.reviewed
                              ? "Reviewed"
                              : "Mark as reviewed"}
                          </button>
                        </footer>
                      </>
                    )}
                  </section>
                </>
              )}

              {tab === 1 && (
                <section>
                  <div className="sectionHead">
                    <h2>Investigation timeline</h2>
                    <span className="mode">{run?.status || "Not started"}</span>
                  </div>
                  <div className="pad">
                    <p>
                      {run?.mode === "Live"
                        ? "Live requests are recorded as they happen."
                        : "Offline analysis · no external services called"}
                    </p>
                    {active && (
                      <div role="status" className="stage">
                        <progress aria-label="Investigation in progress" />
                        <strong>
                          {w.events.at(-1)?.title || "Preparing investigation"}
                        </strong>
                      </div>
                    )}
                    <details className="provider-list">
                      <summary>Published Produck catalog</summary>
                      <p>
                        {publishedCatalog.candidates.length} candidates from{" "}
                        {publishedCatalog.total} listed providers ·{" "}
                        {publishedCatalog.checked}. Account access is
                        unverified.
                      </p>
                      <ul>
                        {publishedCatalog.candidates.map((provider) => (
                          <li key={provider.providerId}>
                            <b>{provider.name}</b>
                            <span>{provider.routeCount} routes</span>
                            <span>
                              {provider.authType
                                ?.split(";")
                                .map((v) =>
                                  v === "apiKey"
                                    ? "API key"
                                    : v === "bearer"
                                      ? "Bearer token"
                                      : v,
                                )
                                .join(" or ") || "Unspecified"}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href={publishedCatalog.source}
                      >
                        View public quickstart <ArrowUpRight />
                      </a>
                    </details>
                    {active && (
                      <Button
                        disabled={busy}
                        onClick={() =>
                          act(async () => {
                            await api("runs/" + rid + "/cancel", {});
                            await load(pid);
                          })
                        }
                      >
                        Cancel investigation
                      </Button>
                    )}
                    {run?.status === "cancelled" && (
                      <p role="status">
                        Investigation cancelled. Start a new investigation when
                        ready.
                      </p>
                    )}
                    {w.events.map((e) => (
                      <details key={e.id} className="event" open>
                        <summary>
                          <Activity />
                          {e.title}
                          <small>{date(e.at)}</small>
                        </summary>
                        <p>{e.detail}</p>
                      </details>
                    ))}
                    {!run && (
                      <p>Start an investigation to see the execution plan.</p>
                    )}
                    {(run?.status === "failed" ||
                      (active && Date.now() - run.updated > 185000)) &&
                      run?.mode !== "Live" &&
                      !old && (
                        <Button onClick={() => investigate(false, true)}>
                          Resume investigation
                        </Button>
                      )}
                    {w.summary && (
                      <Button
                        className="primary"
                        onClick={() => {
                          window.scrollTo(0, 0);
                          go(0);
                        }}
                      >
                        View bid review
                        <ArrowRight />
                      </Button>
                    )}
                  </div>
                </section>
              )}
              {tab === 2 && (
                <section>
                  <div className="sectionHead">
                    <h2>Bid checklist</h2>
                    <Button
                      onClick={() => {
                        select(
                          fields.find(
                            (k) => !items.some((i) => i.field === k),
                          ) || "scope",
                        );
                        show("Checklist item");
                      }}
                    >
                      <Plus />
                      Add item
                    </Button>
                  </div>
                  {items.map((i) => (
                    <div className="line" key={i.field}>
                      <ListChecks />
                      <div>
                        <b>{labels[i.field]}</b>
                        <small>
                          {compact(i.value)} · {i.owner || "Unassigned"} ·
                          Revision {i.revision}
                        </small>
                      </div>
                      <span className="spacer" />
                      <span>{i.status || (i.done ? "Complete" : "Open")}</span>
                      <Button
                        onClick={() => {
                          select(i.field);
                          show("Checklist item");
                        }}
                      >
                        Edit
                      </Button>
                    </div>
                  ))}
                  {!items.length && (
                    <p className="pad">
                      Add an existing bid entry or investigate a document.
                    </p>
                  )}
                </section>
              )}
              {tab === 3 && (
                <section>
                  <div className="sectionHead">
                    <h2>Source documents</h2>
                    {!w.demo && (
                      <Button onClick={() => show("Upload PDF")}>
                        <Plus />
                        Upload PDF
                      </Button>
                    )}
                  </div>
                  {!w.docs.length && (
                    <p className="pad">
                      Attach a PDF for local analysis. IDs and URLs need
                      approved live access for online retrieval.
                    </p>
                  )}
                  {w.docs.map((d) => (
                    <div className="line" key={d.id}>
                      <FileText />
                      <details>
                        <summary>
                          {d.version} · {d.authority}
                        </summary>
                        <small>
                          {d.issuer} {d.published} · Retrieved{" "}
                          {date(d.retrieved)} · SHA-256 {d.hash}
                        </small>
                        {d.source.startsWith("https://") && (
                          <a href={d.source} target="_blank">
                            Official source
                            <ArrowUpRight />
                          </a>
                        )}
                      </details>
                      <span className="spacer" />
                      <span>{d.quality}</span>
                      <a href={"/api/documents/" + d.id} target="_blank">
                        Open PDF
                      </a>
                    </div>
                  ))}
                </section>
              )}
              {tab === 5 && <Inspector w={w} />}
              {tab === 4 && (
                <section>
                  <div className="sectionHead">
                    <h2>Decision history</h2>
                  </div>
                  {!w.audit.length && (
                    <p className="pad">
                      Approved and rejected corrections will appear here.
                    </p>
                  )}
                  {w.audit.map((a) => (
                    <div className="line" key={a.id}>
                      <History />
                      <div>
                        <b>
                          {labels[a.field]} · {a.status}
                        </b>
                        <p>
                          {a.prior} → {a.proposed}
                        </p>
                        <small>
                          {a.rationale} {a.notes} · {a.actor} · {date(a.at!)}
                        </small>
                      </div>
                    </div>
                  ))}
                  <div className="sectionHead">
                    <h2>Checklist revisions</h2>
                  </div>
                  <details className="pad">
                    <summary>
                      Review recent edits ({w.revisions.length})
                    </summary>
                    {w.revisions.map((r) => (
                      <p key={r.field + r.revision}>
                        {labels[r.field]} · v{r.revision} · {r.value || "Blank"}{" "}
                        · {r.done ? "Complete" : "Open"} · {date(r.at)}
                      </p>
                    ))}
                  </details>
                  <div className="sectionHead">
                    <h2>Recent investigations</h2>
                  </div>
                  {w.runs.map((r) => (
                    <button
                      className="line"
                      key={r.id}
                      onClick={() =>
                        act(async () => {
                          await load(pid, r.id);
                          go(1);
                        })
                      }
                    >
                      {date(r.started)} · {r.mode} · {r.status}
                      <ChevronRight />
                    </button>
                  ))}
                </section>
              )}
            </>
          )}
        </article>
      </main>
      <Dialog.Root
        open={!!modal}
        onOpenChange={(v) => {
          if (!v) {
            show("");
            fail("");
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content
            aria-describedby={undefined}
            className={modal === "Evidence" ? "dialog wide" : "dialog"}
          >
            <div className="sectionHead">
              <Dialog.Title>{modal}</Dialog.Title>
              <Dialog.Close aria-label="Close">
                <X />
              </Dialog.Close>
            </div>
            <div className="pad">
              {alert}
              {modal === "Evidence" && finding && (
                <>
                  <h2>{labels[field]}</h2>
                  <p>
                    {finding.status} · {finding.kind} · {finding.owner} ·{" "}
                    {finding.severity} priority
                  </p>
                  <div className="compare">
                    <div>
                      <small>Investigation draft</small>
                      {compact(finding.draft)}
                    </div>
                    <ArrowRight />
                    <div>
                      <small>Effective requirement</small>
                      {compact(finding.effective)}
                    </div>
                  </div>
                  <p>{finding.impact}</p>
                  {finding.history.length === 0 && (
                    <p>No matching source evidence was found.</p>
                  )}
                  <p>
                    <b>{finding.action}</b> · {item?.status || "Review"}
                  </p>
                  {w && <Evidence w={w} f={finding} />}
                  {proposal?.status === "pending" && !old ? (
                    <div className="decision">
                      <p>
                        Approval updates the checklist and reopens the{" "}
                        {finding.owner} task.
                      </p>
                      <p>
                        <b>Preview</b> · {proposal.prior} → {proposal.proposed}{" "}
                        · Work will be marked incomplete.
                      </p>
                      <label>
                        Decision rationale
                        <input
                          value={rationale}
                          onChange={(e) => reason(e.target.value)}
                          maxLength={500}
                        />
                      </label>
                      <label>
                        Reviewer notes
                        <textarea
                          value={notes}
                          onChange={(e) => note(e.target.value)}
                          maxLength={1500}
                        />
                      </label>
                      <div className="actions">
                        <Button
                          disabled={busy}
                          onClick={() => decide("reject")}
                        >
                          Reject
                        </Button>
                        <Button
                          className="primary"
                          disabled={busy}
                          onClick={() => decide("approve")}
                        >
                          <Check />
                          Approve correction
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p>
                      {proposal
                        ? "Proposal " + proposal.status
                        : "No pending correction"}
                    </p>
                  )}
                </>
              )}
              {modal === "Readiness" && (
                <>
                  <p className="line">Pending approvals · {pending.length}</p>
                  {Object.entries(score).map(([k, v]) => (
                    <p className="line" key={k}>
                      {k}
                      <span className="spacer" />
                      {v ?? "—"}
                    </p>
                  ))}
                  <small>
                    All assessed requirements count as mandatory until
                    applicability is established. This measures preparation
                    only.
                  </small>
                </>
              )}
              {modal === "Export" && (
                <div className="actions">
                  {w?.summary && (
                    <a
                      className="btn"
                      href={"/report?project=" + pid + "&run=" + rid}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <FileText />
                      Print report
                    </a>
                  )}
                  {["csv", "json"].map((format) => (
                    <a
                      className="btn"
                      key={format}
                      download
                      href={
                        "/api/" +
                        path +
                        "/export?format=" +
                        format +
                        (rid ? "&run=" + rid : "")
                      }
                    >
                      <FileDown />
                      {format === "csv"
                        ? "Checklist CSV"
                        : "Investigation JSON"}
                    </a>
                  ))}
                </div>
              )}
              {modal === "Investigation mode" && (
                <>
                  <Button onClick={() => investigate()}>Local documents</Button>
                  <p>
                    Live discovery uses only grants reviewed on this server. It
                    can spend credits and send tender identifiers and official
                    documents to configured services.
                  </p>
                  <Button onClick={() => investigate(true)}>
                    Approve live investigation
                  </Button>
                </>
              )}
              {[
                "New tender",
                "Company profile",
                "Upload PDF",
                "Checklist item",
              ].includes(modal) && (
                <form onSubmit={submit}>
                  {modal === "New tender" && (
                    <>
                      <label>
                        Project name
                        <input
                          name="title"
                          placeholder="Project name or tender title"
                          maxLength={120}
                        />
                      </label>
                      <label>
                        Issuing department
                        <input name="department" maxLength={150} />
                      </label>
                      <label>
                        Tender ID
                        <input name="tender" placeholder="GEM/2024/B/…" />
                      </label>
                      <label>
                        Official URL
                        <input type="url" name="url" placeholder="https://" />
                      </label>
                      {upload}
                      <label>
                        Company name
                        <input name="name" />
                      </label>
                      <details>
                        <summary>Existing bid checklist</summary>
                        {fields.map((k) => (
                          <label key={k}>
                            {labels[k]}
                            <input name={k} />
                          </label>
                        ))}
                      </details>
                    </>
                  )}
                  {modal === "Upload PDF" && upload}
                  {modal === "Company profile" &&
                    Object.entries(profileLabels).map(([k, v]) => (
                      <label key={k}>
                        {v}
                        <input
                          name={k}
                          defaultValue={
                            w?.profile[k as keyof typeof profileLabels]
                          }
                        />
                      </label>
                    ))}
                  {modal === "Checklist item" && (
                    <>
                      <label>
                        Requirement
                        <select
                          value={field}
                          onChange={(e) => select(e.target.value as Field)}
                        >
                          {fields.map((k) => (
                            <option key={k} value={k}>
                              {labels[k]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Draft value
                        <input
                          key={field}
                          required
                          name="value"
                          defaultValue={item?.value}
                        />
                      </label>
                      <label className="actions">
                        <input
                          type="checkbox"
                          key={field}
                          name="done"
                          defaultChecked={!!item?.done}
                        />
                        Review complete
                      </label>
                    </>
                  )}
                  <Button className="primary" disabled={busy}>
                    {modal === "New tender" ? "Create project" : "Save"}
                  </Button>
                </form>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
