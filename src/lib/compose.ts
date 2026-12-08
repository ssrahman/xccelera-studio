/*
 * The composition engine and the planner, simulated. Real versions call the intent resolver and
 * the planner agent (Spec 5.2, 7.4). These functions are deterministic so the prototype behaves
 * the same way every time, and they never install, activate or grant anything on their own.
 */
import { CAPABILITIES, capById } from "@/data/capabilities";
import { ag, cloud, person, policy, step } from "@/data/build";
import type { Agent, CapId, Capability, ContextItem, Criterion, Objective, ParticipantRef, PlanStep, PlaybookStep, Project, WorkspaceInstall } from "@/data/types";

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

/**
 * Capabilities whose keywords match the objective, active in this project, in plan order: by the
 * earliest phase their playbook contributes, then by activation order. When none match, the plan
 * falls back to the Core Kit, so an objective unrelated to any factory never borrows a factory's
 * criteria or steps.
 */
function matchedActive(text: string, project: Project): Capability[] {
  return project.capabilities
    .filter((c) => c.status === "active")
    .map((c) => capById(c.capId))
    .filter((cap) => cap.playbook && cap.kind !== "native" && scoreCap(cap, text) > 0)
    .map((cap, i) => ({ cap, i, phase: Math.min(...(cap.playbook?.steps.map((x) => x.phase) ?? [9])) }))
    .sort((x, y) => x.phase - y.phase || x.i - y.i)
    .map((x) => x.cap);
}

const corePlaybook = () => capById("core").playbook!;

export function draftObjective(text: string, project: Project, installs: WorkspaceInstall[], accountableId: string, id: string, code: string): Objective {
  const matches = discover(text, project, installs);
  const matched = matchedActive(text, project);
  const playbooks = matched.length ? matched.map((c) => c.playbook!) : [corePlaybook()];
  const crit: Criterion[] = playbooks.flatMap((pb) => pb.criteria).map((c, i) => ({ ...c, id: `c${i + 1}`, state: "proposed" as const }));
  const question = playbooks.find((pb) => pb.question)?.question;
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
    question: question ? { ...question, options: [...question.options] } : undefined,
    planVersions: [],
    phases: [],
    steps: [],
    conversation: [
      { id: "m1", from: person(accountableId), at: "now", text, meta: "new objective" },
      {
        id: "m2",
        from: { kind: "workbench" },
        at: "now",
        text: `Drafted the objective and ${crit.length} success ${crit.length === 1 ? "criterion" : "criteria"} from your message. ${matched.length ? `${matched.length} active ${matched.length === 1 ? "capability matches" : "capabilities match"}` : "No active factory matches it, so the Core Kit plans it"}${matches.some((m) => m.tier !== "active") ? `; ${matches.filter((m) => m.tier !== "active").length} other could help but need someone's consent` : ""}. Nothing is planned until you say so.`,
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

/** Turns a playbook step into a plan step, picking the first preferred agent that is active. */
function instantiate(capId: CapId, x: PlaybookStep, agents: Agent[], ownerId: string): Omit<PlanStep, "n" | "id"> {
  const pick = (prefs: string[]): ParticipantRef => {
    for (const id of prefs) {
      if (id === "owner") return person(ownerId);
      if (agents.some((a) => a.id === id && a.status === "active")) return ag(id);
    }
    return ag("ku");
  };
  return step({
    id: "",
    n: 0,
    phase: x.phase,
    title: x.title,
    workType: x.workType,
    capId,
    assignee: pick(x.assignee),
    assigneeNote: x.assigneeNote,
    evaluators: (x.evaluators ?? []).map((prefs) => pick(prefs).id),
    evaluatorNote: x.evaluatorNote,
    estimate: x.estimate,
    risk: x.risk,
    location: x.location === "policy" ? policy : cloud(),
    approval: x.approval,
    script: x.script,
  });
}

/** Every plan ends with the accountable person's review, because autonomy is supervised (project instruction 7). */
const ownerReview = (ownerId: string, phase: number): Omit<PlanStep, "n" | "id"> =>
  step({ id: "", n: 0, phase, title: "Owner review", workType: "core.review", capId: "core", assignee: person(ownerId), estimate: [0, 0], script: ["note|Waiting for the owner's review", "note|Owner reviewed the draft"] });

export function generatePlan(o: Objective, project: Project, agents: Agent[]): Pick<Objective, "phases" | "steps" | "planVersions" | "budget"> {
  // Match on the objective alone: criteria were proposed from the same match, so reading them
  // back in would only echo it.
  const first = o.conversation.find((m) => m.from.kind === "person");
  const matched = matchedActive(`${o.title} ${first?.text ?? ""}`, project);
  const sources = matched.length ? matched.map((c) => ({ capId: c.id, steps: c.playbook!.steps })) : [{ capId: "core", steps: corePlaybook().steps }];
  const raw = sources.flatMap((src) => src.steps.map((x) => instantiate(src.capId, x, agents, o.accountableId)));
  raw.push(ownerReview(o.accountableId, Math.max(...raw.map((s) => s.phase))));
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
