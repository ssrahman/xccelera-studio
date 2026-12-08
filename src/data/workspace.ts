import type { AttentionItem, AuditEntry, Connector, NotifyItem, Policy, Resource, Run } from "./types";
import { ag, cloud, line, local, person } from "./build";

export const ATTENTION: AttentionItem[] = [
  {
    id: "at1", kind: "approval", projectId: "ledger", objectiveId: "o1", stepId: "s4", title: "Deploy ledger-api 2.4.0 to production",
    sub: "Ledger API v2 · undoable with effort · Release agent", blocks: 2, consequence: 3, reversible: "with effort", external: false, age: "12m",
    requestedBy: ag("ra"), status: "open", assigneeId: "nh",
    card: {
      action: "Deploy version 2.4.0 of ledger-api", target: "production, eu-west cluster", consequence: "The new read path serves the chosen share of ledger reads",
      undo: "Undoable with effort: rollback to 2.3.7 takes about 4 minutes", cost: "$3.20 compute", policy: "P-02 Production deploys need a project maintainer. You are one.",
      rationale: "All 412 tests pass, the security critic passed, staging ran clean for 24 hours.",
      evidence: [
        { label: "Test report v12", type: "software.test_report", by: "QA agent", ok: true },
        { label: "Security review", by: "other model family", ok: true },
        { label: "Staging soak, 24 hours", by: "0 errors, p95 41 ms", ok: true },
      ],
      editable: { label: "Rollout", options: ["10%", "50%", "100%"], requested: 2, chosen: 0 },
      expires: "expires in 22 h, then does nothing",
    },
  },
  {
    id: "at2", kind: "approval", projectId: "clinic", objectiveId: "o2", stepId: "s5", title: "Send 6 invitation emails to patients",
    sub: "Clinic booking launch · cannot be undone · Research lead", blocks: 1, consequence: 4, reversible: "no", external: true, age: "25m",
    requestedBy: ag("rl"), status: "open", assigneeId: "nh",
    card: {
      action: "Send 6 invitation emails", target: "6 patients on the pilot research panels", consequence: "Patients get an email from research@ the clinic group",
      undo: "Cannot be undone", cost: "$0.00", policy: "P-07 External messages need the accountable owner",
      rationale: "Slots must be confirmed by Thursday. All 6 consented to research contact.",
      evidence: [{ label: "Invitation draft v2", ok: true }, { label: "Consent list", ok: true }],
      expires: "expires in 2 days, then does nothing",
    },
  },
  {
    id: "at3", kind: "review", projectId: "ledger", title: "Dispute: token storage in the ledger client",
    sub: "Ledger API v2 · security critic and Developer team disagree", blocks: 1, consequence: 2, reversible: "yes", external: false, age: "1h",
    requestedBy: ag("sc"), status: "open", assigneeId: "nh", options: ["Side with the critic", "Side with the author", "Ask for more evidence"],
  },
  {
    id: "at4", kind: "finding", projectId: "ambient", objectiveId: "o1", findingId: "F-7", title: "High finding: market size cites a vendor press release",
    sub: "Ambient notes market scan · Evidence critic", blocks: 1, consequence: 2, reversible: "yes", external: false, age: "2h",
    requestedBy: ag("ec"), status: "open", assigneeId: "nh",
  },
  {
    id: "at5", kind: "question", projectId: "ambient", objectiveId: "o1", title: "Should evidence from before 2023 count?",
    sub: "Ambient notes market scan · Research lead · 3 options", blocks: 0, consequence: 1, reversible: "yes", external: false, age: "2h",
    requestedBy: ag("rl"), status: "open", assigneeId: "nh",
    options: ["Only 2023 and later", "Count it, but mark it as older", "Count it for market size only"],
  },
  {
    id: "at6", kind: "approval", projectId: "ledger", title: "4 dependency updates",
    sub: "Ledger API v2 · low risk · batched · tests pass", blocks: 0, consequence: 0, reversible: "yes", external: false, lowRisk: true, batchCount: 4, age: "3h",
    requestedBy: ag("dv"), status: "open", assigneeId: "nh",
    card: {
      action: "Merge 4 dependency updates", target: "ledger-api, branch deps/2026-12-04", consequence: "pgx 5.7.2, otel 1.34, zap 1.28, chi 5.2",
      undo: "Revert the merge commit", cost: "$0.00", policy: "P-05 Dependency merges need a maintainer, batchable",
      rationale: "All four are patch releases. 1,204 tests pass.", evidence: [{ label: "Test run WR-55", ok: true }], expires: "expires in 4 days, then does nothing",
    },
  },
  {
    id: "at7", kind: "install", projectId: "clinic", requestId: "ir1", title: "Install Clinic SMS connector pack",
    sub: "Clinic booking launch · asked by Nadia Haddad · waits for a workspace admin", blocks: 0, consequence: 1, reversible: "yes", external: true, age: "1d",
    requestedBy: person("nh"), status: "open", assigneeId: "tr",
  },
];

export const NOTIFICATIONS: NotifyItem[] = [
  { id: "n1", text: "Research Factory 2.4 is available. It asks for one new egress domain, so it waits for an admin's consent.", at: "today", action: { label: "Review", route: "library-catalog-research" } },
  { id: "n2", text: "Ledger API v2 passed 80% of its monthly budget.", projectId: "ledger", at: "today" },
  { id: "n3", text: "Software Factory was activated in Clinic booking launch and added 5 views.", projectId: "clinic", at: "2 days ago" },
  { id: "n4", text: "Linear needs you to sign in again. Read sync is paused.", at: "yesterday", action: { label: "Sign in", route: "p-ledger-integrations-linear" } },
];

export const AUDIT: AuditEntry[] = [
  { t: "11:24", event: "approval.requested", detail: "P-07 invite emails", actor: "RA for NH", projectId: "clinic" },
  { t: "11:14", event: "tool.called", detail: "figma.export", actor: "DL · run R-418", projectId: "clinic" },
  { t: "10:58", event: "capability.activated", detail: "Software Factory 3.2.0", actor: "NH", projectId: "clinic" },
  { t: "10:51", event: "capability.installed", detail: "Software Factory 3.2.0", actor: "TR" },
  { t: "10:32", event: "run.moved", detail: "R-405 to Kenji's MacBook", actor: "policy P-04", projectId: "ledger" },
  { t: "09:52", event: "approval.requested", detail: "P-02 production deploy 2.4.0", actor: "RA for KS", projectId: "ledger" },
  { t: "09:10", event: "plan.approved", detail: "O-2 plan v3, 5 of 8 steps", actor: "NH", projectId: "clinic" },
  { t: "Mon", event: "agent.created", detail: "API style reviewer v1", actor: "KS", projectId: "ledger" },
];

export const POLICIES: Policy[] = [
  { id: "P-00", name: "Preset: Supervised", desc: "Agents act; anything external, costly or irreversible asks first", mode: "enforced" },
  { id: "P-02", name: "P-02 Production deploys need a maintainer", desc: "Deploys to any production target", mode: "enforced" },
  { id: "P-07", name: "P-07 External messages need the owner", desc: "Email, Slack outside the workspace, public posts", mode: "enforced" },
  { id: "P-05", name: "P-05 Dependency merges, batchable", desc: "Reversible, internal, low cost: batch approval, or delegation to a named agent with audit (UQ-05)", mode: "enforced" },
  { id: "P-11", name: "P-11 Auto-accept low-risk memory", desc: "Knowledge updates under 200 characters with a cited source", mode: "shadow", shadowNote: "Would have accepted 9 of 11 proposals this week, 0 later reverted" },
];

export const CONNECTORS: Connector[] = [
  {
    id: "github", name: "GitHub", icon: "github", status: "connected", desc: "halcyon-labs org · 9 repositories · 2 projects", installedBy: "Installed by Tomás Reyes, workspace admin, on 12 Nov",
    bound: [{ projectId: "clinic", meta: "3 repos" }, { projectId: "ledger", meta: "3 repos" }],
    allowed: [{ text: "Read code and issues", mode: "yes" }, { text: "Push to agent branches", mode: "yes" }, { text: "Open pull requests, with approval", mode: "approval" }, { text: "Merge or push to main, never", mode: "never" }],
    usedBy: ["ar", "dv", "qa", "sc", "ra"],
  },
  {
    id: "slack", name: "Slack", icon: "slack", status: "connected", desc: "Notifications and approvals in #clinic-booking", installedBy: "Installed by Tomás Reyes on 3 Oct",
    bound: [{ projectId: "clinic", meta: "#clinic-booking" }, { projectId: "ledger", meta: "#ledger" }],
    allowed: [{ text: "Post notifications in bound channels", mode: "yes" }, { text: "Answer approvals from Slack", mode: "yes" }, { text: "Post outside the workspace, never", mode: "never" }],
    usedBy: ["ku"],
  },
  {
    id: "drive", name: "Google Drive", icon: "drive", status: "connected", desc: "2 folders shared as research sources", installedBy: "Installed by Tomás Reyes on 2 Oct",
    bound: [{ projectId: "clinic", meta: "2 collections, 1 design folder" }, { projectId: "ambient", meta: "2 collections" }, { projectId: "board", meta: "1 folder" }],
    allowed: [{ text: "Read bound folders", mode: "yes" }, { text: "Write to the design folder", mode: "yes" }, { text: "Share outside the organization, with approval", mode: "approval" }],
    usedBy: ["rl", "ss", "dl"],
  },
  {
    id: "linear", name: "Linear", icon: "linear", status: "needs sign-in", desc: "Token expired yesterday. Read sync paused.", installedBy: "Installed by Kenji Sato on 4 Sep",
    bound: [{ projectId: "ledger", meta: "LED team, read only" }], allowed: [{ text: "Read issues", mode: "yes" }], usedBy: [],
  },
  { id: "jira", name: "Jira", icon: "jira", status: "available", desc: "Suggested because Ledger API v2 links Jira issues", suggestion: "Ledger API v2 links 14 Jira issues", bound: [], allowed: [], usedBy: [] },
  { id: "gitlab", name: "GitLab", icon: "gitlab", status: "available", desc: "Repositories, merge requests, pipelines", bound: [], allowed: [], usedBy: [] },
];

export const MCP_SERVERS = [
  { id: "m1", name: "clinic-directory", tools: 4, mode: "read" },
  { id: "m2", name: "analytics-warehouse", tools: 2, mode: "read" },
];

export const MODEL_PROVIDERS = [
  { id: "pa", name: "Provider A", key: "platform key", models: "A-large, A-medium" },
  { id: "pb", name: "Provider B", key: "your key (BYOK)", models: "B-large, B-medium" },
  { id: "pc", name: "Provider C", key: "platform key", models: "C-small" },
];

export const RUNS: Run[] = [
  {
    id: "R-418", title: "Booking flow prototype, round 2", agentId: "dl", projectId: "clinic", objectiveId: "o2", workItemId: "w121", stepId: "s4",
    location: cloud("sbx-7f2 · eu-1"), placement: "Policy picked the cloud: no local folder is needed and the project default is cloud.", status: "running", stepLabel: "step 6 of 9", minutes: 22, cost: 7.1, budget: 24, model: "A-large",
    outcome: "Prototype v3 with a keyboard map for the slot grid, ready for the accessibility re-check.",
    activity: [
      line("11:02", "context", "Context pack built: brief v2, report v3, 3 accepted decisions, 12 knowledge entries."),
      line("11:03", "sandbox", "Lease granted. Egress limited to the design system host and the model gateway."),
      line("11:09", "artifact", "Prototype v5 saved: 7 screens, keyboard map for the slot grid."),
      line("11:14", "tool", "Called figma.export through the tool gateway", "P-02"),
      line("11:21", "now", "Writing the cancel confirmation screen. Using icon plus text, so colour is not the only signal (finding F-32)."),
    ],
    trace: [
      "11:02:04 context.pack.built items=44 tokens=38,112",
      "11:03:10 sandbox.lease sbx-7f2 egress=[design-system.halcyon.example, gateway]",
      "11:05:41 model.call A-large in=12,480 out=1,920 $0.41",
      "11:09:12 artifact.saved design.prototype v5 frames=7",
      "11:14:30 tool.called figma.export policy=P-02 allowed",
      "11:21:02 model.call A-large in=9,880 out=2,210 $0.38",
    ],
  },
  {
    id: "R-421", title: "Accessibility re-check", agentId: "ax", projectId: "clinic", objectiveId: "o2", location: cloud("sbx-80c · eu-1"), placement: "Critics always run in the cloud with a clean context.",
    status: "running", stepLabel: "step 1 of 2", minutes: 3, cost: 0.4, budget: 5, model: "B-large", outcome: "Re-check of F-31 on prototype v3.",
    activity: [line("11:19", "context", "Clean context: prototype v3, its criteria and WCAG 2.2."), line("11:20", "now", "Checking keyboard order on frame 3")],
    trace: ["11:19:40 context.pack.built items=3 clean=true", "11:20:02 model.call B-large in=6,210 out=480 $0.12"],
  },
  {
    id: "R-412", title: "Fix keyboard access", agentId: "dv", projectId: "clinic", workItemId: "w118", location: cloud("sbx-77a · eu-1"), placement: "Cloud by policy.",
    status: "completed", stepLabel: "done", minutes: 14, cost: 9.2, budget: 20, model: "A-large", outcome: "Change to booking-web, 3 files. Every slot reachable with arrow keys.",
    activity: [line("10:02", "tool", "OpenCode: edited 3 files"), line("10:12", "tool", "OpenCode: 188 tests passed"), line("10:16", "artifact", "Change saved, v2")],
    trace: ["10:02:11 tool.called opencode.edit files=3", "10:12:40 tool.called opencode.test passed=188"],
  },
  {
    id: "R-419", title: "Slot hold fixtures", agentId: "dv", projectId: "clinic", workItemId: "w122", location: local("Nadia's MacBook"), placement: "Policy P-04: the fixture database stays on the device.",
    status: "running", stepLabel: "step 3 of 5", minutes: 41, cost: 12.6, budget: 30, model: "A-large", outcome: "Fixtures for slot holds, never leaving the device.",
    activity: [line("10:40", "move", "Placed on Nadia's MacBook by policy P-04"), line("10:52", "tool", "OpenCode: created 40 fixture slots"), line("11:18", "now", "OpenCode: running the holds suite locally")],
    trace: ["10:40:00 placement.local device=nadia-mbp reason=P-04", "10:52:30 tool.called opencode.edit files=2"],
  },
  {
    id: "R-405", title: "Idempotency keys", agentId: "dv", projectId: "ledger", objectiveId: "o1", workItemId: "w201", stepId: "s6", location: local("Kenji's MacBook"), placement: "Kenji moved it: integration tests need the local Postgres fixture.",
    status: "running", stepLabel: "step 4 of 7", minutes: 38, cost: 31, budget: 60, model: "A-large", outcome: "POST /entries replays stored responses for repeated keys.",
    activity: [line("10:31", "context", "Context pack built: ADR-014, ledger-api, load test 1 Dec"), line("10:32", "move", "Placed on Kenji's MacBook"), line("10:40", "tool", "OpenCode: added idempotency_keys table and migration")],
    trace: ["10:31:02 context.pack.built items=12", "10:32:00 placement.local device=kenji-mbp reason=person", "10:40:12 tool.called opencode.edit files=2"],
  },
  {
    id: "R-410", title: "Regression suite", agentId: "qa", projectId: "ledger", objectiveId: "o1", workItemId: "w202", stepId: "s7", location: cloud("sbx-31a · eu-1"), placement: "Cloud for tests, by project default.",
    status: "running", stepLabel: "step 2 of 3", minutes: 12, cost: 4.1, budget: 10, model: "A-medium", outcome: "14 retry scenarios against the branch.",
    activity: [line("10:44", "sandbox", "Lease granted in cloud sandbox sbx-31a · eu-1")], trace: ["10:44:00 sandbox.lease sbx-31a"],
  },
  {
    id: "R-296", title: "Pricing pages refresh", agentId: "ss", projectId: "ambient", objectiveId: "o1", workItemId: "w304", location: cloud("eu-1"), placement: "Cloud only in this project.",
    status: "running", stepLabel: "3 in parallel", minutes: 6, cost: 2.2, budget: 4, model: "C-small", outcome: "Re-fetch 25 pricing pages and date them.",
    activity: [line("11:10", "tool", "web.fetch through the egress proxy: 14 of 25 pages")], trace: ["11:10:02 egress.fetch domain=notewise.example ok"],
  },
];

/** Resources the workspace's connectors can offer for binding (simulated catalogue). */
export const AVAILABLE_RESOURCES: Resource[] = [
  { id: "av1", kind: "source-collection", name: "Analyst reports", via: "Google Drive", access: "read only", meta: "64 PDFs" },
  { id: "av2", kind: "source-collection", name: "Market news feed", via: "MCP: news-reader", access: "read only", meta: "updated daily" },
  { id: "av3", kind: "source-collection", name: "Customer interviews 2026", via: "Google Drive", access: "read only", meta: "22 transcripts" },
  { id: "av4", kind: "design-folder", name: "Product design", via: "Google Drive", access: "read and write", meta: "1 folder" },
  { id: "av5", kind: "repository", name: "notes-web", via: "GitHub", access: "branches and pull requests", meta: "Next.js" },
  { id: "av6", kind: "repository", name: "platform-sdk", via: "GitHub", access: "branches and pull requests", meta: "TypeScript" },
  { id: "av7", kind: "deploy-target", name: "clinic-staging", via: "GitHub Actions", access: "deploy with approval", meta: "eu-west" },
  { id: "av8", kind: "deploy-target", name: "clinic-prod", via: "GitHub Actions", access: "deploy with approval (P-02)", meta: "eu-west" },
  { id: "av9", kind: "dataset", name: "analytics-warehouse.events", via: "MCP: analytics-warehouse", access: "read only", meta: "1.2B rows" },
  { id: "av10", kind: "document-folder", name: "Vendor contracts", via: "Google Drive", access: "read only", meta: "38 documents" },
  { id: "av11", kind: "environment", name: "Cloud sandbox pool eu-1", via: "Xccelera", access: "run", meta: "policy default" },
  { id: "av12", kind: "channel", name: "#product-launch", via: "Slack", access: "post notifications", meta: "41 members" },
];
