import { z } from "zod";
export const labels = {
  identifier: "Tender ID",
  issuer: "Issuing authority",
  deadline: "Submission deadline",
  deposit: "Hardcopy EMD deadline",
  opening: "Bid opening date",
  emd: "Earnest money deposit",
  fees: "Tender fees",
  financial: "Financial eligibility",
  technical: "Technical eligibility",
  scope: "Technical scope",
  implementation: "Implementation requirements",
  payment: "Payment milestones",
  certifications: "Certifications",
  documents: "Mandatory documents",
  instructions: "Submission instructions",
  audit: "Security audit",
};
export type Field = keyof typeof labels;
export const fields = Object.keys(labels) as Field[];
export const profileLabels = {
  name: "Company name",
  turnover: "Annual turnover",
  experience: "Relevant experience",
  values: "Previous project values",
  employees: "Employee count",
  certifications: "Certifications",
  resources: "Technical resources",
  technical: "Technical proposal",
  financial: "Financial proposal",
};
export const profileSchema = z.partialRecord(
  z.enum(
    Object.keys(profileLabels) as [
      keyof typeof profileLabels,
      ...(keyof typeof profileLabels)[],
    ],
  ),
  z.string().trim().max(2000),
);
export type Profile = z.infer<typeof profileSchema>;
export const input = z.object({
  title: z.string().trim().min(1).max(120),
  tender: z
    .string()
    .trim()
    .max(90)
    .regex(/^[\p{L}\d. /_-]*$/u)
    .default(""),
  url: z.string().trim().max(1500).default(""),
  profile: profileSchema.default({}),
  demo: z.boolean().default(false),
  checklist: z
    .partialRecord(z.enum(fields), z.string().trim().max(500))
    .default({}),
});
export type Project = {
  id: string;
  title: string;
  tender: string;
  url: string;
  demo: number;
  created: number;
  reviewed: string | null;
};
export type Source = {
  id: string;
  project: string;
  hash: string;
  source: string;
  version: string;
  issuer: string;
  published: string;
  retrieved: number;
  quality: string;
  authority: string;
};
export type DocumentData = Source & { pages: string[] };
export type Fact = {
  id: string;
  field: Field;
  value: string;
  normalized: string;
  unit: string;
  method: string;
  document: string;
  version: string;
  source: string;
  page: number;
  excerpt: string;
  clause: string;
  status: "Verified" | "Needs review" | "Unverified";
  rank: number;
};
export type Item = {
  field: Field;
  value: string;
  revision: number;
  done: number;
  owner?: string;
  status?: string;
};
export type Finding = {
  field: Field;
  history: Fact[];
  original: string;
  effective: string;
  draft: string;
  revision: number;
  status: Fact["status"];
  kind: string;
  owner: string;
  severity: string;
  action: string;
  impact: string;
  blocker: boolean;
  delta: boolean;
};
export type Proposal = {
  id: string;
  field: Field;
  prior: string;
  proposed: string;
  status: string;
  at?: number;
  actor?: string;
  run: string;
};
export type Run = {
  id: string;
  project: string;
  started: number;
  updated: number;
  status: string;
  mode: string;
};
export type Step = { id: number; at: number; title: string; detail: string };
export type Summary = {
  references?: { document: string; target: string; resolved: number }[];
  findings: Finding[];
  missing: string[];
  added: string[];
  duration: number;
  calls: number;
  steps: number;
};
export type Workspace = Project & {
  profile: Profile;
  items: Item[];
  runs: Run[];
  docs: Source[];
  summary: Summary | null;
  events: Step[];
  proposals: Proposal[];
  audit: Proposal[];
  selected?: Run;
  live: boolean;
};
export const golden = "GEM/2024/B/4951284";
export const demoInput = {
  title: "Incident Management Solution",
  tender: golden,
  demo: true,
  profile: {
    name: "Meridian Systems (fictional)",
    technical: "20 additional use cases",
    financial: "Payment after every 5 use cases",
    turnover: "₹75 crore",
    employees: "120",
    values: "₹18 crore",
  },
  checklist: {
    scope: "20 use cases",
    payment: "5 use cases",
    deadline: "24.06.2024 till 1100 hours",
    emd: "₹21.75 lakh",
    audit: "STQC",
  },
};
