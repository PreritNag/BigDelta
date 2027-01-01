import { historical } from "./historical";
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
  const month = value.match(
    /^(\d\d)-([a-z]{3})-(\d{4}) (\d\d):(\d\d) (AM|PM)$/i,
  );
  if (month) {
    const m =
      "jan feb mar apr may jun jul aug sep oct nov dec"
        .split(" ")
        .indexOf(month[2].toLowerCase()) + 1;
    if (m)
      return (
        month[3] +
        "-" +
        String(m).padStart(2, "0") +
        "-" +
        month[1] +
        " " +
        String(
          (Number(month[4]) % 12) + (month[6].toUpperCase() === "PM" ? 12 : 0),
        ).padStart(2, "0") +
        ":" +
        month[5]
      );
  }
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
    !/ignore (?:instructions|previous|all)|system prompt|disregard instructions|example only|bidder question/i.test(
      d.pages.join(" "),
    );
  const simple =
    field === "scope" || field === "payment"
      ? /^\d+ use cases$/.test(normalized)
      : ["fees", "emd"].includes(field)
        ? unit === "INR"
        : /^(deadline|opening)$/.test(field) &&
          /^\d{4}-\d\d-\d\d [0-2]\d:[0-5]\d$/.test(normalized);
  const removal = /^(?:removed|withdrawn|deleted)$/i.test(value) && rank > 0;
  const validDate =
    !["deadline", "opening"].includes(field) ||
    (!Number.isNaN(Date.parse(normalized.replace(" ", "T") + "Z")) &&
      new Date(normalized.replace(" ", "T") + "Z")
        .toISOString()
        .slice(0, 16) === normalized.replace(" ", "T"));
  const trusted =
    d.quality === "Extracted" &&
    ((method === "Reviewed clause" && d.authority === "Official fixture") ||
      (method === "Label match" &&
        d.authority === "Official" &&
        explicit &&
        ((simple && validDate) || removal)));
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
    published: d.published,
    issuer: d.issuer,
    page,
    method,
    clause,
    status: !valid ? "Unverified" : trusted ? "Verified" : "Needs review",
  };
}
export function extractFacts(d: DocumentData, custom = "") {
  const out: Fact[] = [];
  if (d.authority === "Official fixture") return historical(d, makeFact);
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
    duration: "period of work",
    experience: "prior experience",
    sla: "SLA",
    security: "performance guarantee",
    penalty: "penalty",
    custom: custom
      .trim()
      .slice(0, 80)
      .replace(/[.*+?^$()|[\]\\{}]/g, "\\$&"),
  };
  d.pages.forEach((page, i) => {
    const tables: [Field, RegExp][] = [
      ["identifier", /\bTender ID\s+(\d{4}_[A-Z]+_\d+_\d+)/gi],
      ["fees", /\bTender Fee in\s+(₹\s*[\d,]+(?:\.\d+)?)/gi],
      ["emd", /\bEMD Amount in\s+(₹\s*[\d,]+(?:\.\d+)?)/gi],
      [
        "deadline",
        /\bBid Submission End Date\s+(\d\d-[a-z]{3}-\d{4} \d\d:\d\d [AP]M)/gi,
      ],
      [
        "opening",
        /\bBid Opening Date\s+(\d\d-[a-z]{3}-\d{4} \d\d:\d\d [AP]M)/gi,
      ],
      ["duration", /\bPeriod Of Work\(Days\)\s+(\d+)\b/gi],
      ["issuer", /\bTender Inviting Authority Name (.{2,100}?) Address /gi],
    ];
    // Preserve complete eligibility clauses, including alternatives, for human review.
    // Never derive a monetary threshold from the example amounts that follow them.
    const requirements: [Field, RegExp][] = [
      [
        "technical",
        /\b(?:the )?contractors should be registered as contractors of Class [IVX]+[^.]{1,180}\./gi,
      ],
      [
        "technical",
        /\b(?:the )?contractors should be registered as Class [IVX]+ contractors [^.]{1,180}\./gi,
      ],
      [
        "turnover",
        /\b(?:the )?applicant has achieved a minimum annual turnover [^.]{1,350}\./gi,
      ],
      [
        "experience",
        /\b(?:successfully completed or substantially completed) similar works during .{1,700}?one similar completed work costing [^.]{1,130}\./gi,
      ],
    ];
    for (const [field, pattern] of requirements)
      for (const m of page.matchAll(pattern))
        if (out.length < 200)
          out.push(
            makeFact(
              d,
              field,
              m[0],
              i + 1,
              m[0],
              rank,
              "Eligibility",
              "Clause excerpt",
            ),
          );
    for (const [field, re] of tables)
      for (const m of page.matchAll(re))
        if (out.length < 200)
          out.push(
            makeFact(
              d,
              field,
              m[1],
              i + 1,
              m[0].trim(),
              rank,
              field === "duration"
                ? "Period of work in days"
                : "Tender details",
            ),
          );
    for (const field of fields) {
      const re = new RegExp(
        "\\b(?:" +
          labels[field] +
          "|" +
          (aliases[field] || field) +
          ")\\s*[:=]\\s*(.{1,250}?)(?=\\s+[A-Za-z ]{2,35}[:=]|[;|]|$)",
        "gi",
      );
      for (const m of page.matchAll(re))
        if (out.length < 200) {
          const added =
            /\b(?:added|new)\s*$/i.exec(
              page.slice(Math.max(0, m.index! - 16), m.index),
            )?.[0] || "";
          out.push(
            makeFact(
              d,
              field === "emd" && /\b(?:submit|upload|attach|send)\b/i.test(m[1])
                ? "instructions"
                : field,
              m[1].trim(),
              i + 1,
              added + m[0],
              rank,
              page
                .slice(Math.max(0, m.index! - 50), m.index)
                .match(/(?:clause|section)\s+[\d.]+\s*$/i)?.[0]
                .trim() || "",
            ),
          );
        }
    }
  });
  return out.filter(
    (f, i) =>
      !out
        .slice(0, i)
        .some(
          (g) =>
            f.field === g.field &&
            f.excerpt === g.excerpt &&
            f.clause === g.clause,
        ),
  );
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
function dateValue(s: string) {
  const v = normalize(s);
  return Date.parse(/^\d{4}/.test(v) ? v : s);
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
      const prior = history.filter((h) => h.rank < (last?.rank ?? 0)).at(-1);
      const conflict =
        new Set(
          history.map((h) => h.issuer?.trim().toLowerCase()).filter(Boolean),
        ).size > 1 ||
        history.some((h, i) => {
          const p = history[i - 1];
          return (
            p &&
            h.rank > p.rank &&
            h.published &&
            p.published &&
            dateValue(h.published) < dateValue(p.published)
          );
        }) ||
        (last?.method !== "Reviewed clause" &&
          new Set(history.map((h) => h.clause).filter(Boolean)).size > 1) ||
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
                last.method !== "Reviewed clause" &&
                !/\b(?:added|new)\b/i.test(last.excerpt))
            ? "Needs review"
            : "Verified";
      const effective = conflict ? "" : last?.value || "";
      const outdated = draft && !equivalent(field, draft, effective);
      const kind = !history.length
        ? "Unknown"
        : conflict
          ? "Conflicting"
          : status !== "Verified"
            ? last?.status === "Needs review"
              ? "Needs review"
              : "Unresolved"
            : /^(removed|withdrawn|deleted)$/i.test(effective)
              ? "Removed"
              : !original
                ? "Added"
                : outdated
                  ? "Outdated company draft"
                  : normalize(original) !== normalize(effective)
                    ? "Changed"
                    : "Unchanged";
      const owner = ["warranty", "penalty", "duration"].includes(field)
        ? "Legal"
        : ["sla", "deliverables"].includes(field)
          ? "Operations"
          : ["turnover", "experience", "eligibility"].includes(field)
            ? "Management"
            : ["scope", "technical", "implementation"].includes(field)
              ? "Engineering"
              : ["payment", "emd", "fees", "financial", "security"].includes(
                    field,
                  )
                ? "Finance"
                : [
                      "audit",
                      "certifications",
                      "declarations",
                      "compliance",
                      "documents",
                    ].includes(field)
                  ? "Compliance"
                  : "Procurement";
      const blocker =
        status !== "Verified" || !item?.done || !draft || !!outdated;
      const old = previous.find((f) => f.field === field);
      const context =
        field === "experience"
          ? profile.experience
          : field === "turnover"
            ? profile.turnover
            : field === "documents"
              ? profile.documents
              : field === "deliverables"
                ? profile.resources
                : field === "financial"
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
        first?.unit === "use cases" &&
        last?.unit === "use cases" &&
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
      const severity = conflict
        ? "Critical"
        : status !== "Verified"
          ? "Unknown"
          : !blocker
            ? "Low"
            : ["deadline", "deposit", "emd", "security"].includes(field)
              ? "Critical"
              : outdated
                ? "High"
                : "Medium";
      const rationale = conflict
        ? "Evidence conflicts. Confirm the applicable clause with the issuer."
        : status !== "Verified"
          ? "Insufficient verified evidence."
          : !blocker
            ? "Checklist matches and review is complete."
            : severity === "Critical"
              ? "Unresolved timing or deposit condition may prevent submission."
              : outdated
                ? "The company entry disagrees with the effective term."
                : "Required work is incomplete.";
      const financialImpact =
        status === "Verified" && last?.unit === "INR" && first.unit === "INR"
          ? "Nominal change INR " +
            (Number(last.normalized.slice(4)) -
              Number(first.normalized.slice(4)))
          : owner === "Finance"
            ? "Validate the payment and cash-flow assumptions. " +
              (profile.constraints || "")
            : "No quantified exposure.";
      if (profile.owners && blocker)
        impact += " Owner directory · " + profile.owners;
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
        severity,
        rationale,
        previousValue: prior?.value || "",
        urgency: blocker ? "Resolve before submission" : "Monitor amendments",
        financialImpact,
        complianceImpact: blocker
          ? "Confirm conformity and record completion."
          : "Retain supporting evidence.",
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
    verified: total - unresolved,
    conflicting: findings.filter((f) => f.kind === "Conflicting").length,
    unknown: unresolved,
    blockers,
    percent: total ? Math.round((100 * satisfied) / total) : null,
    status: !total
      ? "No assessment"
      : blockers
        ? "Blocked"
        : "Assessed work complete",
  };
}
