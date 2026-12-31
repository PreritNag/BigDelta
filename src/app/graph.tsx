import {
  ReactFlow,
  Background,
  Controls,
  type Edge,
  type Node,
} from "@xyflow/react";
import { useState } from "react";
import { labels, type Finding, type Workspace } from "../model";
export default function Graph({
  w,
  open,
}: {
  w: Workspace;
  open: (f: Finding) => void;
}) {
  const [filter, set] = useState("");
  const [team, setTeam] = useState(""),
    [risk, setRisk] = useState(""),
    [changed, setChanged] = useState(false),
    [selected, pick] = useState("");
  const nodes: Node[] = [],
    edges: Edge[] = [];
  const findings = w.summary?.findings || [];
  const add = (
    id: string,
    x: number,
    y: number,
    title: string,
    label: string,
    f: Finding,
  ) => {
    if (!nodes.some((n) => n.id === id))
      nodes.push({
        id,
        position: { x: x * 230, y: y * 115 },
        data: {
          f,
          label: (
            <>
              <small>{title}</small>
              <strong>{label}</strong>
            </>
          ),
        },
        className:
          "graphNode layer" + x + (selected === f.field ? " emphasis" : ""),
      });
  };
  const link = (source: string, target: string, label: string) => {
    const id = source + target + label;
    if (!edges.some((e) => e.id === id))
      edges.push({
        id,
        source,
        target,
        label,
        type: "smoothstep",
        style: { stroke: "#669c96" },
        labelStyle: { fontSize: 10 },
      });
  };
  findings
    .filter(
      (f) =>
        (!filter || f.field === filter) &&
        (!team || f.owner === team) &&
        (!risk || f.severity === risk) &&
        (!changed ||
          ["Changed", "Removed", "Added", "Outdated company draft"].includes(
            f.kind,
          )),
    )
    .forEach((f, y) => {
      const k = f.field;
      add("project", -1, 0, "Tender", w.tender || w.title, f);
      add(k, 2, y, "Requirement", labels[k], f);
      add(k + "i", 3, y, f.severity + " risk", f.action, f);
      add(
        k + "c",
        4,
        y,
        "Checklist",
        w.items.find((i) => i.field === k)?.value || "Missing",
        f,
      );
      add(
        k + "t",
        5,
        y,
        "Task · " + f.owner,
        w.items.find((i) => i.field === k)?.status || "Review",
        f,
      );
      add(k + "a", 6, y, "Next action", f.action, f);
      link(k + "t", k + "a", "requires");
      link(k, k + "i", "affects");
      link(k + "i", k + "c", "affects");
      link(k + "c", k + "t", "review");
      const h = f.history.at(-1);
      if (!h) return;
      add(k + "e", 1, y, "Evidence · p. " + h.page, h.clause || h.version, f);
      link(k + "e", k, "supports");
      for (const e of f.history) {
        add(
          e.document,
          0,
          w.docs.findIndex((d) => d.id === e.document),
          "Source",
          e.version,
          f,
        );
        link("project", e.document, "source");
        if (e.document === h.document) link(e.document, k + "e", "modifies");
        else link(e.document, k, "original");
      }
      const prior = f.history.find((e) => e.document !== h.document);
      if (prior) link(h.document, prior.document, "revises");
    });
  for (const ref of w.summary?.references || []) {
    const a = w.docs.find((d) => d.id === ref.document),
      b = w.docs.find(
        (d) =>
          /^(corrigendum|amendment) /i.test(d.version) &&
          d.version.split(" ").at(-1) === ref.target,
      );
    if (
      a &&
      b &&
      nodes.some((n) => n.id === a.id) &&
      nodes.some((n) => n.id === b.id)
    )
      link(a.id, b.id, "references");
  }
  return (
    <>
      <div className="graphFilters">
        <select
          aria-label="Filter graph"
          value={filter}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">All requirements</option>
          {findings.map((f) => (
            <option key={f.field} value={f.field}>
              {labels[f.field]}
            </option>
          ))}
        </select>
        <select
          aria-label="Department"
          value={team}
          onChange={(e) => setTeam(e.target.value)}
        >
          <option value="">All departments</option>
          {[...new Set(findings.map((f) => f.owner))].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Severity"
          value={risk}
          onChange={(e) => setRisk(e.target.value)}
        >
          <option value="">All risks</option>
          {[...new Set(findings.map((f) => f.severity))].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={changed}
            onChange={(e) => setChanged(e.target.checked)}
          />{" "}
          Changed only
        </label>
      </div>
      {!nodes.length && <p className="pad">No paths match these filters.</p>}
      <div className="graph">
        <ReactFlow
          key={[filter, team, risk, changed].join("-")}
          nodes={nodes}
          edges={edges.map((e) =>
            selected &&
            [e.source, e.target].some((id) =>
              nodes.find(
                (n) => n.id === id && (n.data.f as Finding).field === selected,
              ),
            )
              ? { ...e, style: { stroke: "#097461", strokeWidth: 3 } }
              : e,
          )}
          fitView
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, n) => {
            const f = n.data.f as Finding;
            pick(f.field);
            open(f);
          }}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </>
  );
}
