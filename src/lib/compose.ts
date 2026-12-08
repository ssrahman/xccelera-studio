/*
 * The composition engine and the planner, simulated. Real versions call the intent resolver and
 * the planner agent (Spec 5.2, 7.4). These functions are deterministic so the prototype behaves
 * the same way every time, and they never install, activate or grant anything on their own.
 */
import { CAPABILITIES, capById } from "@/data/capabilities";
import { ag, cloud, person, policy, step } from "@/data/build";
import type { Agent, CapId, Capability, ContextItem, Criterion, Objective, ObjectiveQuestion, PlanStep, Project, WorkspaceInstall } from "@/data/types";

export interface CapMatch {
  cap: Capability;
  score: number;
  tier: "active" | "installed" | "catalog";
  reason: string;
}

const FACTORY_KINDS = new Set(["factory"]);

export function scoreCap(cap: Capability, text: string): number {
  const t = text.toLowerCase();
  return cap.keywords.reduce((n, k) => (t.includes(k) ? n + (k.includes(" ") ? 2 : 1) : n), 0);
}

/** Three tiers: active in the project, installed in the workspace but not active here, in the catalog. */
export function discover(text: string, project: Project | undefined, installs: WorkspaceInstall[]): CapMatch[] {
  const activeIds = new Set(project?.capabilities.filter((c) => c.status === "active").map((c) => c.capId) ?? []);
  const installedIds = new Set(installs.map((i) => i.capId));
  const out: CapMatch[] = [];
  for (const cap of CAPABILITIES) {
    if (!FACTORY_KINDS.has(cap.kind)) continue;
    const score = scoreCap(cap, text);
    const tier = activeIds.has(cap.id) ? "active" : installedIds.has(cap.id) ? "installed" : "catalog";
    if (score === 0 && tier !== "active") continue;
    const entry = cap.entryPoints[0];
    out.push({
      cap,
      score,
      tier,
      reason:
        tier === "active"
          ? `${entry}`
          : tier === "installed"
            ? `Installed in the workspace. Would add ${cap.nav.length} views here.`
            : `${cap.summary}`,
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function titleFrom(text: string): string {
  const t = text.trim().replace(/\s+/g, " ").replace(/[.?!]+$/, "");
  const first = t.split(/(?<=[.?!])\s/)[0];
  const s = first.length > 90 ? first.slice(0, 87).replace(/\s\S*$/, "") : first;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function projectNameFrom(text: string): string {
  const t = text.toLowerCase();
  const m = t.match(/(?:for|of|on|about)\s+([a-z0-9 -]{4,40})/);
  const core = (m ? m[1] : t).split(/\s(?:and|in|to|with|by)\s/)[0].trim();
  const words = core.split(" ").filter((w) => !["the", "a", "an", "our", "my"].includes(w)).slice(0, 4).join(" ");
  const name = words.charAt(0).toUpperCase() + words.slice(1);
  return name.length < 4 ? "New project" : name;
}

export function codeFrom(name: string): string {
  const w = name.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean);
  return ((w[0]?.[0] ?? "N") + (w[1]?.[0] ?? w[0]?.[1] ?? "P")).toUpperCase();
}

const CRITERIA: Record<string, Criterion[]> = {
  research: [
    { id: "", text: "Every claim cites at least one independent source", kind: "measurable", state: "proposed" },
    { id: "", text: "A short list of open risks and unknowns", kind: "qualitative", state: "proposed" },
  ],
  design: [{ id: "", text: "People can finish the main task in a usability test", kind: "measurable", state: "proposed" }],
  software: [
    { id: "", text: "All existing tests still pass", kind: "measurable", state: "proposed" },
    { id: "", text: "No open high security findings", kind: "measurable", state: "proposed" },
  ],
  data: [{ id: "", text: "Every number states its method and sample size", kind: "measurable", state: "proposed" }],
  legal: [{ id: "", text: "Counsel signs off the conclusion", kind: "qualitative", state: "proposed" }],
  core: [{ id: "", text: "The owner accepts the deliverable", kind: "qualitative", state: "proposed" }],
};

const QUESTIONS: Record<string, ObjectiveQuestion> = {
  research: {
    text: "Which sources should count?",
    options: ["Independent sources only", "Include vendor material, marked as claims", "Decide per claim"],
    suggested: 1,
    reason: "Suggested because vendor material is often the only source for pricing, and the evidence critic can mark it.",
  },
  software: {
    text: "Should this go to production, or stop at staging?",
    options: ["Stop at staging", "Production with approval", "Production at 10% first"],
    suggested: 2,
    reason: "Suggested because the project policy asks a maintainer for every production deploy, and a 10% rollout is easy to undo.",
  },
  design: {
    text: "Prototype only, or prototype and a usability test?",
    options: ["Prototype only", "Prototype and a usability test", "Decide after the brief"],
    suggested: 1,
    reason: "Suggested because the criteria include a usability measure.",
  },
};

export function draftObjective(text: string, project: Project, installs: WorkspaceInstall[], accountableId: string, id: string, code: string): Objective {
  const matches = discover(text, project, installs);
  const active = matches.filter((m) => m.tier === "active").map((m) => m.cap.id);
  const crit: Criterion[] = [];
  for (const c of active.length ? active : ["core"]) for (const k of CRITERIA[c] ?? []) crit.push({ ...k });
  if (!crit.length) crit.push(...CRITERIA.core.map((c) => ({ ...c })));
  crit.forEach((c, i) => (c.id = `c${i + 1}`));
  const primary = active.find((c) => QUESTIONS[c]);
  const ctx: ContextItem[] = [
    { id: "x1", label: "Project instructions", meta: "current", included: true },
    { id: "x2", label: "Decision log", meta: String(project.decisions.length), included: true },
    ...project.artifacts.filter((a) => a.status === "accepted").slice(0, 3).map((a, i) => ({ id: `xa${i}`, label: a.title, meta: `v${a.version}`, capId: a.capId, included: true })),
    ...project.resources.slice(0, 2).map((r, i) => ({ id: `xr${i}`, label: r.name, meta: r.kind.replace("-", " "), included: true })),
    ...project.knowledge.slice(0, 1).map((k, i) => ({ id: `xk${i}`, label: "Project knowledge", meta: `${project.knowledge.length} entries`, included: i === 0 })),
  ];
  return {
    id,
    code,
    title: titleFrom(text),
    stage: "express",
    reached: "express",
    status: "Draft",
    accountableId,
    criteria: crit,
    context: ctx,
    question: primary ? { ...QUESTIONS[primary] } : undefined,
    planVersions: [],
    phases: [],
    steps: [],
    conversation: [
      { id: "m1", from: person(accountableId), at: "now", text, meta: "new objective" },
      {
        id: "m2",
        from: { kind: "workbench" },
        at: "now",
        text: `Drafted the objective and ${crit.length} success criteria from your message. ${active.length} active ${active.length === 1 ? "capability matches" : "capabilities match"}${matches.some((m) => m.tier !== "active") ? `; ${matches.filter((m) => m.tier !== "active").length} other could help but need someone's consent` : ""}. Nothing is planned until you say so.`,
        refs: [`Draft objective ${code}`, `Context, ${ctx.length} items`],
      },
    ],
    findings: [],
    pendingFindings: [],
    deliverableIds: [],
    proposals: [],
    pendingProposals: [],
    budget: 0,
    generated: true,
  };
}

/** Step templates per capability, in the order research informs design informs implementation. */
function templates(capId: CapId, agents: Agent[], ownerId: string): Omit<PlanStep, "n" | "id">[] {
  const has = (id: string) => agents.some((a) => a.id === id && a.status === "active");
  const pick = (id: string, fallback: string) => (has(id) ? id : fallback);
  switch (capId) {
    case "research":
      return [
        step({ id: "", n: 0, phase: 0, title: "Gather and grade sources", workType: "research.analysis", capId, assignee: ag(pick("ss", "rl")), assigneeNote: "Source scouts, 3 in parallel", evaluators: [pick("cv", "ec")], estimate: [14, 22], risk: "low",
          script: ["context|Context pack built from the bound source collections", "read|Searched 3 collections in parallel, found 64 sources", "read|Kept 23 sources, 14 primary", "artifact|Evidence table v1 saved"] }),
        step({ id: "", n: 0, phase: 0, title: "Synthesize findings against the criteria", workType: "research.synthesis", capId, assignee: ag(pick("rl", "ku")), evaluators: [pick("ec", "pc")], estimate: [18, 30],
          script: ["read|Read the evidence table, 23 rows", "artifact|Synthesis v1 saved: 4 findings, each cited", "critic|Evidence critic: no high findings"] }),
      ];
    case "design":
      return [
        step({ id: "", n: 0, phase: 1, title: "Write the brief from the evidence", workType: "design.brief", capId, assignee: ag(pick("dl", "ku")), evaluators: [pick("bc", "pc")], estimate: [18, 26],
          script: ["read|Read the synthesis and decisions", "artifact|Brief v1 saved: 3 jobs, 6 requirements", "critic|Brief critic: every requirement traces to evidence"] }),
        step({ id: "", n: 0, phase: 1, title: "Prototype the main flow", workType: "design.prototype", capId, assignee: ag(pick("dl", "ku")), evaluators: [pick("ax", "pc")], evaluatorNote: "accessibility critic", estimate: [50, 75], location: cloud(),
          script: ["sandbox|Lease granted. Egress limited to the design system host", "tool|Called figma.export through the tool gateway", "artifact|Prototype v1 saved: 8 frames", "critic|Accessibility critic: 1 medium finding"] }),
      ];
    case "software":
      return [
        step({ id: "", n: 0, phase: 2, title: "Architecture note for the change", workType: "software.adr", capId, assignee: ag(pick("ar", "ku")), estimate: [10, 16],
          script: ["read|Read the repositories and existing ADRs", "artifact|ADR draft saved"] }),
        step({ id: "", n: 0, phase: 2, title: "Implement on a branch with tests", workType: "software.feature", capId, assignee: ag(pick("dv", "ku")), assigneeNote: "Developer team, 3", evaluators: [pick("qa", "pc"), pick("sc", "pc")], evaluatorNote: "QA, security critic", estimate: [90, 140], location: policy,
          script: ["context|Context pack built: ADR, repositories, criteria", "tool|OpenCode: edited 7 files on a new branch", "tool|OpenCode: ran the test suite, all passed", "critic|Security critic: no high findings", "artifact|Change saved; pull request opened"] }),
        step({ id: "", n: 0, phase: 2, title: "Release behind a staged rollout", workType: "software.release", capId, assignee: ag(pick("ra", "ku")), estimate: [6, 10], approval: "production deploy",
          script: ["tool|Deployed to staging; smoke tests pass", "approval|Asked for a production deploy at 10%", "tool|Released to 10% of traffic"] }),
      ];
    case "data":
      return [
        step({ id: "", n: 0, phase: 0, title: "Profile the dataset", workType: "data.profile", capId, assignee: ag(pick("da", "ku")), estimate: [6, 10], script: ["read|Profiled 3 tables, 1.2M rows", "artifact|Profile v1 saved"] }),
        step({ id: "", n: 0, phase: 1, title: "Analysis with a stated method", workType: "data.analysis", capId, assignee: ag(pick("da", "ku")), evaluators: [pick("st", "pc")], evaluatorNote: "statistics critic", estimate: [20, 34], script: ["read|Ran 4 queries, read only", "artifact|Analysis v1 saved", "critic|Statistics critic: method stated, sample sizes fine"] }),
      ];
    case "legal":
      return [
        step({ id: "", n: 0, phase: 0, title: "Read the documents and extract clauses", workType: "legal.review", capId, assignee: ag(pick("lr", "ku")), estimate: [10, 18], script: ["read|Read 3 documents", "artifact|Clause table saved"] }),
      ];
    default:
      return [
        step({ id: "", n: 0, phase: 0, title: "Break the objective into work", workType: "core.task", capId: "core", assignee: ag("pc"), estimate: [1, 2], script: ["read|Read the criteria and context", "artifact|4 work items proposed"] }),
        step({ id: "", n: 0, phase: 1, title: "Draft the deliverable", workType: "core.document", capId: "core", assignee: ag("ku"), estimate: [6, 12], script: ["read|Read the context pack", "artifact|Draft v1 saved"] }),
        step({ id: "", n: 0, phase: 1, title: "Owner review", workType: "core.review", capId: "core", assignee: person(ownerId), estimate: [0, 0], script: ["note|Waiting for the owner's review", "note|Owner reviewed the draft"] }),
      ];
  }
}

export function generatePlan(o: Objective, project: Project, agents: Agent[]): Pick<Objective, "phases" | "steps" | "planVersions" | "budget"> {
  const text = `${o.title} ${o.criteria.map((c) => c.text).join(" ")}`;
  const active = project.capabilities.filter((c) => c.status === "active").map((c) => c.capId);
  let caps = (["research", "design", "data", "legal", "software"] as CapId[]).filter((c) => active.includes(c) && scoreCap(capById(c), text) > 0);
  if (!caps.length) caps = (["research", "design", "data", "legal", "software"] as CapId[]).filter((c) => active.includes(c)).slice(0, 1);
  const order = caps.length ? caps : (["core"] as CapId[]);
  const raw = order.flatMap((c) => templates(c, agents, o.accountableId));
  if (order[0] !== "core") {
    const last = Math.max(...raw.map((s) => s.phase));
    raw.push(...templates("core", agents, o.accountableId).slice(2).map((s) => ({ ...s, phase: last })));
  }
  const phaseNames = ["Understand", "Shape", "Build and deliver"];
  const usedPhases = Array.from(new Set(raw.map((s) => s.phase))).sort();
  const steps: PlanStep[] = raw.map((s, i) => ({
    ...s,
    id: `s${i + 1}`,
    n: i + 1,
    phase: Math.max(0, usedPhases.indexOf(s.phase)),
    dependsOn: i === 0 ? [] : [`s${i}`],
    status: "proposed",
  }));
  const phases = usedPhases.map((p) => phaseNames[p] ?? "Deliver");
  const lo = steps.reduce((n, s) => n + s.estimate[0], 0);
  const hi = steps.reduce((n, s) => n + s.estimate[1], 0);
  return {
    phases,
    steps,
    budget: Math.ceil((hi * 1.25) / 10) * 10,
    planVersions: [{ version: 1, summary: `${steps.length} steps, ${phases.length} ${phases.length === 1 ? "phase" : "phases"}, est. $${lo} to $${hi}`, criticNote: "Plan critic: no gaps" }],
  };
}

export const estimateRange = (steps: PlanStep[]) => [steps.reduce((n, s) => n + s.estimate[0], 0), steps.reduce((n, s) => n + s.estimate[1], 0)] as const;
