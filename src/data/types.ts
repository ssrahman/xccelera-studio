/*
 * Domain model for the prototype. Names follow the Phase 2 architecture spec:
 * objective, plan, work item, workflow run, agent run, decision and artifact are separate concepts.
 */

export type ThemeMode = "dark" | "light";

/** Capability marker hue, used only as a line, a chip square or a graph edge. */
export type Marker = "software" | "research" | "design" | "data" | "legal" | "core";

/**
 * Capability ids come from manifests (Spec 12.3 `id`). The platform enumerates none of them, so a
 * capability nobody has written yet composes the same way as the ones in the sample catalog.
 */
export type CapId = string;

export type CapKind = "native" | "factory" | "connector-pack" | "runtime-adapter";

export type ResourceKind =
  | "source-collection"
  | "dataset"
  | "repository"
  | "environment"
  | "design-folder"
  | "deploy-target"
  | "document-folder"
  | "channel";

/**
 * A view id, unique only inside its capability (Spec 6.3 step 5: same-named entries from two
 * capabilities stay separate). Views are keyed as `capId.viewId` wherever the project stores them.
 */
export type ViewKind = string;

export interface NavContribution {
  id: ViewKind;
  label: string;
  /** Manifest order inside the group (Spec 6.2 `order`); entries without one follow, by title. */
  order?: number;
  /**
   * Data binding for the generic view (Spec 12.3 view contract). Artifact types listed here are
   * queried from the project's artifacts; otherwise the view shows the capability's own records.
   */
  artifactTypes?: string[];
  /** Entry is shown only when the project has a resource of this kind bound (Spec 6.3 `when`). */
  whenResource?: ResourceKind;
}

export interface CapPermission {
  id: string;
  plain: string;
  scope: string;
  consequential?: boolean;
  /** Not something the workspace consents to by default. */
  neverByDefault?: boolean;
}

export interface Capability {
  id: CapId;
  name: string;
  short: string;
  kind: CapKind;
  marker: Marker;
  packageId: string;
  publisher: string;
  verified: boolean;
  latest: string;
  summary: string;
  description: string;
  nav: NavContribution[];
  agentTemplates: string[];
  workTypes: string[];
  artifactTypes: string[];
  evaluators: { name: string; kind: "agent" | "deterministic" | "policy" }[];
  playbooks: string[];
  workflows: string[];
  policies: string[];
  inside: { pkg: string; version: string; shared?: boolean }[];
  permissions: CapPermission[];
  egress: string[];
  dependencies: { id: string; range: string; satisfied: boolean }[];
  entryPoints: string[];
  commands: string[];
  requires: { kind: ResourceKind; label: string }[];
  /** Words that make the composition engine propose this capability for an objective. */
  keywords: string[];
  estimate?: string;
  versions: { v: string; date: string; note: string; grows?: string[] }[];
  suggestedBudget?: number;
  /** The default playbook the planner instantiates (Spec 2.3 and 4.2 `playbooks`). */
  playbook?: Playbook;
}

/**
 * A playbook is a planner template (Q1, answered): criteria it proposes, the one question worth
 * asking before planning, and the steps it contributes. The planner holds no domain steps itself.
 */
export interface Playbook {
  criteria: { text: string; kind: "measurable" | "qualitative" }[];
  question?: Omit<ObjectiveQuestion, "answer">;
  steps: PlaybookStep[];
}

export interface PlaybookStep {
  /** 0 understand, 1 shape, 2 build and deliver. Plans order capabilities by their earliest phase. */
  phase: number;
  title: string;
  workType: string;
  /** Agent template ids in order of preference; "owner" means the objective's accountable person. */
  assignee: string[];
  assigneeNote?: string;
  /** Each evaluator as a preference list, like `assignee`. */
  evaluators?: string[][];
  evaluatorNote?: string;
  estimate: [number, number];
  risk?: "low" | "medium" | "high";
  location?: "cloud" | "policy";
  approval?: string;
  script: string[];
}

export interface WorkspaceInstall {
  capId: CapId;
  version: string;
  installedBy: string;
  installedAt: string;
  /** Workspace admin consented to these permission ids. */
  consented: string[];
}

export interface InstallRequest {
  id: string;
  capId: CapId;
  projectId: string;
  requestedBy: string;
  reason: string;
  status: "pending" | "approved" | "declined";
  at: string;
}

export interface Person {
  id: string;
  name: string;
  initials: string;
  hue: string;
  role: "Member" | "Workspace admin" | "Owner";
  email: string;
}

export type AgentKind = "agent" | "critic" | "team";

export interface PermissionRow {
  set: string;
  read: boolean | null;
  test: boolean | null;
  find: boolean | null;
  comment: boolean | null;
  write: boolean | null;
  note?: string;
}

export interface AgentRunRecord {
  id: string;
  title: string;
  projectId: string;
  outcome: "accepted" | "rejected" | "running" | "revised";
  when: string;
  cost: number;
}

export interface Agent {
  id: string;
  code: string;
  name: string;
  role: string;
  kind: AgentKind;
  capId: CapId | "workspace";
  template?: string;
  version: string;
  sponsorId: string;
  model: string;
  fallback: string;
  modelFamily: "A" | "B" | "C";
  projectIds: string[];
  accepted: string;
  costPerAccepted: number;
  members?: number;
  pattern?: string;
  instructions: string;
  tools: string[];
  skills: string[];
  context: string;
  limits: { perRun: number; minutes: number; delegation: boolean };
  location: "cloud only" | "local allowed" | "policy decides";
  mode: "autonomous" | "on behalf of a person";
  permissions: PermissionRow[];
  scorecard: { label: string; value: string; sub: string }[];
  runs: AgentRunRecord[];
  status: "active" | "suspended" | "draft";
  createdNote?: string;
}

export type ParticipantRef = { kind: "person"; id: string } | { kind: "agent"; id: string };

export type Stage = "express" | "plan" | "run" | "review" | "deliver" | "learn";
export const STAGES: Stage[] = ["express", "plan", "run", "review", "deliver", "learn"];

export type StepStatus = "proposed" | "approved" | "running" | "waiting" | "done" | "failed" | "paused" | "skipped";

export type Location = { kind: "cloud"; label: string } | { kind: "local"; device: string } | { kind: "policy" };

export interface ActivityLine {
  t: string;
  kind: "context" | "sandbox" | "read" | "tool" | "artifact" | "critic" | "note" | "move" | "approval" | "now";
  text: string;
  policy?: string;
}

export interface PlanStep {
  id: string;
  n: number;
  phase: number;
  title: string;
  workType: string;
  capId: CapId;
  assignee: ParticipantRef;
  assigneeNote?: string;
  evaluators: string[];
  evaluatorNote?: string;
  estimate: [number, number];
  risk?: "low" | "medium" | "high";
  location: Location;
  approval?: string;
  dependsOn: string[];
  status: StepStatus;
  spent: number;
  newInVersion?: number;
  note?: string;
  /** Scripted lines the simulator plays while the step runs. */
  script: string[];
  progress: number;
  activity: ActivityLine[];
  produces?: string;
  satisfies?: string;
}

export interface PlanVersion {
  version: number;
  summary: string;
  diffNote?: string;
  criticNote?: string;
}

export interface Criterion {
  id: string;
  text: string;
  kind: "measurable" | "qualitative";
  state: "proposed" | "open" | "met" | "removed";
  measure?: string;
  judge?: string;
}

export interface ContextItem {
  id: string;
  label: string;
  meta: string;
  capId?: CapId;
  included: boolean;
  removedNote?: string;
}

export interface Message {
  id: string;
  from: ParticipantRef | { kind: "workbench" };
  at: string;
  text: string;
  meta?: string;
  refs?: string[];
}

export type Severity = "critical" | "high" | "medium" | "low";

export interface Finding {
  id: string;
  severity: Severity;
  title: string;
  evaluator: ParticipantRef;
  independence: string;
  where: string;
  evidence: string;
  remediation: string;
  status: "open" | "fixing" | "rechecking" | "resolved" | "accepted-risk" | "dismissed" | "escalated" | "rebutted";
  blocking: boolean;
  artifactId?: string;
  note?: string;
}

export interface Proposal {
  id: string;
  kind: "knowledge" | "decision";
  text: string;
  source: string;
  status: "proposed" | "accepted" | "dismissed";
}

export interface ObjectiveQuestion {
  text: string;
  options: string[];
  suggested: number;
  reason: string;
  answer?: number;
}

export interface Objective {
  id: string;
  code: string;
  title: string;
  stage: Stage;
  /** Furthest stage reached; earlier stages stay viewable. */
  reached: Stage;
  status: string;
  accountableId: string;
  criteria: Criterion[];
  context: ContextItem[];
  question?: ObjectiveQuestion;
  planVersions: PlanVersion[];
  steps: PlanStep[];
  phases: string[];
  conversation: Message[];
  findings: Finding[];
  deliverableIds: string[];
  proposals: Proposal[];
  budget: number;
  createdNote?: string;
  accepted?: boolean;
  rejectedReason?: string;
  gate?: string;
  generated?: boolean;
  /** Findings the simulated critics raise when the run reaches review. */
  pendingFindings?: Finding[];
  /** Proposals the knowledge updater raises after acceptance. */
  pendingProposals?: Proposal[];
  completed?: boolean;
}

export type CoreStatus = "draft" | "ready" | "assigned" | "in_progress" | "waiting" | "in_review" | "done" | "cancelled" | "failed";

export interface WorkItem {
  id: string;
  code: string;
  title: string;
  objectiveId?: string;
  status: CoreStatus;
  substate?: string;
  assignee: ParticipantRef | null;
  type: string;
  capId: CapId;
  location: "cloud" | "local" | "none";
  cost: string;
  criteria: { text: string; met: boolean }[];
  source: string;
  sourceRef?: string;
  dependsOn: string[];
  runIds: string[];
  produced: string[];
  people: { ref: ParticipantRef; role: string }[];
}

export type ArtifactBody =
  | { kind: "doc"; sections: { heading: string; paras: string[] }[]; decisionNote?: { id: string; text: string } }
  | { kind: "frames"; frames: number; highlighted?: number; caption: string }
  | { kind: "diff"; files: { path: string; add: number; del: number; lines: { t: "+" | "-" | " "; s: string }[] }[] }
  | { kind: "table"; columns: string[]; rows: string[][] }
  | { kind: "adr"; context: string; decision: string; consequences: string[]; status: string };

export interface Artifact {
  id: string;
  title: string;
  type: string;
  capId: CapId;
  status: "draft" | "in review" | "accepted" | "changes requested" | "superseded";
  version: number;
  versions: { v: number; status: string; date: string; by: ParticipantRef; note?: string }[];
  relations: { kind: "informs" | "cites" | "supports" | "delivers" | "satisfies" | "supersedes" | "implements" | "tests"; targetId?: string; label: string }[];
  provenance: { who: ParticipantRef; text: string; run?: string }[];
  ai: string;
  body: ArtifactBody;
  updated: string;
  objectiveId?: string;
  findingsOpen: number;
  sources?: number;
}

export interface Decision {
  id: string;
  text: string;
  by: string;
  note: string;
  date: string;
}

export interface KnowledgeEntry {
  id: string;
  text: string;
  source: string;
  acceptedBy: string;
}

export interface Resource {
  id: string;
  kind: ResourceKind;
  name: string;
  via: string;
  access: string;
  meta: string;
}

export interface WorkflowStep {
  id: string;
  kind: "wait_event" | "agent_task" | "evaluate" | "approval" | "branch" | "human_task" | "schedule" | "notify";
  text: string;
  who?: ParticipantRef;
  state: "done" | "running" | "waiting" | "pending" | "skipped" | "failed";
  meta?: string;
}

export interface Workflow {
  id: string;
  name: string;
  trigger: string;
  triggerKind: "event" | "schedule" | "webhook" | "manual";
  status: "running" | "idle" | "paused" | "waiting";
  capId: CapId;
  version: number;
  budget: string;
  principal: string;
  definition: string;
  steps: WorkflowStep[];
  runs: { id: string; state: "waiting" | "completed" | "blocked" | "running" | "failed"; note: string; cost: string }[];
  currentRun?: string;
}

export interface Run {
  id: string;
  title: string;
  agentId: string;
  projectId: string;
  objectiveId?: string;
  workItemId?: string;
  stepId?: string;
  location: Location;
  placement: string;
  status: "running" | "completed" | "paused" | "failed" | "waiting";
  stepLabel: string;
  minutes: number;
  cost: number;
  budget: number;
  model: string;
  outcome: string;
  activity: ActivityLine[];
  trace: string[];
}

export interface AttentionItem {
  id: string;
  kind: "approval" | "question" | "review" | "finding" | "budget" | "install";
  projectId: string;
  objectiveId?: string;
  stepId?: string;
  findingId?: string;
  requestId?: string;
  title: string;
  sub: string;
  blocks: number;
  consequence: number;
  reversible: "yes" | "with effort" | "no";
  external: boolean;
  lowRisk?: boolean;
  batchCount?: number;
  age: string;
  requestedBy: ParticipantRef;
  card?: {
    action: string;
    target: string;
    consequence: string;
    undo: string;
    cost: string;
    policy: string;
    rationale: string;
    evidence: { label: string; type?: string; by?: string; ok: boolean }[];
    editable?: { label: string; options: string[]; requested: number; chosen: number };
    expires: string;
  };
  options?: string[];
  status: "open" | "approved" | "rejected" | "answered" | "delegated" | "snoozed" | "resolved";
  outcome?: string;
  assigneeId: string;
}

export interface NotifyItem {
  id: string;
  text: string;
  projectId?: string;
  at: string;
  /** Where the notification leads, carried by the event rather than guessed from its words. */
  action?: { label: string; route: string };
}

export interface AuditEntry {
  t: string;
  event: string;
  detail: string;
  actor: string;
  projectId?: string;
}

export interface Policy {
  id: string;
  name: string;
  desc: string;
  mode: "enforced" | "shadow";
  shadowNote?: string;
}

export interface Connector {
  id: string;
  name: string;
  icon: "github" | "slack" | "drive" | "linear" | "jira" | "gitlab" | "figma";
  status: "connected" | "needs sign-in" | "available";
  desc: string;
  installedBy?: string;
  bound: { projectId: string; meta: string }[];
  allowed: { text: string; mode: "yes" | "approval" | "never" }[];
  usedBy: string[];
  suggestion?: string;
}

export interface CompositionChange {
  version: number;
  text: string;
  by: string;
  when: string;
}

export interface ActiveCap {
  capId: CapId;
  status: "active" | "suspended";
  version: string;
  activatedAt: string;
  granted: string[];
}

export interface Project {
  id: string;
  code: string;
  name: string;
  workspaceId: string;
  ownerId: string;
  purpose: string;
  since: string;
  budget: { spent: number; reserved: number; limit: number; envelope: string };
  composition: number;
  history: CompositionChange[];
  capabilities: ActiveCap[];
  resources: Resource[];
  memberIds: string[];
  agentIds: string[];
  objectives: Objective[];
  workItems: WorkItem[];
  artifacts: Artifact[];
  decisions: Decision[];
  knowledge: KnowledgeEntry[];
  workflows: Workflow[];
  pinned: { label: string; route: string }[];
  suggested: { label: string; route: string; reason: string }[];
  defaultLocation: string;
  policyPreset: string;
  connectorIds: string[];
  /** Data contributed by capability views (evidence rows, repos, changes). */
  views: Partial<Record<ViewKind, ViewData>>;
  hiddenViews: string[];
}

export interface ViewData {
  intro?: string;
  columns: string[];
  rows: { id: string; cells: string[]; status?: "ok" | "wait" | "crit" | "run" | "idle"; link?: string }[];
  summary?: string;
}

export interface Workspace {
  id: string;
  name: string;
  org: string;
  needsYou: boolean;
}

export interface ChangeNotice {
  id: string;
  projectId: string;
  text: string;
  capId: CapId;
  newEntries: string[];
  kind: "added" | "removed" | "upgraded";
}

export interface Toast {
  id: string;
  text: string;
  tone: "ok" | "info" | "warn";
  undo?: { label: string; action: Action };
  ms?: number;
}

// Actions are declared here so data and the reducer share one type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Action = { type: string; [k: string]: any };
