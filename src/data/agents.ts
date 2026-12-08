import type { Agent, AgentKind, CapId, PermissionRow } from "./types";

const yes = true;
const no = false;

function perms(kind: AgentKind, opts: { comment?: boolean; write?: boolean; onBehalf?: boolean } = {}): PermissionRow[] {
  const critic = kind === "critic";
  return [
    { set: "Workspace policy", read: yes, test: yes, find: yes, comment: yes, write: yes },
    { set: "Project grants", read: yes, test: yes, find: yes, comment: opts.comment ?? no, write: yes },
    { set: "Capability manifest", read: yes, test: yes, find: yes, comment: yes, write: yes },
    { set: critic ? "Agent profile: critic" : "Agent profile", read: yes, test: yes, find: yes, comment: critic ? no : yes, write: critic ? no : (opts.write ?? yes) },
    opts.onBehalf
      ? { set: "On behalf of a person", read: yes, test: yes, find: yes, comment: no, write: yes }
      : { set: "On behalf of a person", read: null, test: null, find: null, comment: null, write: null, note: "not used: autonomous mode" },
    { set: "Plan step scope", read: yes, test: yes, find: yes, comment: yes, write: critic ? no : yes },
  ];
}

function agent(a: Partial<Agent> & Pick<Agent, "id" | "code" | "name" | "role" | "kind" | "capId" | "sponsorId" | "model">): Agent {
  const critic = a.kind === "critic";
  return {
    version: "v1",
    fallback: a.model === "A-large" ? "A-medium" : "B-medium",
    modelFamily: a.model.startsWith("B") ? "B" : a.model.startsWith("C") ? "C" : "A",
    projectIds: [],
    accepted: "n/a",
    costPerAccepted: 0,
    instructions: "",
    tools: [],
    skills: [],
    context: critic
      ? "Clean: the artifact, its criteria and evidence it fetches. Never the author's session."
      : "Project context pack for the step, plus decisions and accepted knowledge.",
    limits: { perRun: 5, minutes: 30, delegation: false },
    location: "cloud only",
    mode: "autonomous",
    permissions: perms(a.kind),
    scorecard: [],
    runs: [],
    status: "active",
    ...a,
  } as Agent;
}

export const AGENTS: Agent[] = [
  agent({
    id: "ar", code: "AR", name: "Architect", role: "solution design, ADRs", kind: "agent", capId: "software", template: "Software Factory 3.2", version: "v3",
    sponsorId: "ks", model: "A-large", projectIds: ["clinic", "ledger"], accepted: "86%", costPerAccepted: 14,
    instructions: "Write architecture decision records for any change to a public API. State the options considered, the decision, and what it costs to reverse.",
    tools: ["repo.read", "adr.write", "diagram.render"], skills: ["API design", "ADR format"],
    limits: { perRun: 20, minutes: 45, delegation: false },
    scorecard: [{ label: "Acceptance", value: "86%", sub: "of 22 outputs" }, { label: "Rework", value: "0.4", sub: "revisions per accept" }, { label: "Cost", value: "$14", sub: "per accepted ADR" }],
    runs: [
      { id: "R-402", title: "ADR-014 Idempotency strategy", projectId: "ledger", outcome: "accepted", when: "3 Dec", cost: 12.4 },
      { id: "R-377", title: "Slots API contract", projectId: "clinic", outcome: "accepted", when: "1 Dec", cost: 18.0 },
      { id: "R-350", title: "ADR-013 Read replicas", projectId: "ledger", outcome: "revised", when: "26 Nov", cost: 16.2 },
    ],
  }),
  agent({
    id: "dv", code: "DV", name: "Developer team", role: "3 members, manager and workers", kind: "team", capId: "software", template: "Software Factory 3.2", version: "v4",
    sponsorId: "ks", model: "A-large", projectIds: ["clinic", "ledger"], accepted: "78%", costPerAccepted: 22, members: 3, pattern: "Manager delegates to two workers; reviews before handoff",
    instructions: "Implement the approved change on a branch, keep commits small, write tests first for every bug fix. Call OpenCode as a tool for edits and test runs.",
    tools: ["opencode (runtime adapter)", "repo.branch", "pr.open", "tests.run"], skills: ["TypeScript", "Go", "Postgres"],
    limits: { perRun: 40, minutes: 90, delegation: true }, location: "local allowed",
    permissions: perms("team", { comment: true }),
    scorecard: [{ label: "Acceptance", value: "78%", sub: "of 41 changes" }, { label: "Tests", value: "96%", sub: "green on first CI run" }, { label: "Cost", value: "$22", sub: "per accepted change" }],
    runs: [
      { id: "R-419", title: "Booking service, slot holds", projectId: "clinic", outcome: "running", when: "now", cost: 12.6 },
      { id: "R-412", title: "Fix keyboard access", projectId: "clinic", outcome: "accepted", when: "today", cost: 9.2 },
      { id: "R-405", title: "Idempotency keys", projectId: "ledger", outcome: "running", when: "now", cost: 31.0 },
    ],
  }),
  agent({
    id: "qa", code: "QA", name: "QA agent", role: "tests and test reports", kind: "agent", capId: "software", template: "Software Factory 3.2", version: "v2",
    sponsorId: "ks", model: "A-medium", projectIds: ["ledger"], accepted: "91%", costPerAccepted: 6,
    instructions: "Add regression tests for every acceptance criterion. Report flaky tests separately from failures.",
    tools: ["tests.run", "load.run", "report.write"], skills: ["Property tests", "k6"],
    scorecard: [{ label: "Acceptance", value: "91%", sub: "of 33 reports" }, { label: "Flake catch", value: "7", sub: "this month" }, { label: "Cost", value: "$6", sub: "per accepted report" }],
    runs: [{ id: "R-410", title: "Regression suite", projectId: "ledger", outcome: "running", when: "now", cost: 4.1 }],
  }),
  agent({
    id: "sc", code: "SC", name: "Security critic", role: "critic, reads, never edits", kind: "critic", capId: "software", template: "Software Factory 3.2", version: "v4",
    sponsorId: "lf", model: "B-large", projectIds: ["clinic", "ledger"], accepted: "precision 0.82", costPerAccepted: 3,
    instructions: "Review every change for authorization, tenancy and secret handling. Cite the exact line. Never edit the artifact.",
    tools: ["repo.read", "sast.scan"], skills: ["OWASP ASVS", "Multi-tenant design"],
    limits: { perRun: 5, minutes: 30, delegation: false },
    scorecard: [{ label: "Precision", value: "0.82", sub: "41 labels" }, { label: "Recall", value: "0.74", sub: "vs people" }, { label: "Cost", value: "$2.90", sub: "per review" }],
    runs: [
      { id: "R-408", title: "Review: idempotency keys", projectId: "ledger", outcome: "accepted", when: "today", cost: 2.8 },
      { id: "R-391", title: "Review: slots API", projectId: "clinic", outcome: "accepted", when: "2 Dec", cost: 3.1 },
    ],
  }),
  agent({
    id: "ra", code: "RA", name: "Release agent", role: "rollouts and release notes", kind: "agent", capId: "software", template: "Software Factory 3.2", version: "v2",
    sponsorId: "ks", model: "A-medium", projectIds: ["clinic", "ledger"], accepted: "94%", costPerAccepted: 4,
    instructions: "Prepare staged rollouts. Production deploys and messages to customers always ask for approval.",
    tools: ["deploy.staging", "deploy.production (approval)", "email.send (approval)"], skills: ["Progressive delivery"],
    scorecard: [{ label: "Acceptance", value: "94%", sub: "of 17 releases" }, { label: "Rollbacks", value: "1", sub: "last 90 days" }, { label: "Cost", value: "$4", sub: "per release" }],
    runs: [{ id: "R-399", title: "Stage ledger-api 2.4.0", projectId: "ledger", outcome: "accepted", when: "today", cost: 3.2 }],
  }),
  agent({
    id: "rl", code: "RL", name: "Research lead", role: "plans and synthesizes", kind: "agent", capId: "research", template: "Research Factory 2.3", version: "v5",
    sponsorId: "nh", model: "A-large", projectIds: ["clinic", "ambient"], accepted: "88%", costPerAccepted: 9,
    instructions: "Plan research against the success criteria. Every claim in a synthesis cites at least one source; market figures need two independent ones.",
    tools: ["sources.search", "evidence.table", "report.write"], skills: ["Market sizing", "Interview synthesis"],
    scorecard: [{ label: "Acceptance", value: "88%", sub: "of 26 outputs" }, { label: "Citations", value: "99%", sub: "pass the validator" }, { label: "Cost", value: "$9", sub: "per accepted output" }],
    runs: [
      { id: "R-301", title: "Why patients call instead of booking v3", projectId: "clinic", outcome: "accepted", when: "3 Dec", cost: 8.8 },
      { id: "R-288", title: "Competitive landscape v3", projectId: "ambient", outcome: "accepted", when: "today", cost: 11.2 },
    ],
  }),
  agent({
    id: "ss", code: "SS", name: "Source scouts", role: "3 members, research fan-out", kind: "team", capId: "research", template: "Research Factory 2.3", version: "v2",
    sponsorId: "nh", model: "C-small", projectIds: ["clinic", "ambient"], accepted: "n/a", costPerAccepted: 1.1, members: 3, pattern: "Fan-out: three scouts search in parallel, the lead deduplicates",
    instructions: "Find primary sources first. Record publisher, date and whether the source is independent of the vendor.",
    tools: ["web.fetch (egress proxy)", "drive.read", "sources.add"], skills: ["Source grading"],
    limits: { perRun: 4, minutes: 20, delegation: false },
    scorecard: [{ label: "Kept", value: "41%", sub: "of sources found" }, { label: "Primary", value: "63%", sub: "of kept sources" }, { label: "Cost", value: "$1.10", sub: "per kept source" }],
    runs: [{ id: "R-296", title: "Pricing pages", projectId: "ambient", outcome: "running", when: "now", cost: 2.2 }],
  }),
  agent({
    id: "ec", code: "EC", name: "Evidence critic", role: "critic", kind: "critic", capId: "research", template: "Research Factory 2.3", version: "v3",
    sponsorId: "nh", model: "B-large", projectIds: ["clinic", "ambient"], accepted: "precision 0.77", costPerAccepted: 2,
    instructions: "Challenge every claim: is the source independent, recent and primary? Never rewrite the report.",
    tools: ["sources.read", "evidence.read"], skills: ["Source independence"],
    scorecard: [{ label: "Precision", value: "0.77", sub: "29 labels" }, { label: "Recall", value: "0.70", sub: "vs people" }, { label: "Cost", value: "$2", sub: "per review" }],
    runs: [{ id: "R-292", title: "Review: market sizing draft", projectId: "ambient", outcome: "accepted", when: "today", cost: 1.9 }],
  }),
  agent({
    id: "cv", code: "CV", name: "Citation validator", role: "deterministic evaluator", kind: "critic", capId: "research", template: "Research Factory 2.3", version: "v1",
    sponsorId: "nh", model: "none (rules)", projectIds: ["ambient"], accepted: "precision 0.99", costPerAccepted: 0.1,
    instructions: "Checks every citation resolves to a kept source and quotes match.",
    tools: ["sources.read"], skills: [],
    scorecard: [{ label: "Precision", value: "0.99", sub: "deterministic" }, { label: "Checked", value: "412", sub: "citations" }, { label: "Cost", value: "$0.10", sub: "per report" }],
  }),
  agent({
    id: "dl", code: "DL", name: "Design lead", role: "briefs and prototypes", kind: "agent", capId: "design", template: "Design Factory 1.1", version: "v1.3",
    sponsorId: "nh", model: "A-large", projectIds: ["clinic"], accepted: "72%", costPerAccepted: 18,
    instructions: "Work from the accepted brief. Every screen states its empty, error and loading state. Keyboard order is part of the prototype.",
    tools: ["figma.export (tool gateway)", "prototype.render"], skills: ["Booking flows", "WCAG 2.2"],
    scorecard: [{ label: "Acceptance", value: "72%", sub: "of 11 outputs" }, { label: "Rework", value: "1.2", sub: "revisions per accept" }, { label: "Cost", value: "$18", sub: "per accepted output" }],
    runs: [{ id: "R-418", title: "Booking flow prototype, round 2", projectId: "clinic", outcome: "running", when: "now", cost: 7.1 }],
  }),
  agent({
    id: "bc", code: "BC", name: "Brief critic", role: "critic", kind: "critic", capId: "design", template: "Design Factory 1.1", version: "v1",
    sponsorId: "lf", model: "B-medium", projectIds: ["clinic"], accepted: "precision 0.80", costPerAccepted: 1.5,
    instructions: "Checks a brief traces each requirement to research evidence.", tools: ["artifact.read"], skills: [],
    scorecard: [{ label: "Precision", value: "0.80", sub: "10 labels" }, { label: "Recall", value: "n/a", sub: "too few labels" }, { label: "Cost", value: "$1.50", sub: "per review" }],
  }),
  agent({
    id: "ax", code: "AX", name: "Accessibility critic", role: "critic, other model family", kind: "critic", capId: "design", template: "Design Factory 1.1", version: "v2",
    sponsorId: "lf", model: "B-large", projectIds: ["clinic"], accepted: "precision 0.85", costPerAccepted: 0.4,
    instructions: "Review prototypes against WCAG 2.2 AA. Keyboard, focus, contrast and colour-only signals. Never edit the prototype.",
    tools: ["prototype.inspect", "contrast.check"], skills: ["WCAG 2.2"],
    scorecard: [{ label: "Precision", value: "0.85", sub: "20 labels" }, { label: "Recall", value: "0.79", sub: "vs people" }, { label: "Cost", value: "$0.40", sub: "per review" }],
    runs: [{ id: "R-421", title: "Accessibility re-check", projectId: "clinic", outcome: "running", when: "now", cost: 0.4 }],
  }),
  agent({
    id: "pc", code: "PC", name: "Plan critic", role: "checks plans before approval", kind: "critic", capId: "core", template: "Core Kit", version: "v2",
    sponsorId: "tr", model: "B-medium", projectIds: ["clinic", "ledger", "ambient", "board"], accepted: "precision 0.90", costPerAccepted: 0.3,
    instructions: "Every step needs acceptance criteria and an independent evaluator. Flag steps that touch production or people outside the workspace.",
    tools: ["plan.read"], skills: [],
    scorecard: [{ label: "Precision", value: "0.90", sub: "52 labels" }, { label: "Gaps found", value: "14", sub: "last 30 days" }, { label: "Cost", value: "$0.30", sub: "per plan" }],
  }),
  agent({
    id: "ku", code: "KU", name: "Knowledge updater", role: "proposes memory and decisions", kind: "agent", capId: "core", template: "Core Kit", version: "v1",
    sponsorId: "tr", model: "A-medium", projectIds: ["clinic", "ledger", "ambient", "board"], accepted: "81%", costPerAccepted: 0.5,
    instructions: "After a deliverable is accepted, propose at most three knowledge updates with their source run. Never write memory directly.",
    tools: ["knowledge.propose", "decision.propose"], skills: [],
    scorecard: [{ label: "Acceptance", value: "81%", sub: "of 37 proposals" }, { label: "Reverted", value: "0", sub: "last 30 days" }, { label: "Cost", value: "$0.50", sub: "per proposal" }],
  }),
  agent({
    id: "as", code: "AS", name: "API style reviewer", role: "made here 2 days ago", kind: "critic", capId: "workspace", version: "v1",
    sponsorId: "ks", model: "A-medium", projectIds: ["ledger"], accepted: "no runs yet", costPerAccepted: 0,
    instructions: "Check API changes against the Halcyon API style guide: resource names, error shapes, pagination and idempotency headers.",
    tools: ["repo.read"], skills: ["Halcyon API style guide"],
    permissions: perms("critic"),
    createdNote: "Drafted in the Workbench from: \"A reviewer that checks API changes against our style guide.\"",
    scorecard: [{ label: "Precision", value: "n/a", sub: "no labels yet" }, { label: "Runs", value: "0", sub: "bound to Ledger API v2" }, { label: "Cost", value: "n/a", sub: "" }],
  }),
];

export const agentById = (id: string) => AGENTS.find((a) => a.id === id);

export function newAgentDraft(id: string, description: string, sponsorId: string): Agent {
  const lower = description.toLowerCase();
  const critic = /review|check|critic|audit|validate/.test(lower);
  const capId: CapId | "workspace" = "workspace";
  const words = description.replace(/^an? /i, "").split(/\s+/).slice(0, 3).join(" ");
  const name = critic ? `${words.charAt(0).toUpperCase()}${words.slice(1)} reviewer`.replace(/ reviewer reviewer$/, " reviewer") : `${words.charAt(0).toUpperCase()}${words.slice(1)} agent`;
  return agent({
    id, code: name.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase().padEnd(2, "X"),
    name: name.length > 32 ? "New reviewer" : name, role: "drafted from a description", kind: critic ? "critic" : "agent", capId,
    sponsorId, model: critic ? "B-medium" : "A-medium", projectIds: [], accepted: "no runs yet", status: "draft",
    instructions: `${description.trim().replace(/\.$/, "")}. Cite the exact place for every finding. ${critic ? "Never edit the artifact." : "Ask before anything leaves the project."}`,
    tools: critic ? ["repo.read", "artifact.read"] : ["artifact.read", "artifact.write"], skills: [],
    scorecard: [{ label: "Precision", value: "n/a", sub: "fills as work is judged" }, { label: "Runs", value: "0", sub: "" }, { label: "Cost", value: "n/a", sub: "" }],
    createdNote: `Drafted in the Workbench from: "${description.trim()}"`,
  });
}

/** Agents a capability instantiates on activation when the workspace does not have them yet. */
export const TEMPLATE_AGENTS: Partial<Record<CapId, Agent[]>> = {
  data: [
    agent({ id: "da", code: "DA", name: "Data analyst", role: "profiles and analyses", kind: "agent", capId: "data", template: "Data Factory 0.9", sponsorId: "nh", model: "A-medium", accepted: "no runs yet",
      instructions: "Query only bound datasets, read only. State the method and sample size for every number.", tools: ["warehouse.query (read)", "notebook.write"], skills: ["SQL", "Cohort analysis"],
      scorecard: [{ label: "Acceptance", value: "n/a", sub: "fills as work is judged" }, { label: "Runs", value: "0", sub: "" }, { label: "Cost", value: "n/a", sub: "" }] }),
    agent({ id: "st", code: "ST", name: "Statistics critic", role: "critic", kind: "critic", capId: "data", template: "Data Factory 0.9", sponsorId: "nh", model: "B-medium", accepted: "no runs yet",
      instructions: "Check methods, sample sizes and whether a number answers the question asked. Never edit the analysis.", tools: ["notebook.read"], skills: ["Statistics"],
      scorecard: [{ label: "Precision", value: "n/a", sub: "fills as work is judged" }, { label: "Runs", value: "0", sub: "" }, { label: "Cost", value: "n/a", sub: "" }] }),
  ],
  legal: [
    agent({ id: "lr", code: "LR", name: "Contract reader", role: "extracts clauses", kind: "agent", capId: "legal", template: "Legal Review 1.0", sponsorId: "nh", model: "A-large", accepted: "no runs yet",
      instructions: "Extract clauses into the table. Never give a conclusion without counsel.", tools: ["document.read"], skills: ["Contract structure"],
      scorecard: [{ label: "Acceptance", value: "n/a", sub: "" }, { label: "Runs", value: "0", sub: "" }, { label: "Cost", value: "n/a", sub: "" }] }),
  ],
};
