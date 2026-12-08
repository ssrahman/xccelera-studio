"use client";
/*
 * Client state for the prototype. Everything here is simulated: there is no server, no model
 * call and no connector call. A ticker plays scripted agent activity so runs, approvals,
 * findings and deliverables move the way the architecture says they would.
 */
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { AGENTS, TEMPLATE_AGENTS, newAgentDraft } from "@/data/agents";
import { CAPABILITIES, INSTALLS, INSTALL_REQUESTS, capById } from "@/data/capabilities";
import { ag, cloud, local, person } from "@/data/build";
import { personById } from "@/data/people";
import { ambient } from "@/data/projects/ambient";
import { board } from "@/data/projects/board";
import { clinic } from "@/data/projects/clinic";
import { ledger } from "@/data/projects/ledger";
import { ATTENTION, AUDIT, CONNECTORS, MCP_SERVERS, NOTIFICATIONS, POLICIES, RUNS } from "@/data/workspace";
import type {
  ActivityLine, Agent, AttentionItem, AuditEntry, CapId, ChangeNotice, Connector, CoreStatus, Finding, InstallRequest, NotifyItem, Objective,
  ParticipantRef, PlanStep, Policy, Project, Resource, Run, Stage, ThemeMode, Toast, WorkItem, WorkspaceInstall,
} from "@/data/types";
import { draftObjective, generatePlan } from "@/lib/compose";

export const STATE_VERSION = 10;

export interface State {
  v: number;
  theme: ThemeMode;
  persona: string;
  workspaceId: string;
  density: "comfortable" | "compact";
  simSpeed: 0 | 1 | 2;
  projects: Project[];
  agents: Agent[];
  installs: Record<string, WorkspaceInstall[]>;
  installRequests: InstallRequest[];
  attention: AttentionItem[];
  notifications: NotifyItem[];
  audit: AuditEntry[];
  runs: Run[];
  connectors: Connector[];
  policies: Policy[];
  notices: ChangeNotice[];
  newEntries: Record<string, string[]>;
  recent: { label: string; route: string; at: number }[];
  companions: { id: string; name: string; owner: string; online: boolean; folders: string[] }[];
  mcpServers: { id: string; name: string; tools: number; mode: string; url?: string; projectIds?: string[] }[];
  toasts: Toast[];
  tick: number;
  seq: number;
}

export function initialState(): State {
  const projects = [clinic, ledger, ambient, board].map((p) => structuredClone(p));
  // Status lines are derived from the steps, never typed into the sample data, so every surface agrees.
  for (const p of projects) for (const o of p.objectives) refresh(o);
  return {
    v: STATE_VERSION,
    theme: "dark",
    persona: "nh",
    workspaceId: "product",
    density: "comfortable",
    simSpeed: 1,
    projects,
    agents: structuredClone(AGENTS),
    installs: structuredClone(INSTALLS),
    installRequests: structuredClone(INSTALL_REQUESTS),
    attention: structuredClone(ATTENTION),
    notifications: structuredClone(NOTIFICATIONS),
    audit: structuredClone(AUDIT),
    runs: structuredClone(RUNS),
    connectors: structuredClone(CONNECTORS),
    policies: structuredClone(POLICIES),
    notices: [],
    newEntries: {},
    recent: [
      { label: "Booking flow prototype v3", route: "p-clinic-artifacts-a5", at: 1 },
      { label: "ADR-014 Idempotency strategy", route: "p-ledger-artifacts-l1", at: 0 },
    ],
    companions: [
      { id: "nadia-mbp", name: "Nadia's MacBook", owner: "nh", online: true, folders: ["~/clinic/fixtures", "~/clinic/booking-api"] },
      { id: "kenji-mbp", name: "Kenji's MacBook", owner: "ks", online: true, folders: ["~/code/ledger-api"] },
    ],
    mcpServers: structuredClone(MCP_SERVERS),
    toasts: [],
    tick: 0,
    seq: 500,
  };
}

// ---------------------------------------------------------------- actions

export type Act =
  | { type: "hydrate"; state: State }
  | { type: "reset" }
  | { type: "theme"; theme: ThemeMode }
  | { type: "persona"; persona: string }
  | { type: "density"; density: State["density"] }
  | { type: "sim-speed"; speed: State["simSpeed"] }
  | { type: "workspace"; id: string }
  | { type: "toast"; toast: Omit<Toast, "id"> }
  | { type: "toast-dismiss"; id: string }
  | { type: "notice-dismiss"; id: string }
  | { type: "recent"; label: string; route: string }
  | { type: "tick" }
  | { type: "project-create"; project: Project; objectiveText: string; activate: CapId[] }
  | { type: "cap-activate"; projectId: string; capId: CapId; granted: string[]; bind: Resource[]; sponsors: Record<string, string> }
  | { type: "cap-deactivate"; projectId: string; capId: CapId }
  | { type: "cap-request-install"; projectId: string; capId: CapId; reason: string }
  | { type: "cap-install"; capId: CapId; requestId?: string }
  | { type: "cap-decline"; requestId: string }
  | { type: "cap-upgrade"; capId: CapId }
  | { type: "view-hide"; projectId: string; key: string; hidden: boolean }
  | { type: "pin"; projectId: string; label: string; route: string }
  | { type: "resource-bind"; projectId: string; resource: Resource }
  | { type: "objective-create"; projectId: string; text: string; id: string }
  | { type: "objective-answer"; projectId: string; objectiveId: string; option: number }
  | { type: "criterion"; projectId: string; objectiveId: string; criterionId: string; op: "accept" | "remove" | "restore" }
  | { type: "criterion-add"; projectId: string; objectiveId: string; text: string }
  | { type: "context-toggle"; projectId: string; objectiveId: string; itemId: string }
  | { type: "context-add"; projectId: string; objectiveId: string; label: string; meta: string; capId?: CapId }
  | { type: "plan-generate"; projectId: string; objectiveId: string }
  | { type: "plan-edit"; projectId: string; objectiveId: string; stepId: string; patch: Partial<Pick<PlanStep, "location" | "title" | "assignee">>; note: string }
  | { type: "plan-remove-step"; projectId: string; objectiveId: string; stepId: string }
  | { type: "plan-approve"; projectId: string; objectiveId: string; stepIds: string[] }
  | { type: "plan-reject"; projectId: string; objectiveId: string; reason: string }
  | { type: "stage-advance"; projectId: string; objectiveId: string; stage: Stage }
  | { type: "step-control"; projectId: string; objectiveId: string; stepId: string; op: "pause" | "resume" | "cancel" | "takeover" | "move-local" | "move-cloud" }
  | { type: "approval"; id: string; decision: "approve" | "edits" | "reject" | "delegate" | "snooze"; option?: number; reason?: string; to?: string; toAgent?: string }
  | { type: "approval-batch"; ids: string[] }
  | { type: "answer"; id: string; option: number }
  | { type: "review-decide"; id: string; option: number }
  | { type: "finding"; projectId: string; objectiveId: string; findingId: string; op: Finding["status"] | "fix"; reason?: string }
  | { type: "finding-add"; projectId: string; objectiveId: string; text: string; severity: Finding["severity"] }
  | { type: "deliver"; projectId: string; objectiveId: string; accept: boolean; reason?: string }
  | { type: "proposal"; projectId: string; objectiveId: string; proposalId: string; accept: boolean; text?: string }
  | { type: "message"; projectId: string; objectiveId: string; text: string }
  | { type: "work-update"; projectId: string; itemId: string; patch: Partial<WorkItem> }
  | { type: "work-create"; projectId: string; item: WorkItem }
  | { type: "agent-create"; description: string; id: string; projectId?: string }
  | { type: "agent-update"; id: string; patch: Partial<Agent> }
  | { type: "agent-bind"; id: string; projectId: string; bind: boolean }
  | { type: "workflow"; projectId: string; workflowId: string; op: "run" | "pause" | "resume" | "approve" }
  | { type: "connector"; id: string; op: "connect" | "reauth" }
  | { type: "policy-mode"; id: string; mode: Policy["mode"] }
  | { type: "budget-raise"; projectId: string; amount: number }
  | { type: "run-control"; id: string; op: "pause" | "resume" | "cancel" | "redirect"; note?: string }
  | { type: "companion"; id: string; online: boolean }
  | { type: "mcp-add"; name: string; url: string; projectId: string };

// ---------------------------------------------------------------- helpers

const clock = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

const P = (s: State, id: string) => s.projects.find((p) => p.id === id);
const O = (p: Project | undefined, id: string) => p?.objectives.find((o) => o.id === id);

function toast(s: State, text: string, tone: Toast["tone"] = "ok", undo?: Toast["undo"]) {
  s.seq++;
  s.toasts = [...s.toasts.slice(-2), { id: `t${s.seq}`, text, tone, undo, ms: undo ? 8000 : 4500 }];
}

function audit(s: State, event: string, detail: string, projectId?: string) {
  s.audit.unshift({ t: clock(), event, detail, actor: personById(s.persona).initials, projectId });
}

function say(o: Objective, from: Objective["conversation"][number]["from"], text: string, meta?: string, refs?: string[]) {
  o.conversation.push({ id: `m${o.conversation.length + 1}${Date.now() % 1000}`, from, at: clock(), text, meta, refs });
}

const stageOrder: Stage[] = ["express", "plan", "run", "review", "deliver", "learn"];
function reach(o: Objective, st: Stage) {
  o.stage = st;
  if (stageOrder.indexOf(st) > stageOrder.indexOf(o.reached)) o.reached = st;
}

/** UQ-05: an approval may go to an agent only when it is reversible, internal and low cost. */
export const canDelegateToAgent = (it: AttentionItem) => !!it.lowRisk && !it.external && it.reversible === "yes";

export function objectiveStatus(o: Objective): string {
  if (o.completed) return "Accepted";
  if (o.stage === "express") return "Draft";
  if (o.stage === "plan") return `Plan v${o.planVersions.at(-1)?.version ?? 1} awaiting approval`;
  if (o.stage === "run") {
    const done = o.steps.filter((x) => x.status === "done").length;
    return `Run, ${done} of ${o.steps.length} steps`;
  }
  if (o.stage === "review") {
    const open = o.findings.filter((f) => f.status === "open" || f.status === "fixing" || f.status === "rechecking").length;
    return open ? `Review, ${open} finding${open === 1 ? "" : "s"} open` : "Review, no open findings";
  }
  if (o.stage === "deliver") return "Deliver, awaiting acceptance";
  return "Learn, proposals waiting";
}

function refresh(o: Objective) {
  o.status = objectiveStatus(o);
}

function parseLine(raw: string): ActivityLine {
  const [kind, text, pol] = raw.split("|");
  return { t: clock(), kind: kind as ActivityLine["kind"], text, policy: pol };
}

function attentionForStep(s: State, p: Project, o: Objective, st: PlanStep) {
  if (s.attention.some((a) => a.stepId === st.id && a.objectiveId === o.id && a.projectId === p.id && a.status === "open")) return;
  s.seq++;
  const external = /email|message|publish|send|outside/.test(st.approval ?? "");
  const prod = /production|deploy/.test(st.approval ?? "");
  s.attention.unshift({
    id: `at${s.seq}`,
    kind: "approval",
    projectId: p.id,
    objectiveId: o.id,
    stepId: st.id,
    title: st.title,
    sub: `${p.name} · ${external ? "cannot be undone" : prod ? "undoable with effort" : "reversible"} · ${agentName(s, st.assignee)}`,
    blocks: o.steps.filter((x) => x.dependsOn.includes(st.id)).length,
    consequence: external ? 4 : prod ? 3 : 1,
    reversible: external ? "no" : prod ? "with effort" : "yes",
    external,
    age: "now",
    requestedBy: st.assignee,
    status: "open",
    assigneeId: o.accountableId,
    card: {
      action: st.title,
      target: prod ? "production" : external ? "people outside the workspace" : p.name,
      consequence: st.approval ? `Needs ${st.approval}` : "Continues the step",
      undo: external ? "Cannot be undone" : prod ? "Undoable with effort: roll back the release" : "Reversible",
      cost: `$${((st.estimate[0] + st.estimate[1]) / 2 / 10).toFixed(2)}`,
      policy: external ? "P-07 External messages need the accountable owner" : prod ? "P-02 Production deploys need a maintainer" : "Project policy",
      rationale: `Step ${st.n} of plan v${o.planVersions.at(-1)?.version ?? 1}. Every earlier step passed its evaluators.`,
      evidence: o.steps.filter((x) => x.status === "done").slice(-2).map((x) => ({ label: x.title, ok: true })),
      editable: prod ? { label: "Rollout", options: ["10%", "50%", "100%"], requested: 2, chosen: 0 } : undefined,
      expires: "expires in 2 days, then does nothing",
    },
  });
  s.notifications.unshift({ id: `n${s.seq}`, text: `Approval needed: ${st.title}`, projectId: p.id, at: "now" });
}

export function agentName(s: Pick<State, "agents">, ref: ParticipantRef | null | undefined): string {
  if (!ref) return "Unassigned";
  if (ref.kind === "person") return personById(ref.id).name;
  return s.agents.find((a) => a.id === ref.id)?.name ?? ref.id.toUpperCase();
}

function startRun(s: State, p: Project, o: Objective, st: PlanStep) {
  s.seq++;
  const id = `R-${s.seq}`;
  const loc =
    st.location.kind === "policy"
      ? s.companions.find((c) => c.owner === o.accountableId && c.online)
        ? local(s.companions.find((c) => c.owner === o.accountableId)!.name)
        : cloud("eu-1")
      : st.location;
  if (st.location.kind === "policy") {
    st.location = loc;
    st.activity.push({ t: clock(), kind: "move", text: loc.kind === "local" ? `Placed on ${loc.device}: policy says repository fixtures stay on the device` : "Placed in a cloud sandbox by policy" });
  }
  const agent = st.assignee.kind === "agent" ? st.assignee.id : "ku";
  s.runs.unshift({
    id, title: st.title, agentId: agent, projectId: p.id, objectiveId: o.id, stepId: st.id, location: loc,
    placement: loc.kind === "local" ? "Policy placed it on the owner's companion." : "Policy picked the cloud: no local folder is needed.",
    status: "running", stepLabel: `step ${st.n} of ${o.steps.length}`, minutes: 0, cost: 0, budget: st.estimate[1], model: s.agents.find((a) => a.id === agent)?.model ?? "A-medium",
    outcome: st.produces ? `Produces ${st.produces}` : st.title, activity: [], trace: [`${clock()}:00 run.started step=${st.id} location=${loc.kind}`],
  });
}

function runForStep(s: State, pId: string, oId: string, stId: string) {
  return s.runs.find((r) => r.projectId === pId && r.objectiveId === oId && r.stepId === stId && r.status !== "completed");
}

function finishObjectiveRun(s: State, p: Project, o: Objective) {
  reach(o, "review");
  const revealed = o.pendingFindings ?? [];
  o.findings.push(...revealed.map((f) => ({ ...f })));
  o.pendingFindings = [];
  const open = o.findings.filter((f) => ["open", "fixing", "rechecking"].includes(f.status));
  say(o, { kind: "workbench" }, `Run finished: ${o.steps.filter((x) => x.status === "done").length} steps done. ${open.length ? `${open.length} finding${open.length === 1 ? "" : "s"} to review` : "No open findings"}.`, "stage · review");
  for (const f of revealed.filter((f) => f.severity === "high" || f.severity === "critical")) {
    s.seq++;
    s.attention.unshift({ id: `at${s.seq}`, kind: "finding", projectId: p.id, objectiveId: o.id, findingId: f.id, title: `High finding: ${f.title}`, sub: `${p.name} · ${agentName(s, f.evaluator)}`, blocks: 1, consequence: 2, reversible: "yes", external: false, age: "now", requestedBy: f.evaluator, status: "open", assigneeId: o.accountableId });
  }
}

/** One step of the simulation. */
function simulate(s: State) {
  s.tick++;
  for (const p of s.projects) {
    for (const o of p.objectives) {
      if (o.stage !== "run" && o.stage !== "review") continue;
      // findings being fixed move to re-check, then resolve
      for (const f of o.findings) {
        if (f.status === "fixing") {
          f.note = "Fix in progress";
          if (s.tick % 3 === 0) {
            f.status = "rechecking";
            f.note = "Fixed in a new version, re-check running";
          }
        } else if (f.status === "rechecking" && s.tick % 3 === 0) {
          f.status = "resolved";
          f.note = `${agentName(s, f.evaluator)} passed the new version`;
          say(o, f.evaluator, `Re-checked ${f.id}: passes.`, "finding resolved");
          s.attention.forEach((a) => a.findingId === f.id && a.status === "open" && (a.status = "resolved"));
        }
      }
      if (o.stage !== "run") {
        refresh(o);
        continue;
      }
      let active = 0;
      for (const st of o.steps) {
        if (st.status === "running") {
          active++;
          const line = st.script.shift();
          const run = runForStep(s, p.id, o.id, st.id);
          if (line) {
            const l = parseLine(line);
            st.activity.push(l);
            const total = st.activity.length + st.script.length;
            st.progress = Math.min(98, Math.round((st.activity.length / Math.max(1, total)) * 100));
            const inc = (st.estimate[0] + st.estimate[1]) / 2 / Math.max(3, total);
            st.spent = Math.round((st.spent + inc) * 100) / 100;
            p.budget.spent = Math.round((p.budget.spent + inc) * 100) / 100;
            if (run) {
              run.activity.push(l);
              run.trace.push(`${l.t}:${String(s.tick % 60).padStart(2, "0")} ${l.kind}.event ${l.text.slice(0, 60)}`);
              run.minutes += 2;
              run.cost = Math.round((run.cost + inc) * 100) / 100;
            }
            if (l.kind === "approval") {
              st.status = "waiting";
              attentionForStep(s, p, o, st);
              if (run) run.status = "waiting";
            }
            if (l.kind === "critic" && /passes|no high|no findings|no gaps/.test(l.text)) {
              for (const f of o.findings) if (f.status === "fixing" || f.status === "rechecking") {
                f.status = "resolved";
                f.note = `${agentName(s, f.evaluator)} passed the new version`;
              }
            }
          } else {
            st.status = "done";
            st.progress = 100;
            if (run) {
              run.status = "completed";
              run.stepLabel = "done";
            }
            const art = p.artifacts.find((a) => a.id === st.produces);
            if (art) {
              art.version++;
              art.versions.unshift({ v: art.version, status: "in review", date: "today", by: st.assignee });
              art.status = "in review";
            }
            say(o, st.assignee, `Step ${st.n} done: ${st.title}.`, `${st.workType} · $${st.spent.toFixed(2)}`);
            const wi = p.workItems.find((w) => w.objectiveId === o.id && w.source.endsWith(`step ${st.n}`));
            if (wi) wi.status = "done";
          }
        } else if (st.status === "waiting") {
          active++;
        } else if (st.status === "paused") {
          active++;
        }
      }
      // start approved steps whose dependencies are done
      for (const st of o.steps) {
        if (st.status !== "approved") continue;
        const ready = st.dependsOn.every((d) => o.steps.find((x) => x.id === d)?.status === "done");
        if (ready && active < 3) {
          st.status = "running";
          startRun(s, p, o, st);
          st.activity.push({ t: clock(), kind: "context", text: "Context pack built for the step" });
          active++;
        }
      }
      if (active === 0) {
        const stuck = o.steps.some((st) => st.status === "approved");
        if (stuck && !o.steps.some((x) => x.status === "running")) {
          // approved steps wait on steps nobody approved yet
          finishObjectiveRun(s, p, o);
        } else if (!stuck) {
          finishObjectiveRun(s, p, o);
        }
      }
      refresh(o);
    }
    // workflows started with Run now advance one step per tick
    for (const w of p.workflows) {
      if (w.status !== "running") continue;
      const next = w.steps.find((x) => x.state === "running" || x.state === "pending");
      if (!next) {
        w.status = "idle";
        if (w.runs[0]) w.runs[0] = { ...w.runs[0], state: "completed", note: "completed" };
        continue;
      }
      if (next.state === "pending") next.state = "running";
      else if (next.kind === "approval") {
        next.state = "waiting";
        w.status = "waiting";
        if (w.runs[0]) w.runs[0] = { ...w.runs[0], state: "waiting", note: "waiting for approval" };
      } else next.state = "done";
    }
  }
  // free-standing runs advance quietly
  for (const r of s.runs) {
    if (r.status !== "running" || r.stepId) continue;
    r.minutes += 1;
    if (s.tick % 4 === 0) {
      r.cost = Math.round((r.cost + 0.2) * 100) / 100;
      const l: ActivityLine = { t: clock(), kind: "tool", text: r.agentId === "ax" ? "Checked focus order on frames 3 to 5" : r.agentId === "ss" ? "Fetched 3 more pricing pages through the egress proxy" : "OpenCode: ran the holds suite, 40 passed" };
      r.activity.push(l);
      if (r.activity.length > 6 && r.agentId !== "dv") {
        r.status = "completed";
        r.stepLabel = "done";
      }
    }
  }
  s.runs = s.runs.slice(0, 40);
}

function newVersion(o: Objective, summary: string, diffNote: string) {
  const v = (o.planVersions.at(-1)?.version ?? 0) + 1;
  o.planVersions.push({ version: v, summary, diffNote });
  return v;
}

const sum = (steps: PlanStep[]) => [steps.reduce((n, x) => n + x.estimate[0], 0), steps.reduce((n, x) => n + x.estimate[1], 0)];

// ---------------------------------------------------------------- reducer

export function reducer(prev: State, a: Act): State {
  if (a.type === "hydrate") return a.state;
  if (a.type === "reset") return { ...initialState(), theme: prev.theme };
  if (a.type === "tick" && prev.simSpeed === 0) return prev;
  const s: State = structuredClone(prev);
  switch (a.type) {
    case "theme":
      s.theme = a.theme;
      break;
    case "persona":
      s.persona = a.persona;
      toast(s, `You are now acting as ${personById(a.persona).name} (prototype)`, "info");
      break;
    case "density":
      s.density = a.density;
      break;
    case "sim-speed":
      s.simSpeed = a.speed;
      break;
    case "workspace":
      s.workspaceId = a.id;
      toast(s, `Switched to ${a.id === "product" ? "Product" : "Strategy"} workspace`, "info");
      break;
    case "toast":
      toast(s, a.toast.text, a.toast.tone, a.toast.undo);
      break;
    case "toast-dismiss":
      s.toasts = s.toasts.filter((t) => t.id !== a.id);
      break;
    case "notice-dismiss":
      s.notices = s.notices.filter((n) => n.id !== a.id);
      break;
    case "recent":
      s.recent = [{ label: a.label, route: a.route, at: Date.now() }, ...s.recent.filter((r) => r.route !== a.route)].slice(0, 8);
      break;
    case "tick":
      simulate(s);
      break;

    // ---- composition
    case "project-create": {
      const p = a.project;
      s.projects.push(p);
      const o = draftObjective(a.objectiveText, p, s.installs[s.workspaceId] ?? [], s.persona, "o1", "O-1");
      p.objectives.push(o);
      for (const capId of a.activate) {
        const cap = capById(capId);
        const inst = s.installs[s.workspaceId]?.find((i) => i.capId === capId);
        p.composition++;
        p.capabilities.push({ capId, status: "active", version: inst?.version ?? cap.latest, activatedAt: "today", granted: inst?.consented ?? [] });
        p.history.unshift({ version: p.composition, text: `${cap.name} ${inst?.version ?? ""} activated: ${cap.nav.length} views`, by: personById(s.persona).name, when: "just now" });
        for (const tid of cap.agentTemplates.length ? AGENTS.filter((x) => x.capId === capId).map((x) => x.id) : []) if (!p.agentIds.includes(tid)) p.agentIds.push(tid);
        s.newEntries[p.id] = [...(s.newEntries[p.id] ?? []), ...cap.nav.map((n) => `${capId}.${n.id}`)];
        s.notices.unshift({ id: `nt${++s.seq}`, projectId: p.id, capId, text: `${cap.name} added ${cap.nav.length} views`, newEntries: cap.nav.map((n) => n.label), kind: "added" });
      }
      // re-draft so criteria reflect activated capabilities
      p.objectives[0] = draftObjective(a.objectiveText, p, s.installs[s.workspaceId] ?? [], s.persona, "o1", "O-1");
      audit(s, "project.created", `${p.name}, composition v${p.composition}`, p.id);
      toast(s, `Created ${p.name}. Nothing runs until you approve a plan.`);
      break;
    }
    case "cap-activate": {
      const p = P(s, a.projectId)!;
      const cap = capById(a.capId);
      const inst = s.installs[p.workspaceId]?.find((i) => i.capId === a.capId);
      const existing = p.capabilities.find((c) => c.capId === a.capId);
      if (existing) {
        existing.status = "active";
        existing.granted = a.granted;
      } else p.capabilities.push({ capId: a.capId, status: "active", version: inst?.version ?? cap.latest, activatedAt: "today", granted: a.granted });
      for (const r of a.bind) if (!p.resources.some((x) => x.name === r.name)) p.resources.push(r);
      // instantiate or resume the capability's agents
      const tmpl = TEMPLATE_AGENTS[a.capId] ?? [];
      for (const t of tmpl) if (!s.agents.some((x) => x.id === t.id)) s.agents.push(structuredClone(t));
      for (const ag0 of s.agents.filter((x) => x.capId === a.capId)) {
        if (ag0.status === "suspended") ag0.status = "active";
        if (!p.agentIds.includes(ag0.id)) p.agentIds.push(ag0.id);
        if (!ag0.projectIds.includes(p.id)) ag0.projectIds.push(ag0.id === ag0.id ? p.id : p.id);
        if (a.sponsors[ag0.id]) ag0.sponsorId = a.sponsors[ag0.id];
      }
      p.composition++;
      const added = cap.nav.filter((n) => !n.whenResource || p.resources.some((r) => r.kind === n.whenResource));
      p.history.unshift({ version: p.composition, text: `${cap.name} ${inst?.version ?? cap.latest} activated: ${added.length} views, ${tmpl.length || s.agents.filter((x) => x.capId === a.capId).length} agents`, by: personById(s.persona).name, when: "just now" });
      s.newEntries[p.id] = [...(s.newEntries[p.id] ?? []), ...added.map((n) => `${a.capId}.${n.id}`)];
      s.notices = s.notices.filter((n) => !(n.projectId === p.id && n.capId === a.capId));
      s.notices.unshift({ id: `nt${++s.seq}`, projectId: p.id, capId: a.capId, text: `${cap.name} added ${added.length} views`, newEntries: added.map((n) => n.label), kind: "added" });
      // work items that were paused by a deactivation come back
      for (const w of p.workItems) if (w.capId === a.capId && w.substate === "capability inactive") {
        w.status = "assigned";
        w.substate = undefined;
      }
      audit(s, "capability.activated", `${cap.name} ${inst?.version ?? ""}`, p.id);
      toast(s, `${cap.name} is active in ${p.name}. Composition v${p.composition}.`);
      break;
    }
    case "cap-deactivate": {
      const p = P(s, a.projectId)!;
      const cap = capById(a.capId);
      const ac = p.capabilities.find((c) => c.capId === a.capId);
      if (!ac) break;
      ac.status = "suspended";
      p.composition++;
      // every entry the capability put in the menu leaves it, including "bind one" prompts
      const views = cap.nav.length;
      p.history.unshift({ version: p.composition, text: `${cap.name} deactivated: ${views} views left the menu, nothing deleted`, by: personById(s.persona).name, when: "just now" });
      // agents suspended (not deleted) where no other project uses them actively
      for (const ag0 of s.agents.filter((x) => x.capId === a.capId)) {
        p.agentIds = p.agentIds.filter((id) => id !== ag0.id);
        ag0.projectIds = ag0.projectIds.filter((id) => id !== p.id);
        if (!ag0.projectIds.length) ag0.status = "suspended";
      }
      // open work goes to the owner's attention for reassignment
      const open = p.workItems.filter((w) => w.capId === a.capId && !["done", "cancelled", "failed"].includes(w.status));
      for (const w of open) {
        w.status = "waiting";
        w.substate = "capability inactive";
      }
      if (open.length) {
        s.attention.unshift({ id: `at${++s.seq}`, kind: "review", projectId: p.id, title: `${open.length} open ${cap.short.toLowerCase()} work items need a decision`, sub: `${p.name} · ${cap.name} was deactivated · reassign or cancel`, blocks: open.length, consequence: 1, reversible: "yes", external: false, age: "now", requestedBy: person(s.persona), status: "open", assigneeId: p.ownerId, options: ["Reassign to me", "Cancel them", "Keep waiting for reactivation"] });
      }
      // running steps of that capability pause and are kept
      for (const o of p.objectives) for (const st of o.steps) if (st.capId === a.capId && (st.status === "running" || st.status === "approved")) {
        st.status = "paused";
        st.activity.push({ t: clock(), kind: "note", text: `Paused and kept: ${cap.name} was deactivated` });
      }
      for (const r of s.runs) if (r.projectId === p.id && r.status === "running" && s.agents.find((x) => x.id === r.agentId)?.capId === a.capId) r.status = "paused";
      s.notices = s.notices.filter((n) => !(n.projectId === p.id && n.capId === a.capId));
      s.notices.unshift({ id: `nt${++s.seq}`, projectId: p.id, capId: a.capId, text: `${cap.name} was deactivated. ${views} views left this menu; nothing was deleted.`, newEntries: [], kind: "removed" });
      audit(s, "capability.deactivated", cap.name, p.id);
      toast(s, `${cap.name} deactivated. Artifacts, decisions and audit stay.`, "info", { label: "Undo", action: { type: "cap-activate", projectId: p.id, capId: a.capId, granted: ac.granted, bind: [], sponsors: {} } as unknown as never });
      break;
    }
    case "cap-request-install": {
      const cap = capById(a.capId);
      const p = P(s, a.projectId)!;
      if (s.installRequests.some((r) => r.capId === a.capId && r.status === "pending")) {
        toast(s, `${cap.name} is already requested`, "info");
        break;
      }
      const id = `ir${++s.seq}`;
      s.installRequests.unshift({ id, capId: a.capId, projectId: a.projectId, requestedBy: s.persona, reason: a.reason, status: "pending", at: "now" });
      s.attention.unshift({ id: `at${++s.seq}`, kind: "install", projectId: a.projectId, requestId: id, title: `Install ${cap.name}`, sub: `${p.name} · asked by ${personById(s.persona).name} · waits for a workspace admin`, blocks: 0, consequence: 1, reversible: "yes", external: cap.egress.length > 0, age: "now", requestedBy: person(s.persona), status: "open", assigneeId: "tr" });
      audit(s, "capability.install_requested", cap.name, a.projectId);
      toast(s, `Install request sent to Tomás Reyes, workspace admin`);
      break;
    }
    case "cap-install": {
      const cap = capById(a.capId);
      const list = (s.installs[s.workspaceId] ??= []);
      if (!list.some((i) => i.capId === a.capId)) list.push({ capId: a.capId, version: cap.latest, installedBy: s.persona, installedAt: "just now", consented: cap.permissions.filter((x) => !x.neverByDefault).map((x) => x.id) });
      const req = s.installRequests.find((r) => r.id === a.requestId || (r.capId === a.capId && r.status === "pending"));
      if (req) req.status = "approved";
      s.attention.forEach((x) => x.kind === "install" && x.requestId === req?.id && (x.status = "approved", x.outcome = "Installed"));
      audit(s, "capability.installed", `${cap.name} ${cap.latest}`);
      s.notifications.unshift({ id: `n${++s.seq}`, text: `${cap.name} ${cap.latest} was installed. Activate it in a project to use it.`, projectId: req?.projectId, at: "now" });
      toast(s, `${cap.name} installed in the workspace. A project owner activates it next.`);
      break;
    }
    case "cap-decline": {
      const req = s.installRequests.find((r) => r.id === a.requestId);
      if (req) req.status = "declined";
      s.attention.forEach((x) => x.requestId === a.requestId && (x.status = "rejected", x.outcome = "Declined"));
      toast(s, "Install request declined", "info");
      break;
    }
    case "cap-upgrade": {
      const cap = capById(a.capId);
      const inst = s.installs[s.workspaceId]?.find((i) => i.capId === a.capId);
      if (inst) inst.version = cap.latest;
      for (const p of s.projects.filter((x) => x.workspaceId === s.workspaceId)) {
        const ac = p.capabilities.find((c) => c.capId === a.capId);
        if (!ac) continue;
        ac.version = cap.latest;
        p.composition++;
        p.history.unshift({ version: p.composition, text: `${cap.name} upgraded to ${cap.latest} after re-consent`, by: personById(s.persona).name, when: "just now" });
        s.notices.unshift({ id: `nt${++s.seq}`, projectId: p.id, capId: a.capId, text: `${cap.name} was upgraded to ${cap.latest}`, newEntries: [], kind: "upgraded" });
      }
      s.notifications = s.notifications.filter((n) => !n.text.includes(`${cap.name} 2.4`));
      audit(s, "capability.upgraded", `${cap.name} ${cap.latest}`);
      toast(s, `${cap.name} ${cap.latest} consented and rolled out`);
      break;
    }
    case "view-hide": {
      const p = P(s, a.projectId)!;
      p.hiddenViews = a.hidden ? [...p.hiddenViews, a.key] : p.hiddenViews.filter((k) => k !== a.key);
      toast(s, a.hidden ? "View hidden. Find it again under Ask or jump." : "View shown again", "info", a.hidden ? { label: "Undo", action: { type: "view-hide", projectId: a.projectId, key: a.key, hidden: false } as unknown as never } : undefined);
      break;
    }
    case "pin": {
      const p = P(s, a.projectId)!;
      const has = p.pinned.some((x) => x.route === a.route);
      p.pinned = has ? p.pinned.filter((x) => x.route !== a.route) : [...p.pinned, { label: a.label, route: a.route }];
      toast(s, has ? `Unpinned ${a.label}` : `Pinned ${a.label}`, "info");
      break;
    }
    case "resource-bind": {
      const p = P(s, a.projectId)!;
      p.resources.push(a.resource);
      p.composition++;
      p.history.unshift({ version: p.composition, text: `Bound ${a.resource.kind.replace("-", " ")}: ${a.resource.name}`, by: personById(s.persona).name, when: "just now" });
      const newly = p.capabilities.filter((c) => c.status === "active").flatMap((c) => capById(c.capId).nav.filter((n) => n.whenResource === a.resource.kind).map((n) => ({ cap: c.capId, n })));
      if (newly.length) {
        s.newEntries[p.id] = [...(s.newEntries[p.id] ?? []), ...newly.map((x) => `${x.cap}.${x.n.id}`)];
        s.notices.unshift({ id: `nt${++s.seq}`, projectId: p.id, capId: newly[0].cap, text: `Binding ${a.resource.name} added ${newly.length} view${newly.length === 1 ? "" : "s"}: ${newly.map((x) => x.n.label).join(", ")}`, newEntries: newly.map((x) => x.n.label), kind: "added" });
      }
      audit(s, "resource.bound", a.resource.name, p.id);
      toast(s, `Bound ${a.resource.name}`);
      break;
    }

    // ---- workbench
    case "objective-create": {
      const p = P(s, a.projectId)!;
      const code = `O-${p.objectives.length + 1}`;
      const o = draftObjective(a.text, p, s.installs[p.workspaceId] ?? [], s.persona, a.id, code);
      p.objectives.push(o);
      audit(s, "objective.drafted", `${code} ${o.title}`, p.id);
      break;
    }
    case "objective-answer": {
      const o = O(P(s, a.projectId), a.objectiveId)!;
      if (o.question) {
        o.question.answer = a.option;
        say(o, person(s.persona), o.question.options[a.option], "answer · recorded as a decision");
        const p = P(s, a.projectId)!;
        p.decisions.unshift({ id: `D-${20 + p.decisions.length + 1}`, text: `${o.question.text.replace(/\?$/, "")}: ${o.question.options[a.option]}`, by: personById(s.persona).name, note: "answered in the Workbench", date: "today" });
      }
      break;
    }
    case "criterion": {
      const o = O(P(s, a.projectId), a.objectiveId)!;
      const c = o.criteria.find((x) => x.id === a.criterionId);
      if (c) c.state = a.op === "accept" ? "open" : a.op === "remove" ? "removed" : "open";
      break;
    }
    case "criterion-add": {
      const o = O(P(s, a.projectId), a.objectiveId)!;
      o.criteria.push({ id: `c${o.criteria.length + 1}`, text: a.text, kind: /\d/.test(a.text) ? "measurable" : "qualitative", state: "open" });
      break;
    }
    case "context-toggle": {
      const o = O(P(s, a.projectId), a.objectiveId)!;
      const c = o.context.find((x) => x.id === a.itemId);
      if (c) {
        c.included = !c.included;
        c.removedNote = c.included ? undefined : "you removed it";
        say(o, person(s.persona), `${c.included ? "Include" : "Leave out"} ${c.label}.`, `context edit · 1 item ${c.included ? "added" : "removed"}`);
      }
      break;
    }
    case "context-add": {
      const o = O(P(s, a.projectId), a.objectiveId)!;
      o.context.push({ id: `xc${++s.seq}`, label: a.label, meta: a.meta, capId: a.capId, included: true });
      say(o, person(s.persona), `Include ${a.label}.`, "context edit · 1 item added");
      break;
    }
    case "plan-generate": {
      const p = P(s, a.projectId)!;
      const o = O(p, a.objectiveId)!;
      o.criteria.forEach((c) => c.state === "proposed" && (c.state = "open"));
      const plan = generatePlan(o, p, s.agents);
      Object.assign(o, plan);
      reach(o, "plan");
      const [lo, hi] = sum(o.steps);
      say(o, { kind: "workbench" }, `Plan v1 is ready: ${o.steps.length} steps in ${o.phases.length} ${o.phases.length === 1 ? "phase" : "phases"}, estimated $${lo} to $${hi}. ${o.steps.filter((x) => x.approval).length ? `${o.steps.filter((x) => x.approval).length} step${o.steps.filter((x) => x.approval).length === 1 ? "" : "s"} will ask for approval at run time.` : "No step needs approval at run time."}`, "plan v1");
      say(o, ag("pc"), "No gaps found. Every step has acceptance criteria and an evaluator that did not write it.");
      refresh(o);
      audit(s, "plan.proposed", `${o.code} plan v1`, p.id);
      break;
    }
    case "plan-edit": {
      const p = P(s, a.projectId)!;
      const o = O(p, a.objectiveId)!;
      const st = o.steps.find((x) => x.id === a.stepId)!;
      Object.assign(st, a.patch);
      st.newInVersion = (o.planVersions.at(-1)?.version ?? 0) + 1;
      if (st.status === "approved") st.status = "proposed";
      const [lo, hi] = sum(o.steps);
      const v = newVersion(o, `${o.steps.length} steps, est. $${lo} to $${hi}`, a.note);
      say(o, { kind: "workbench" }, `Plan v${v}: ${a.note}.`, `plan edit · diff v${v - 1} to v${v}`);
      refresh(o);
      break;
    }
    case "plan-remove-step": {
      const o = O(P(s, a.projectId), a.objectiveId)!;
      const st = o.steps.find((x) => x.id === a.stepId)!;
      o.steps = o.steps.filter((x) => x.id !== a.stepId);
      o.steps.forEach((x) => (x.dependsOn = x.dependsOn.filter((d) => d !== a.stepId)));
      const [lo, hi] = sum(o.steps);
      const v = newVersion(o, `${o.steps.length} steps, est. $${lo} to $${hi}`, `Removed step ${st.n}, ${st.title}`);
      say(o, { kind: "workbench" }, `Plan v${v}: removed step ${st.n}. Nothing depended on it that is not also removed.`, "plan edit");
      refresh(o);
      break;
    }
    case "plan-approve": {
      const p = P(s, a.projectId)!;
      const o = O(p, a.objectiveId)!;
      const chosen = o.steps.filter((x) => a.stepIds.includes(x.id) && x.status === "proposed");
      chosen.forEach((x) => (x.status = "approved"));
      const lo = chosen.reduce((n, x) => n + x.estimate[0], 0);
      const hi = chosen.reduce((n, x) => n + x.estimate[1], 0);
      p.budget.reserved += hi;
      say(o, person(s.persona), `Approve ${chosen.length === 1 ? `step ${chosen[0].n}` : `${chosen.length} steps`}.`, `partial approval · ${chosen.length} of ${o.steps.length} · $${lo} to $${hi}`);
      reach(o, "run");
      for (const st of chosen) {
        const exists = p.workItems.some((w) => w.objectiveId === o.id && w.source.endsWith(`step ${st.n}`));
        if (!exists && st.assignee) {
          p.workItems.push({
            id: `w${++s.seq}`, code: `W-${s.seq}`, title: st.title, objectiveId: o.id, status: "assigned", assignee: st.assignee, type: st.workType, capId: st.capId,
            location: st.location.kind === "local" ? "local" : "cloud", cost: `est $${st.estimate[1]}`, criteria: o.criteria.slice(0, 2).map((c) => ({ text: c.text, met: false })),
            source: `Plan v${o.planVersions.at(-1)?.version ?? 1}, step ${st.n}`, dependsOn: [], runIds: [], produced: [], people: [{ ref: st.assignee, role: "assignee" }],
          });
        }
      }
      audit(s, "plan.approved", `${o.code} plan v${o.planVersions.at(-1)?.version ?? 1}, ${chosen.length} of ${o.steps.length} steps`, p.id);
      refresh(o);
      toast(s, `Approved ${chosen.length} step${chosen.length === 1 ? "" : "s"}. $${lo} to $${hi} committed.`);
      break;
    }
    case "plan-reject": {
      const p = P(s, a.projectId)!;
      const o = O(p, a.objectiveId)!;
      say(o, person(s.persona), `Reject plan v${o.planVersions.at(-1)?.version}: ${a.reason}`, "plan rejected");
      const v = newVersion(o, `Replanning after rejection`, `Rejected: ${a.reason}`);
      say(o, { kind: "workbench" }, `Understood. Plan v${v - 1} is rejected and kept in history. I replanned with your reason: steps that touched the rejected part are dashed again, approved steps are untouched.`, `plan v${v}`);
      o.steps.forEach((x) => x.status === "proposed" && (x.newInVersion = v));
      audit(s, "plan.rejected", `${o.code}: ${a.reason}`, p.id);
      refresh(o);
      toast(s, `Plan rejected with your reason. Plan v${v} drafted.`, "info");
      break;
    }
    case "stage-advance": {
      const o = O(P(s, a.projectId), a.objectiveId)!;
      reach(o, a.stage);
      refresh(o);
      break;
    }
    case "step-control": {
      const p = P(s, a.projectId)!;
      const o = O(p, a.objectiveId)!;
      const st = o.steps.find((x) => x.id === a.stepId)!;
      const run = runForStep(s, p.id, o.id, st.id);
      if (a.op === "pause") {
        st.status = "paused";
        if (run) run.status = "paused";
        st.activity.push({ t: clock(), kind: "note", text: "Paused after the current tool call" });
        toast(s, `Paused step ${st.n}. It finishes the current tool call, then stops.`, "info");
      } else if (a.op === "resume") {
        st.status = "running";
        if (run) run.status = "running";
        st.activity.push({ t: clock(), kind: "note", text: "Resumed from the last checkpoint" });
      } else if (a.op === "cancel") {
        st.status = "skipped";
        if (run) run.status = "failed";
        st.activity.push({ t: clock(), kind: "note", text: "Cancelled. The draft so far is kept on the work item." });
        toast(s, `Cancelled step ${st.n}. Its draft is kept.`, "info");
      } else if (a.op === "takeover") {
        const wi = p.workItems.find((w) => w.objectiveId === o.id && w.source.endsWith(`step ${st.n}`));
        st.assignee = person(s.persona);
        st.status = "paused";
        if (run) run.status = "paused";
        if (wi) {
          wi.assignee = person(s.persona);
          wi.status = "in_progress";
        }
        st.activity.push({ t: clock(), kind: "note", text: `${personById(s.persona).name} took over. The agent's draft is attached to the work item.` });
        toast(s, `You took over step ${st.n}. The agent's draft is attached.`);
      } else if (a.op === "move-local" || a.op === "move-cloud") {
        const dev = s.companions.find((c) => c.owner === s.persona);
        st.location = a.op === "move-local" ? local(dev?.name ?? "your computer") : cloud("eu-1");
        if (run) run.location = st.location;
        st.activity.push({ t: clock(), kind: "move", text: a.op === "move-local" ? `Moved to ${dev?.name}; resumes from the last checkpoint` : "Moved to a cloud sandbox; resumes from the last checkpoint" });
        audit(s, "run.moved", `${st.title} to ${a.op === "move-local" ? dev?.name : "cloud"}`, p.id);
        toast(s, a.op === "move-local" ? `Step ${st.n} moves to ${dev?.name}` : `Step ${st.n} moves to the cloud`);
      }
      refresh(o);
      break;
    }
    case "approval": {
      const it = s.attention.find((x) => x.id === a.id);
      if (!it) break;
      const p = P(s, it.projectId);
      const o = it.objectiveId ? O(p, it.objectiveId) : undefined;
      const st = o && it.stepId ? o.steps.find((x) => x.id === it.stepId) : undefined;
      if (a.decision === "approve" || a.decision === "edits") {
        it.status = "approved";
        const edit = a.decision === "edits" && it.card?.editable ? ` with ${it.card.editable.label.toLowerCase()} ${it.card.editable.options[a.option ?? it.card.editable.chosen]}` : "";
        it.outcome = `Approved${edit}`;
        if (st) {
          st.status = "running";
          st.activity.push({ t: clock(), kind: "approval", text: `${personById(s.persona).name} approved${edit}` });
          const run = runForStep(s, p!.id, o!.id, st.id);
          if (run) run.status = "running";
          if (!run) startRun(s, p!, o!, st);
          if (o!.stage !== "run") reach(o!, "run");
          say(o!, person(s.persona), `Approved: ${it.title}${edit}.`, "approval · recorded in audit");
          const wi = p!.workItems.find((w) => w.objectiveId === o!.id && (w.source.endsWith(`step ${st.n}`) || w.title.startsWith(it.title.slice(0, 12))));
          if (wi) {
            wi.status = "in_progress";
            wi.substate = undefined;
          }
        }
        if (it.lowRisk) p?.workItems.forEach((w) => w.code === "W-207" && (w.status = "done"));
        for (const w of p?.workflows ?? []) for (const ws of w.steps) if (ws.kind === "approval" && ws.state === "waiting" && it.title.includes("dependency")) {
          ws.state = "done";
          w.status = "idle";
          if (w.runs[0]) w.runs[0] = { ...w.runs[0], state: "completed", note: "approved" };
        }
        audit(s, "approval.granted", `${it.title}${edit}`, it.projectId);
        toast(s, `Approved. ${agentName(s, it.requestedBy)} continues now.`, "ok", { label: "Undo", action: { type: "approval-undo", id: it.id } as unknown as never });
      } else if (a.decision === "reject") {
        it.status = "rejected";
        it.outcome = `Rejected: ${a.reason}`;
        if (st) {
          st.status = "paused";
          st.activity.push({ t: clock(), kind: "approval", text: `Rejected by ${personById(s.persona).name}: ${a.reason}` });
          say(o!, person(s.persona), `Rejected: ${it.title}. ${a.reason}`, "approval rejected");
          say(o!, { kind: "workbench" }, `Step ${st.n} is paused and kept. I will not retry without a new approval. You can redirect it or edit the plan.`);
        }
        audit(s, "approval.rejected", `${it.title}: ${a.reason}`, it.projectId);
        toast(s, "Rejected with your reason. Nothing was sent.", "info");
      } else if (a.decision === "delegate" && a.toAgent) {
        // UQ-05: only reversible, internal, low-cost approvals may go to an agent, under a policy, with audit.
        const agent = s.agents.find((x) => x.id === a.toAgent);
        if (!agent || !canDelegateToAgent(it)) return prev;
        it.status = "delegated";
        it.outcome = `Delegated to ${agent.name} under P-05, on behalf of ${personById(s.persona).name}`;
        audit(s, "approval.delegated_to_agent", `${it.title} to ${agent.name} under P-05, on behalf of ${personById(s.persona).name}`, it.projectId);
        toast(s, `${agent.name} decides this one under P-05. The audit log records it in your name.`, "info");
      } else if (a.decision === "delegate") {
        it.status = "delegated";
        it.assigneeId = a.to ?? "lf";
        it.outcome = `Delegated to ${personById(a.to ?? "lf").name}`;
        audit(s, "approval.delegated", `${it.title} to ${personById(a.to ?? "lf").name}`, it.projectId);
        toast(s, `Moved to ${personById(a.to ?? "lf").name}'s queue with your note`, "info");
      } else if (a.decision === "snooze") {
        it.status = "snoozed";
        toast(s, "Snoozed until tomorrow 09:00", "info");
      }
      if (o) refresh(o);
      break;
    }
    case "approval-batch": {
      for (const id of a.ids) {
        const it = s.attention.find((x) => x.id === id);
        if (it && it.lowRisk) {
          it.status = "approved";
          it.outcome = "Approved in a batch";
        }
      }
      const p = P(s, "ledger");
      p?.workItems.forEach((w) => w.code === "W-207" && (w.status = "done"));
      p?.workflows.forEach((w) => w.steps.forEach((ws) => ws.kind === "approval" && ws.state === "waiting" && ((ws.state = "done"), (w.status = "idle"))));
      audit(s, "approval.batch", `${a.ids.length} reversible, internal, low-cost items`);
      toast(s, `Approved ${a.ids.length === 1 ? "the batch" : `${a.ids.length} batches`}. Each item is recorded in audit.`);
      break;
    }
    case "answer": {
      const it = s.attention.find((x) => x.id === a.id);
      if (!it) break;
      it.status = "answered";
      it.outcome = it.options?.[a.option];
      const p = P(s, it.projectId)!;
      p.decisions.unshift({ id: `D-${p.decisions.length + 4}`, text: `${it.title.replace(/\?$/, "")}: ${it.options?.[a.option]}`, by: personById(s.persona).name, note: "answered in My Attention", date: "today" });
      const o = it.objectiveId ? O(p, it.objectiveId) : undefined;
      if (o?.question) o.question.answer = a.option;
      if (o) say(o, person(s.persona), `${it.options?.[a.option]}`, "answer · recorded as a decision");
      p.workItems.forEach((w) => w.substate === "question" && ((w.status = "done"), (w.substate = undefined)));
      audit(s, "decision.recorded", it.title, p.id);
      toast(s, "Answer recorded as a decision. The scouts pick it up on the next step.");
      break;
    }
    case "review-decide": {
      const it = s.attention.find((x) => x.id === a.id);
      if (!it) break;
      it.status = "resolved";
      it.outcome = it.options?.[a.option];
      const p = P(s, it.projectId)!;
      if (it.title.startsWith("Dispute")) {
        p.workItems.forEach((w) => w.code === "W-206" && ((w.substate = a.option === 0 ? "fix requested" : a.option === 1 ? "accepted" : "needs evidence"), (w.status = a.option === 1 ? "done" : "assigned")));
        toast(s, a.option === 0 ? "Sided with the critic. A fix request went to the Developer team; the label calibrates the critic." : a.option === 1 ? "Sided with the author. The label calibrates the critic." : "Asked both sides for more evidence", "info");
      } else if (it.title.includes("work items need a decision")) {
        for (const w of p.workItems.filter((x) => x.substate === "capability inactive")) {
          if (a.option === 0) {
            w.assignee = person(s.persona);
            w.status = "assigned";
            w.substate = undefined;
          } else if (a.option === 1) {
            w.status = "cancelled";
            w.substate = undefined;
          }
        }
        toast(s, a.option === 0 ? "Reassigned to you" : a.option === 1 ? "Cancelled. They stay in history." : "They wait for reactivation", "info");
      }
      audit(s, "review.decided", `${it.title}: ${it.outcome}`, p.id);
      break;
    }
    case "finding": {
      const p = P(s, a.projectId)!;
      const o = O(p, a.objectiveId)!;
      const f = o.findings.find((x) => x.id === a.findingId)!;
      if (a.op === "fix") {
        f.status = "fixing";
        f.note = "Fix requested; author is revising";
        const author = o.steps.find((x) => x.produces === f.artifactId)?.assignee ?? ag("dv");
        p.workItems.push({ id: `w${++s.seq}`, code: `W-${s.seq}`, title: `Fix ${f.id}: ${f.title}`, objectiveId: o.id, status: "in_progress", substate: "fix", assignee: author, type: "core.task", capId: "core", location: "cloud", cost: "est $6", criteria: [{ text: f.remediation, met: false }], source: `Finding ${f.id}`, sourceRef: f.id, dependsOn: [], runIds: [], produced: [], people: [{ ref: author, role: "assignee" }, { ref: f.evaluator, role: "re-checks" }] });
        say(o, person(s.persona), `Fix ${f.id}.`, "finding · fix requested");
        toast(s, `Fix requested for ${f.id}. ${agentName(s, f.evaluator)} re-checks the new version.`);
      } else {
        f.status = a.op as Finding["status"];
        f.note = a.reason;
        say(o, person(s.persona), `${a.op === "accepted-risk" ? "Accept the risk on" : a.op === "dismissed" ? "Dismiss" : a.op === "escalated" ? "Escalate" : a.op === "rebutted" ? "Rebut" : "Update"} ${f.id}${a.reason ? `: ${a.reason}` : ""}.`, `finding · ${a.op}`);
        if (a.op === "accepted-risk") p.decisions.unshift({ id: `D-${p.decisions.length + 21}`, text: `Accept the risk in ${f.id}: ${f.title}`, by: personById(s.persona).name, note: a.reason ?? "", date: "today" });
        if (a.op === "rebutted") {
          f.status = "rebutted";
          say(o, f.evaluator, `Read the rebuttal on ${f.id}. I hold my position; it goes to the accountable person with both arguments.`);
        }
        toast(s, `${f.id} ${a.op.replace("-", " ")}`, "info");
      }
      s.attention.forEach((x) => x.findingId === f.id && x.status === "open" && a.op !== "rebutted" && (x.status = "resolved"));
      audit(s, `finding.${a.op}`, `${f.id} ${f.title}`, p.id);
      refresh(o);
      break;
    }
    case "finding-add": {
      const o = O(P(s, a.projectId), a.objectiveId)!;
      const n = 34 + o.findings.length;
      o.findings.push({ id: `F-${n}`, severity: a.severity, title: a.text, evaluator: person(s.persona), independence: "human reviewer", where: "deliverable", evidence: a.text, remediation: "Author proposes a fix", status: "open", blocking: a.severity === "high" || a.severity === "critical" });
      toast(s, `Finding F-${n} added`);
      refresh(o);
      break;
    }
    case "deliver": {
      const p = P(s, a.projectId)!;
      const o = O(p, a.objectiveId)!;
      if (a.accept) {
        o.accepted = true;
        o.criteria.forEach((c) => c.state === "open" && c.kind === "measurable" && (c.state = "met"));
        for (const id of o.deliverableIds) {
          const art = p.artifacts.find((x) => x.id === id);
          if (art) {
            art.status = "accepted";
            art.versions[0] = { ...art.versions[0], status: "accepted" };
            art.provenance.push({ who: person(s.persona), text: `${personById(s.persona).name} accepted v${art.version}` });
          }
        }
        o.proposals.push(...(o.pendingProposals ?? []));
        o.pendingProposals = [];
        reach(o, "learn");
        say(o, person(s.persona), "Accept the deliverables.", "deliverable accepted");
        say(o, ag("ku"), `Proposed ${o.proposals.filter((x) => x.status === "proposed").length} updates for project knowledge and the decision log. Nothing is saved until you accept.`);
        audit(s, "deliverable.accepted", o.code, p.id);
        toast(s, "Accepted. The knowledge updater proposed what to keep.");
      } else {
        say(o, person(s.persona), `Reject and replan: ${a.reason}`, "deliverable rejected");
        reach(o, "plan");
        o.stage = "plan";
        const v = newVersion(o, "Replan after rejected deliverable", `Rejected deliverable: ${a.reason}`);
        say(o, { kind: "workbench" }, `Plan v${v} keeps every finished step and adds a revision step for your reason.`);
        const last = o.steps.at(-1)!;
        o.steps.push({ ...structuredClone(last), id: `s${o.steps.length + 1}`, n: o.steps.length + 1, title: `Revise: ${a.reason}`, status: "proposed", spent: 0, progress: 0, activity: [], newInVersion: v, approval: undefined, script: ["read|Read the rejection reason and the findings", "artifact|Revised deliverable saved"], dependsOn: [] });
        toast(s, "Rejected with your reason. A revision step was proposed.", "info");
      }
      refresh(o);
      break;
    }
    case "proposal": {
      const p = P(s, a.projectId)!;
      const o = O(p, a.objectiveId)!;
      const pr = o.proposals.find((x) => x.id === a.proposalId)!;
      pr.status = a.accept ? "accepted" : "dismissed";
      if (a.text) pr.text = a.text;
      if (a.accept) {
        if (pr.kind === "knowledge") p.knowledge.unshift({ id: `k${++s.seq}`, text: pr.text, source: `${o.code}, ${pr.source}`, acceptedBy: personById(s.persona).name });
        else p.decisions.unshift({ id: pr.text.match(/^D-\d+/)?.[0] ?? `D-${p.decisions.length + 21}`, text: pr.text.replace(/^D-\d+\s*/, ""), by: personById(s.persona).name, note: `from ${o.code}`, date: "today" });
      }
      if (!o.proposals.some((x) => x.status === "proposed")) {
        o.completed = true;
        say(o, { kind: "workbench" }, `${o.code} is complete. Accepted knowledge now reaches agents' context with its provenance.`, "objective complete");
      }
      audit(s, a.accept ? "memory.accepted" : "memory.rejected", pr.text.slice(0, 60), p.id);
      refresh(o);
      break;
    }
    case "message": {
      const p = P(s, a.projectId)!;
      const o = O(p, a.objectiveId)!;
      say(o, person(s.persona), a.text);
      const t = a.text.toLowerCase();
      const running = o.steps.find((x) => x.status === "running");
      if (/pause|stop|hold/.test(t) && running) {
        running.status = "paused";
        say(o, { kind: "workbench" }, `Paused step ${running.n} after its current tool call. Say resume when you want it back.`, "run control");
      } else if (/resume|continue|go on/.test(t)) {
        const paused = o.steps.find((x) => x.status === "paused");
        if (paused) {
          paused.status = "running";
          say(o, { kind: "workbench" }, `Resumed step ${paused.n} from its last checkpoint.`, "run control");
        } else say(o, { kind: "workbench" }, "Nothing is paused right now.");
      } else if (/cheaper|cost|budget/.test(t) && o.steps.some((x) => x.status === "proposed")) {
        const st = o.steps.filter((x) => x.status === "proposed").sort((x, y) => y.estimate[1] - x.estimate[1])[0];
        st.estimate = [Math.round(st.estimate[0] * 0.7), Math.round(st.estimate[1] * 0.7)];
        st.newInVersion = (o.planVersions.at(-1)?.version ?? 0) + 1;
        const [lo, hi] = sum(o.steps);
        const v = newVersion(o, `${o.steps.length} steps, est. $${lo} to $${hi}`, `Step ${st.n} uses the medium model`);
        say(o, { kind: "workbench" }, `Plan v${v}: step ${st.n} now uses A-medium, about 30% cheaper. The estimate is $${lo} to $${hi}. The plan critic says quality risk is low for this work type.`, `plan v${v}`);
      } else if (/local|my (mac|laptop|computer)/.test(t)) {
        const st = o.steps.find((x) => x.status === "proposed" || x.status === "approved" || x.status === "paused");
        if (st) {
          const dev = s.companions.find((c) => c.owner === s.persona);
          st.location = local(dev?.name ?? "your computer");
          st.newInVersion = (o.planVersions.at(-1)?.version ?? 0) + 1;
          const v = newVersion(o, o.planVersions.at(-1)?.summary ?? "", `Step ${st.n} runs on ${dev?.name}`);
          say(o, { kind: "workbench" }, `Plan v${v}: step ${st.n} will run on ${dev?.name} through the companion, which is online.`, `plan v${v}`);
        } else say(o, { kind: "workbench" }, "No step is waiting that could move. A running step can move once it is paused.");
      } else if (/why|status|where|what/.test(t)) {
        const done = o.steps.filter((x) => x.status === "done").length;
        const waiting = o.steps.filter((x) => x.status === "waiting");
        say(o, { kind: "workbench" }, `${o.code} is at ${o.stage}. ${done} of ${o.steps.length} steps are done${running ? `; ${agentName(s, running.assignee)} is on step ${running.n}` : ""}${waiting.length ? `; step ${waiting[0].n} waits for your approval` : ""}. Spend so far $${o.steps.reduce((n, x) => n + x.spent, 0).toFixed(2)}.`);
      } else {
        say(o, { kind: "workbench" }, "Noted. I added this to the objective's instructions, so it applies from the next step. Anything that changes the plan will come back as a new version for you to approve.", "instruction added");
      }
      break;
    }

    // ---- work, agents, automations
    case "work-update": {
      const p = P(s, a.projectId)!;
      const w = p.workItems.find((x) => x.id === a.itemId)!;
      Object.assign(w, a.patch);
      if (a.patch.status) audit(s, "work.status", `${w.code} ${a.patch.status.replace("_", " ")}`, p.id);
      break;
    }
    case "work-create": {
      const p = P(s, a.projectId)!;
      p.workItems.unshift(a.item);
      audit(s, "work.created", `${a.item.code} ${a.item.title}`, p.id);
      toast(s, `${a.item.code} created`);
      break;
    }
    case "agent-create": {
      const d = newAgentDraft(a.id, a.description, s.persona);
      if (a.projectId) d.projectIds = [a.projectId];
      s.agents.push(d);
      audit(s, "agent.drafted", d.name);
      break;
    }
    case "agent-update": {
      const ag0 = s.agents.find((x) => x.id === a.id)!;
      const wasDraft = ag0.status === "draft";
      Object.assign(ag0, a.patch);
      if (a.patch.status === "active" && wasDraft) {
        ag0.version = "v1";
        for (const pid of ag0.projectIds) {
          const p = P(s, pid);
          if (p && !p.agentIds.includes(ag0.id)) p.agentIds.push(ag0.id);
        }
        toast(s, `${ag0.name} saved with you as sponsor. Its scorecard fills as its work is judged.`);
      } else if (a.patch.status === "suspended") toast(s, `${ag0.name} suspended. Nothing is deleted.`, "info");
      else if (a.patch.status === "active") toast(s, `${ag0.name} resumed`);
      else {
        const n = parseInt(ag0.version.replace("v", "")) || 1;
        ag0.version = `v${n + 1}`;
        toast(s, `${ag0.name} saved as ${ag0.version}`);
      }
      audit(s, "agent.updated", `${ag0.name} ${ag0.version}`);
      break;
    }
    case "agent-bind": {
      const ag0 = s.agents.find((x) => x.id === a.id)!;
      const p = P(s, a.projectId)!;
      if (a.bind) {
        if (!ag0.projectIds.includes(p.id)) ag0.projectIds.push(p.id);
        if (!p.agentIds.includes(ag0.id)) p.agentIds.push(ag0.id);
      } else {
        ag0.projectIds = ag0.projectIds.filter((x) => x !== p.id);
        p.agentIds = p.agentIds.filter((x) => x !== ag0.id);
      }
      toast(s, a.bind ? `${ag0.name} added to ${p.name} with read grants` : `${ag0.name} removed from ${p.name}`);
      break;
    }
    case "workflow": {
      const p = P(s, a.projectId)!;
      const w = p.workflows.find((x) => x.id === a.workflowId)!;
      if (a.op === "run") {
        w.steps.forEach((x, i) => (x.state = i === 0 ? "running" : "pending"));
        w.status = "running";
        const id = `WR-${++s.seq}`;
        w.runs.unshift({ id, state: "running", note: "started by you", cost: "$0.00" });
        w.currentRun = id;
        audit(s, "workflow.started", `${w.name} ${id}`, p.id);
        toast(s, `${w.name} started as ${id}`);
      } else if (a.op === "pause") {
        w.status = "paused";
        toast(s, `${w.name} paused. Triggers are ignored until you resume.`, "info");
      } else if (a.op === "resume") {
        w.status = "idle";
        toast(s, `${w.name} resumed`);
      } else if (a.op === "approve") {
        const st = w.steps.find((x) => x.state === "waiting");
        if (st) st.state = "done";
        w.status = "running";
        if (w.runs[0]) w.runs[0] = { ...w.runs[0], state: "running", note: "approved, continuing" };
        audit(s, "approval.granted", `${w.name}: ${st?.text}`, p.id);
        toast(s, "Approved. The workflow continues.");
      }
      break;
    }
    case "connector": {
      const c = s.connectors.find((x) => x.id === a.id)!;
      c.status = "connected";
      if (a.op === "reauth") c.desc = "Signed in again. Read sync resumed.";
      else c.desc = `${c.name} connected (simulated). Bind it from a project.`;
      audit(s, a.op === "reauth" ? "connector.reauthorized" : "connector.connected", c.name);
      toast(s, a.op === "reauth" ? `${c.name} signed in again (simulated)` : `${c.name} connected (simulated, no real sign-in)`);
      break;
    }
    case "policy-mode": {
      const pol = s.policies.find((x) => x.id === a.id)!;
      pol.mode = a.mode;
      audit(s, "policy.mode", `${pol.id} ${a.mode}`);
      toast(s, a.mode === "enforced" ? `${pol.id} is enforced now` : `${pol.id} back in shadow mode`);
      break;
    }
    case "budget-raise": {
      const p = P(s, a.projectId)!;
      p.budget.limit += a.amount;
      audit(s, "budget.raised", `${p.name} +$${a.amount}`, p.id);
      toast(s, `${p.name} limit raised by $${a.amount}`);
      break;
    }
    case "run-control": {
      const r = s.runs.find((x) => x.id === a.id)!;
      const p = P(s, r.projectId);
      const o = r.objectiveId ? O(p, r.objectiveId) : undefined;
      const st = o && r.stepId ? o.steps.find((x) => x.id === r.stepId) : undefined;
      if (a.op === "pause") {
        r.status = "paused";
        if (st) st.status = "paused";
        r.activity.push({ t: clock(), kind: "note", text: "Paused after the current tool call" });
        toast(s, `${r.id} paused`, "info");
      } else if (a.op === "resume") {
        r.status = "running";
        if (st) st.status = "running";
        r.activity.push({ t: clock(), kind: "note", text: "Resumed from the last checkpoint" });
      } else if (a.op === "cancel") {
        r.status = "failed";
        r.stepLabel = "cancelled";
        if (st) st.status = "skipped";
        r.activity.push({ t: clock(), kind: "note", text: "Cancelled. Artifacts and the trace are kept." });
        toast(s, `${r.id} cancelled. Its artifacts and trace are kept.`, "info");
      } else if (a.op === "redirect") {
        r.activity.push({ t: clock(), kind: "note", text: `Redirected: ${a.note}` });
        if (st) st.activity.push({ t: clock(), kind: "note", text: `Redirected: ${a.note}` });
        toast(s, "Redirect sent. It becomes part of the agent's instructions.");
      }
      break;
    }
    case "mcp-add": {
      s.mcpServers.push({ id: `m${++s.seq}`, name: a.name, url: a.url, tools: 3, mode: "read", projectIds: [a.projectId] });
      audit(s, "mcp.added", `${a.name} read only`, a.projectId);
      toast(s, `${a.name} added as a read-only MCP server (simulated, no connection made)`);
      break;
    }
    case "companion": {
      const c = s.companions.find((x) => x.id === a.id)!;
      c.online = a.online;
      if (!a.online) {
        for (const r of s.runs) if (r.location.kind === "local" && r.location.device === c.name && r.status === "running") {
          r.status = "paused";
          r.activity.push({ t: clock(), kind: "note", text: `${c.name} went offline. Paused; it never moves itself.` });
        }
        for (const p of s.projects) for (const o of p.objectives) for (const st of o.steps) if (st.status === "running" && st.location.kind === "local" && st.location.device === c.name) {
          st.status = "paused";
          st.activity.push({ t: clock(), kind: "note", text: `${c.name} went offline. Wait, or move it to the cloud.` });
        }
        toast(s, `${c.name} is offline. Local runs paused and wait for you.`, "warn");
      } else {
        toast(s, `${c.name} is online again`);
      }
      break;
    }
  }
  // approval undo is modelled as a special case: restore the item to open
  return s;
}

function undoAware(prev: State, a: Act | { type: "approval-undo"; id: string }): State {
  if (a.type === "approval-undo") {
    const s = structuredClone(prev);
    const it = s.attention.find((x) => x.id === a.id);
    if (it) {
      it.status = "open";
      it.outcome = undefined;
      const o = it.objectiveId ? O(P(s, it.projectId), it.objectiveId) : undefined;
      const st = o && it.stepId ? o.steps.find((x) => x.id === it.stepId) : undefined;
      if (st && st.status === "running") {
        st.status = "waiting";
        st.activity.push({ t: clock(), kind: "approval", text: "Approval undone before the action started" });
      }
      toast(s, "Undone. The action had not started.", "info");
    }
    return s;
  }
  return reducer(prev, a);
}

// ---------------------------------------------------------------- provider

interface StoreValue {
  state: State;
  dispatch: (a: Act | { type: "approval-undo"; id: string }) => void;
}

const StoreCtx = createContext<StoreValue | null>(null);
const KEY = "xccelera-prototype-state";

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(undoAware, undefined, initialState);
  const hydrated = useRef(false);

  // restore after mount so server and client render the same first frame
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as State;
        if (saved.v === STATE_VERSION) dispatch({ type: "hydrate", state: { ...saved, toasts: [] } });
      } else {
        const prefersLight = window.matchMedia?.("(prefers-color-scheme: light)").matches;
        if (prefersLight) dispatch({ type: "theme", theme: "light" });
      }
    } catch {
      /* storage may be unavailable in the hosted preview */
    }
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(KEY, JSON.stringify({ ...state, toasts: [] }));
      } catch {
        /* ignore */
      }
    }, 300);
    return () => window.clearTimeout(id);
  }, [state]);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);

  useEffect(() => {
    if (state.simSpeed === 0) return;
    const id = window.setInterval(() => dispatch({ type: "tick" }), state.simSpeed === 2 ? 900 : 2200);
    return () => window.clearInterval(id);
  }, [state.simSpeed]);

  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreCtx);
  if (!v) throw new Error("useStore outside StoreProvider");
  return v;
}

// ---------------------------------------------------------------- selectors

export const useProject = (id?: string) => {
  const { state } = useStore();
  return id ? state.projects.find((p) => p.id === id) : undefined;
};

export const workspaceProjects = (s: State) => s.projects.filter((p) => p.workspaceId === s.workspaceId);

export const openAttention = (s: State) =>
  s.attention
    .filter((a) => (a.status === "open") && (a.assigneeId === s.persona || (s.persona === "tr" && a.kind === "install") || (a.assigneeId === "nh" && s.persona === "nh")))
    .filter((a) => workspaceProjects(s).some((p) => p.id === a.projectId))
    .sort((x, y) => y.consequence - x.consequence || y.blocks - x.blocks);

export const blockingCount = (s: State) => openAttention(s).filter((a) => a.blocks > 0).length;

export const liveRuns = (s: State) => s.runs.filter((r) => (r.status === "running" || r.status === "waiting") && workspaceProjects(s).some((p) => p.id === r.projectId));

export function capsInstalled(s: State) {
  return s.installs[s.workspaceId] ?? [];
}

export function isActive(p: Project, capId: CapId) {
  return p.capabilities.some((c) => c.capId === capId && c.status === "active");
}

export const coreStatusLabel: Record<CoreStatus, string> = {
  draft: "Draft",
  ready: "Ready",
  assigned: "Assigned",
  in_progress: "In progress",
  waiting: "Waiting",
  in_review: "In review",
  done: "Done",
  cancelled: "Cancelled",
  failed: "Failed",
};

export { CAPABILITIES };
