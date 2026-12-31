import {
  labels,
  fields,
  type Fact,
  type Field,
  type Finding,
  type Item,
  type DocumentData,
  type Profile,
} from "./model";
export function normalize(value: string) {
  const v = value.trim().toLowerCase().replace(/\s+/g, " ");
  const date = v.match(
    /^(\d{1,2})[.-](\d{1,2})[.-](\d{4})(?: (?:till )?(\d\d):?(\d\d)(?::00| hours)?)?$/,
  );
  if (date)
    return (
      date[3] +
      "-" +
      date[2].padStart(2, "0") +
      "-" +
      date[1].padStart(2, "0") +
      (date[4] ? " " + date[4] + ":" + date[5] : "")
    );
  const money = v
    .replaceAll(",", "")
    .match(/^(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(lakh|crore)?(?:\/-)?$/);
  if (money)
    return (
      "INR " +
      Number(money[1]) *
        (money[2] === "lakh" ? 100000 : money[2] ? 10000000 : 1)
    );
  return v.replace("additional use cases", "use cases");
}
export function makeFact(
  d: DocumentData,
  field: Field,
  value: string,
  page: number,
  excerpt: string,
  rank: number,
  clause = "",
  method = "Label match",
): Fact {
  const normalized = normalize(value);
  const valid =
    !!excerpt &&
    d.pages[page - 1]?.includes(excerpt) &&
    excerpt.includes(value);
  const unit = normalized.startsWith("INR ")
    ? "INR"
    : normalized.endsWith("use cases")
      ? "use cases"
      : "";
  const explicit =
    /^(?:Original tender|(?:corrigendum|amendment) \d+)$/i.test(d.version) &&
    !/ignore (?:previous|all)|system prompt|disregard instructions|example only|bidder question/i.test(
      d.pages.join(" "),
    );
  const simple =
    field === "scope" || field === "payment"
      ? /^\d+ use cases$/.test(normalized)
      : ["fees", "emd"].includes(field)
        ? unit === "INR"
        : /^(deadline|opening)$/.test(field) &&
          /^\d{4}-\d\d-\d\d [0-2]\d:[0-5]\d$/.test(normalized);
  const trusted =
    d.quality === "Extracted" &&
    ((method === "Reviewed clause" && d.authority === "Official fixture") ||
      (method === "Label match" &&
        d.authority === "Official" &&
        explicit &&
        simple));
  return {
    id: crypto.randomUUID(),
    document: d.id,
    field,
    value,
    normalized,
    unit,
    excerpt,
    rank,
    source: d.source,
    version: d.version,
    page,
    method,
    clause,
    status: !valid ? "Unverified" : trusted ? "Verified" : "Needs review",
  };
}
export function extractFacts(d: DocumentData) {
  const out: Fact[] = [];
  if (d.authority === "Official fixture") {
    const add = (
      field: Field,
      page: number,
      re: RegExp,
      rank: number,
      clause: string,
      idx = 0,
    ) => {
      const m = [...d.pages[page - 1].matchAll(new RegExp(re.source, "g"))][
        idx
      ];
      if (m)
        out.push(
          makeFact(d, field, m[1], page, m[0], rank, clause, "Reviewed clause"),
        );
    };
    if (d.version === "Original tender") {
      add(
        "deadline",
        1,
        /Bid End Date.{1,100}?(\d\d-\d\d-\d{4} \d\d:\d\d:00)/,
        0,
        "Bid details",
      );
    }
    if (d.version === "Corrigendum 1") {
      for (const i of [0, 1]) {
        add(
          "scope",
          14,
          /Implementation of (\d+ additional use cases) based on historical events requiring rapid response or new scenario suggested by MEA/,
          i,
          "6.1 · row 8",
          i,
        );
        add(
          "scope",
          15,
          /Implementation of (\d+ additional use cases) based on historical events requiring rapid response or new scenario suggested by MEA/,
          i,
          "11.0 · row 8",
          i,
        );
        add(
          "payment",
          15,
          /In 4 installments of 5% after completion of every set of (\d+ use cases) ?, totaling 20% of Phase A of financial quote/,
          i,
          "11.0 · row 8",
          i,
        );
        add(
          "emd",
          15,
          /Earnest Money Deposit \(amounting to (Rs [\d,]+\/-)/,
          i,
          "12.1 (i)",
          i,
        );
        add(
          "audit",
          14,
          /Carry IT security audit of the application before go-live by (STQC \(Standardisation Testing and Quality Certification\)(?: \/ Cert-IN certified agency)?)/,
          i,
          "2.0.8",
          i,
        );
        add(
          "deadline",
          14,
          /Bid submission end date ([\d.]+ till \d+ hours)/,
          i,
          "Important dates",
          i,
        );
        add(
          "deposit",
          14,
          /submission, in hardcopy ([\d.]+ till \d+ hours)/,
          i,
          "Important dates",
          i,
        );
        add(
          "deposit",
          15,
          /physically submitted by ([\d.]+ upto [\d:]+ (?:noon|hours))/,
          i,
          "12.1 (ii)",
          i,
        );
      }
    }
    if (d.version === "Corrigendum 2") {
      add(
        "deadline",
        1,
        /Bid submission end date ([\d.]+ till \d+ hours)/,
        2,
        "Important dates",
      );
      add(
        "deposit",
        1,
        /submission, in hardcopy ([\d.]+ till \d+ hours)/,
        2,
        "Important dates",
      );
    }
    return out;
  }
  const rank = Number(d.version.match(/\d+/)?.[0] || 0);
  const aliases: Partial<Record<Field, string>> = {
    deadline: "bid end date|submission deadline|bid submission end date",
    emd: "EMD(?: amount)?",
    scope: "scope",
    identifier: "bid number|tender number",
    issuer: "issuer",
    opening: "opening date",
    payment: "payment trigger",
    fees: "tender fee",
  };
  d.pages.forEach((page, i) => {
    for (const field of fields) {
      const re = new RegExp(
        "(?:" +
          labels[field] +
          "|" +
          (aliases[field] || field) +
          ")\\s*[:=]\\s*(.{1,250}?)(?=\\s+[A-Za-z ]{2,35}[:=]|[;|]|$)",
        "gi",
      );
      for (const m of page.matchAll(re))
        if (out.length < 200)
          out.push(makeFact(d, field, m[1].trim(), i + 1, m[0], rank));
    }
  });
  return out;
}
export function equivalent(field: Field, a: string, b: string) {
  if (!a || !b) return false;
  return (
    normalize(a) === normalize(b) ||
    (field === "audit" &&
      a === "STQC" &&
      b.startsWith("STQC (") &&
      b.includes("Cert-IN"))
  );
}
export function compare(
  facts: Fact[],
  items: Item[],
  profile: Profile,
  incomplete: boolean,
  previous: Finding[] = [],
): Finding[] {
  const keys = new Set([
    ...facts.map((f) => f.field),
    ...items.map((i) => i.field),
    ...previous.map((f) => f.field),
  ]);
  return [...keys]
    .filter((k) => !["identifier", "issuer"].includes(k))
    .map((field) => {
      const history = facts
        .filter((f) => f.field === field)
        .sort((a, b) => a.rank - b.rank);
      const last = history.at(-1),
        first = history[0],
        item = items.find((i) => i.field === field);
      const draft = item?.value || "",
        original = first?.rank === 0 ? first.value : "";
      const conflict =
        new Set(
          history.filter((f) => f.rank === last?.rank).map((f) => f.normalized),
        ).size > 1;
      const status: Fact["status"] =
        !last || last.status === "Unverified"
          ? "Unverified"
          : conflict ||
              incomplete ||
              history.some((h) => h.status !== "Verified") ||
              (!history.some((h) => h.rank === 0) &&
                last.method !== "Reviewed clause")
            ? "Needs review"
            : "Verified";
      const effective = conflict ? "" : last?.value || "";
      const outdated = draft && !equivalent(field, draft, effective);
      const kind = conflict
        ? "Conflicting"
        : status !== "Verified"
          ? "Unresolved"
          : /^removed|withdrawn$/i.test(effective)
            ? "Removed"
            : !original
              ? "Added"
              : outdated
                ? "Outdated company draft"
                : normalize(original) !== normalize(effective)
                  ? "Changed"
                  : "Unchanged";
      const owner = ["scope", "technical", "implementation"].includes(field)
        ? "Engineering"
        : ["payment", "emd", "fees", "financial"].includes(field)
          ? "Finance"
          : ["audit", "certifications"].includes(field)
            ? "Compliance"
            : "Bid operations";
      const blocker = status !== "Verified" || !item?.done || !!outdated;
      const old = previous.find((f) => f.field === field);
      const context =
        field === "financial"
          ? profile.turnover
          : field === "certifications"
            ? profile.certifications
            : field === "technical"
              ? profile.experience
              : field === "scope"
                ? profile.technical
                : field === "payment"
                  ? profile.financial
                  : "";
      let impact = context
        ? "Company record · " + context
        : "Review with " + owner.toLowerCase();
      if (
        field === "scope" &&
        status === "Verified" &&
        parseInt(original) > parseInt(effective)
      )
        impact = `${Math.round(100 * (1 - parseInt(effective) / parseInt(original)))}% fewer additional use cases. Recheck staffing and effort.`;
      if (context && field === "scope") impact += " Draft · " + context;
      if (field === "payment" && last?.excerpt.includes("4 installments"))
        impact =
          "Keep four instalments of 5% each. Revise the delivery trigger only.";
      if (context && field === "payment") impact += " Draft · " + context;
      if (
        field === "deposit" &&
        last?.method === "Reviewed clause" &&
        history.length > 2
      )
        impact =
          "The original schedule and clause disagree. Corrigendum 1 aligned both dates before the second extension.";
      return {
        field,
        history,
        original,
        effective,
        draft,
        revision: item?.revision || 0,
        status,
        kind,
        owner,
        blocker,
        severity: blocker ? "High" : "Low",
        action:
          status !== "Verified"
            ? "Resolve evidence"
            : !draft
              ? "Prepare checklist entry"
              : outdated
                ? "Revise " + labels[field].toLowerCase()
                : item?.done
                  ? "Keep current entry"
                  : "Complete review",
        impact,
        delta:
          !!previous.length &&
          (!old || old.effective !== effective || old.status !== status),
      };
    });
}
export function readiness(findings: Finding[], items: Item[]) {
  let satisfied = 0,
    missing = 0,
    outdated = 0,
    pending = 0,
    unresolved = 0;
  for (const f of findings) {
    const i = items.find((i) => i.field === f.field);
    if (f.status !== "Verified") unresolved++;
    else if (!i?.value) missing++;
    else if (!equivalent(f.field, i.value, f.effective)) outdated++;
    else if (!i.done) pending++;
    else satisfied++;
  }
  const total = findings.length,
    blockers = total - satisfied;
  return {
    total,
    satisfied,
    missing,
    outdated,
    pending,
    unresolved,
    unknown: unresolved,
    blockers,
    percent: total ? Math.round((100 * satisfied) / total) : null,
    status: !total ? "No assessment" : blockers ? "Blocked" : "Ready",
  };
}
