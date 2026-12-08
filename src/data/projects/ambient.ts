import type { Project } from "../types";
import { ag, person, step } from "../build";

/** Scenario B: Research Factory only (Phase 3 Section 9.3). No software vocabulary anywhere. */
export const ambient: Project = {
  id: "ambient",
  code: "AN",
  name: "Ambient notes market scan",
  workspaceId: "product",
  ownerId: "nh",
  purpose: "Size the AI meeting-notes market in mid-size healthcare and name three entry wedges",
  since: "24 November",
  budget: { spent: 140, reserved: 24, limit: 400, envelope: "Strategy envelope" },
  composition: 3,
  history: [
    { version: 3, text: "Bound source collection: Analyst reports", by: "Nadia Haddad", when: "24 Nov" },
    { version: 2, text: "Research Factory 2.3.1 activated: 4 views", by: "Nadia Haddad", when: "24 Nov" },
    { version: 1, text: "Project created with Core Kit", by: "Nadia Haddad", when: "24 Nov" },
  ],
  capabilities: [
    { capId: "core", status: "active", version: "native", activatedAt: "24 Nov", granted: ["core.read", "core.write"] },
    { capId: "research", status: "active", version: "2.3.1", activatedAt: "24 Nov", granted: ["rs.read-sources", "rs.web", "rs.write", "rs.publish"] },
  ],
  resources: [
    { id: "r1", kind: "source-collection", name: "Analyst reports", via: "Google Drive", access: "read only", meta: "42 PDFs" },
    { id: "r2", kind: "source-collection", name: "Vendor pricing pages", via: "Public web", access: "fetch through egress proxy", meta: "61 pages" },
    { id: "r3", kind: "source-collection", name: "Clinician interviews", via: "Google Drive", access: "read only", meta: "9 transcripts" },
  ],
  memberIds: ["nh"],
  agentIds: ["rl", "ss", "ec", "cv"],
  objectives: [
    {
      id: "o1",
      code: "O-1",
      title: "Size the AI meeting-notes market in mid-size healthcare",
      stage: "review",
      reached: "review",
      status: "Review, 1 finding open",
      accountableId: "nh",
      criteria: [
        { id: "c1", text: "A sized market with a stated method", kind: "measurable", state: "open", measure: "draft: $410M to $520M" },
        { id: "c2", text: "Three wedges, each backed by 3 independent sources", kind: "measurable", state: "met", measure: "3 of 3" },
        { id: "c3", text: "A list of open risks", kind: "qualitative", state: "open", judge: "Nadia judges" },
      ],
      question: {
        text: "Should evidence from before 2023 count?",
        options: ["Only 2023 and later", "Count it, but mark it as older", "Count it for market size only"],
        suggested: 1,
        reason: "Suggested because 14 of 58 evidence rows predate 2023, and most are analyst baselines.",
      },
      context: [
        { id: "x1", label: "Project instructions", meta: "v1", included: true },
        { id: "x2", label: "Analyst reports", meta: "42 PDFs", capId: "research", included: true },
        { id: "x3", label: "Clinician interviews", meta: "9", capId: "research", included: true },
        { id: "x4", label: "Vendor pricing pages", meta: "61", capId: "research", included: true },
      ],
      planVersions: [
        { version: 1, summary: "7 steps, 3 phases, est. $96 to $140", criticNote: "Plan critic: no gaps" },
      ],
      phases: ["Gather", "Synthesize", "Check and publish"],
      steps: [
        step({ id: "s1", n: 1, phase: 0, title: "Gather analyst baselines", workType: "research.analysis", capId: "research", assignee: ag("ss"), assigneeNote: "Source scouts, 3 in parallel", evaluators: ["cv"], estimate: [10, 16], status: "done", spent: 12, progress: 100 }),
        step({ id: "s2", n: 2, phase: 0, title: "Profile 25 vendors by segment and price", workType: "research.analysis", capId: "research", assignee: ag("ss"), assigneeNote: "Source scouts, 3 in parallel", estimate: [18, 26], status: "done", spent: 22, progress: 100 }),
        step({ id: "s3", n: 3, phase: 0, title: "Interview synthesis, 9 clinicians", workType: "research.synthesis", capId: "research", assignee: ag("rl"), estimate: [12, 18], status: "done", spent: 14, progress: 100 }),
        step({ id: "s4", n: 4, phase: 1, title: "Size the market and name three wedges", workType: "research.report", capId: "research", assignee: ag("rl"), evaluators: ["ec", "cv"], estimate: [30, 44], status: "done", spent: 38, progress: 100, dependsOn: ["s1", "s2", "s3"], produces: "b1" }),
        step({ id: "s5", n: 5, phase: 1, title: "Competitive landscape", workType: "research.report", capId: "research", assignee: ag("rl"), evaluators: ["ec"], estimate: [16, 22], status: "done", spent: 18, progress: 100, dependsOn: ["s2"], produces: "b2" }),
        step({
          id: "s6", n: 6, phase: 2, title: "Publish the report to the shared drive", workType: "research.report", capId: "research", assignee: ag("rl"), estimate: [2, 4], dependsOn: ["s4"], approval: "publish outside the project",
          script: ["approval|Asked to publish to Strategy shared drive (outside the project)", "tool|Published Market sizing v3 to the shared drive|rs.publish"],
        }),
        step({ id: "s7", n: 7, phase: 2, title: "One-page summary for the strategy team", workType: "research.synthesis", capId: "research", assignee: ag("rl"), estimate: [6, 10], dependsOn: ["s4"], script: ["artifact|Summary v1 saved, 1 page"] }),
      ],
      conversation: [
        { id: "m1", from: person("nh"), at: "24 Nov", text: "Size the market for AI meeting-notes tools in mid-size healthcare and find three entry wedges.", meta: "new project · confidence high" },
        { id: "m2", from: { kind: "workbench" }, at: "24 Nov", text: "Created the project with Research Factory and the Analyst reports collection. Plan v1 has 7 steps in 3 phases, $96 to $140 against a $400 budget." },
        { id: "m3", from: person("nh"), at: "24 Nov", text: "Approve steps 1 to 5. I will decide on publishing once I have read the draft.", meta: "partial approval · 5 of 7" },
        { id: "m4", from: ag("ec"), at: "11:40", text: "Reviewed market sizing v2. 1 high finding: the market-size figure cites a vendor press release.", refs: ["F-7"] },
      ],
      findings: [
        {
          id: "F-7", severity: "high", title: "Market size figure cites a vendor press release", evaluator: ag("ec"), independence: "clean context · other model family than the author",
          where: "section 2, paragraph 1", evidence: "The $520M upper bound comes from Notewise's press release, which is not independent of a vendor.", remediation: "Replace with the two analyst baselines, or show the vendor figure as a claim.", status: "open", blocking: true, artifactId: "b1",
        },
        {
          id: "F-8", severity: "low", title: "Two pricing pages are older than 12 months", evaluator: ag("cv"), independence: "deterministic rule",
          where: "evidence rows 41 and 44", evidence: "Captured in October 2024.", remediation: "Refresh or mark as older.", status: "open", blocking: false, artifactId: "b3",
        },
      ],
      deliverableIds: ["b1", "b2"],
      proposals: [],
      pendingProposals: [
        { id: "p1", kind: "knowledge", text: "Mid-size health systems buy note tools through their EHR vendor first.", source: "From interview synthesis, 6 of 9 clinicians", status: "proposed" },
        { id: "p2", kind: "knowledge", text: "Vendor press releases are not accepted as market-size sources.", source: "From finding F-7", status: "proposed" },
        { id: "p3", kind: "decision", text: "D-4 Lead wedge: specialty clinics with no EHR-native scribe.", source: "From market sizing v3", status: "proposed" },
      ],
      budget: 400,
      gate: "Every claim cited, citation validator passes, no high evidence findings",
    },
  ],
  workItems: [
    { id: "w301", code: "W-301", title: "Fix market size sourcing", objectiveId: "o1", status: "ready", assignee: ag("rl"), type: "research.analysis", capId: "research", location: "cloud", cost: "est $6", criteria: [{ text: "Two independent sources for every figure", met: false }], source: "Finding by the evidence critic", sourceRef: "F-7", dependsOn: [], runIds: [], produced: [], people: [{ ref: ag("rl"), role: "assignee" }, { ref: ag("ec"), role: "reviewer" }] },
    { id: "w302", code: "W-302", title: "Market sizing and wedges", objectiveId: "o1", status: "in_review", assignee: ag("rl"), type: "research.report", capId: "research", location: "cloud", cost: "$38", criteria: [{ text: "Method stated", met: true }, { text: "No high evidence findings", met: false }], source: "Plan v1, step 4", dependsOn: [], runIds: ["R-291"], produced: ["b1"], people: [{ ref: ag("rl"), role: "assignee" }, { ref: ag("ec"), role: "reviewer" }, { ref: person("nh"), role: "sponsor" }] },
    { id: "w303", code: "W-303", title: "Competitive landscape", objectiveId: "o1", status: "done", assignee: ag("rl"), type: "research.report", capId: "research", location: "cloud", cost: "$18", criteria: [{ text: "25 vendors profiled", met: true }], source: "Plan v1, step 5", dependsOn: [], runIds: ["R-288"], produced: ["b2"], people: [{ ref: ag("rl"), role: "assignee" }] },
    { id: "w304", code: "W-304", title: "Pricing pages refresh", objectiveId: "o1", status: "in_progress", assignee: ag("ss"), type: "research.analysis", capId: "research", location: "cloud", cost: "$2", criteria: [{ text: "Captured this quarter", met: false }], source: "Finding by the citation validator", sourceRef: "F-8", dependsOn: [], runIds: ["R-296"], produced: [], people: [{ ref: ag("ss"), role: "assignee" }] },
    { id: "w305", code: "W-305", title: "Answer: evidence before 2023", objectiveId: "o1", status: "waiting", substate: "question", assignee: person("nh"), type: "core.decision", capId: "core", location: "none", cost: "$0", criteria: [], source: "Question from the Research lead", dependsOn: [], runIds: [], produced: [], people: [{ ref: person("nh"), role: "decides" }] },
  ],
  artifacts: [
    {
      id: "b1", title: "Market sizing and three wedges", type: "research.report", capId: "research", status: "in review", version: 2, objectiveId: "o1", findingsOpen: 1, sources: 58, updated: "today",
      versions: [{ v: 2, status: "in review", date: "today", by: ag("rl"), note: "1 high finding" }, { v: 1, status: "changes requested", date: "2 Dec", by: ag("rl") }],
      relations: [{ kind: "cites", targetId: "b3", label: "Evidence table, 58 rows" }, { kind: "delivers", label: "Objective O-1" }, { kind: "satisfies", label: "Criteria 1 and 2" }],
      provenance: [{ who: ag("rl"), text: "Research lead wrote v2", run: "R-291" }, { who: ag("ss"), text: "Source scouts gathered 58 sources" }, { who: ag("ec"), text: "Evidence critic, 1 high finding" }],
      ai: "Drafted by AI, not yet accepted by a person.",
      body: {
        kind: "doc",
        sections: [
          { heading: "Market size", paras: ["Mid-size US health systems (100 to 500 beds) spend an estimated $410M to $520M a year on clinical documentation tools that could move to ambient notes. [3] [11] The upper bound relies on one vendor figure; see finding F-7."] },
          { heading: "Three entry wedges", paras: ["1. Specialty clinics with no EHR-native scribe. 2. Behavioural health, where notes are long and structured. 3. Health systems with a nurse staffing shortage. Each is backed by at least three independent sources."] },
          { heading: "Open risks", paras: ["EHR vendors are bundling scribes. Consent rules for recording vary by state."] },
        ],
      },
    },
    {
      id: "b2", title: "Competitive landscape", type: "research.report", capId: "research", status: "accepted", version: 3, objectiveId: "o1", findingsOpen: 0, sources: 25, updated: "today",
      versions: [{ v: 3, status: "accepted", date: "today", by: ag("rl") }, { v: 2, status: "changes requested", date: "1 Dec", by: ag("rl") }],
      relations: [{ kind: "informs", targetId: "b1", label: "Market sizing and three wedges" }],
      provenance: [{ who: ag("rl"), text: "Research lead wrote v3", run: "R-288" }, { who: person("nh"), text: "Nadia accepted v3" }],
      ai: "Drafted by AI, accepted by a person.",
      body: { kind: "table", columns: ["Vendor", "Segment", "Price per clinician", "EHR native"], rows: [["Notewise", "enterprise", "$300 / month", "no"], ["ScribeLine", "mid-size", "$180 / month", "partly"], ["Halo Notes", "specialty", "$149 / month", "no"], ["EHR bundled scribe", "all", "bundled", "yes"]] },
    },
    {
      id: "b3", title: "Evidence table", type: "research.evidence_set", capId: "research", status: "draft", version: 4, objectiveId: "o1", findingsOpen: 1, updated: "today",
      versions: [{ v: 4, status: "draft", date: "today", by: ag("ss") }],
      relations: [{ kind: "supports", targetId: "b1", label: "Market sizing and three wedges" }],
      provenance: [{ who: ag("ss"), text: "Source scouts, 58 rows" }, { who: ag("cv"), text: "Citation validator, 2 stale rows" }],
      ai: "Gathered by AI.",
      body: { kind: "table", columns: ["Claim", "Source", "Independent", "Year"], rows: [["Documentation spend $410M baseline", "Analyst report A", "yes", "2024"], ["Spend up to $520M", "Notewise press release", "no", "2025"], ["Specialty clinics lack scribes", "Interviews 2, 5, 8", "yes", "2025"]] },
    },
  ],
  decisions: [{ id: "D-3", text: "Scope to US health systems with 100 to 500 beds", by: "Nadia Haddad", note: "answered in the Workbench", date: "24 Nov" }],
  knowledge: [],
  workflows: [
    {
      id: "wf1", name: "Weekly source refresh", trigger: "Schedule Mondays 06:00", triggerKind: "schedule", status: "idle", capId: "research", version: 1, budget: "$3 per run", principal: "Runs as workflow principal, sponsor NH",
      definition: "id: source-refresh\nversion: 1\ntrigger:\n  schedule: \"0 6 * * MON\"\nsteps:\n  - agent_task: research.analysis\n    assignee: source-scouts\n  - evaluate: citation-validator\n  - notify: owner",
      steps: [
        { id: "ws1", kind: "schedule", text: "Mondays at 06:00", state: "done" },
        { id: "ws2", kind: "agent_task", text: "Source scouts re-fetch pricing pages", who: ag("ss"), state: "done", meta: "$2.20" },
        { id: "ws3", kind: "evaluate", text: "Citation validator checks dates", who: ag("cv"), state: "done", meta: "2 stale" },
        { id: "ws4", kind: "notify", text: "Tell the owner", state: "done" },
      ],
      runs: [{ id: "WR-12", state: "completed", note: "2 stale rows found", cost: "$2.20" }],
    },
  ],
  pinned: [{ label: "Competitive landscape", route: "p-ambient-artifacts-b2" }],
  suggested: [{ label: "Hypotheses: 2 lack evidence", route: "p-ambient-x-research-hypotheses", reason: "Raised by the evidence critic today" }],
  defaultLocation: "Cloud only",
  policyPreset: "Collaborator preset; publishing outside the project needs you",
  connectorIds: ["drive"],
  hiddenViews: [],
  views: {
    "research.sources": {
      intro: "Source collections bound to this project, and what the scouts kept from them.",
      columns: ["Source", "Collection", "Kind", "Kept"],
      rows: [
        { id: "1", cells: ["Analyst reports", "Google Drive", "42 PDFs", "19"], status: "ok" },
        { id: "2", cells: ["Vendor pricing pages", "Public web", "61 pages", "25"], status: "wait" },
        { id: "3", cells: ["Clinician interviews", "Google Drive", "9 transcripts", "9"], status: "ok" },
        { id: "4", cells: ["Notewise press release", "Public web", "press release", "1, not independent"], status: "crit" },
      ],
      summary: "160 sources found, 58 kept.",
    },
    "research.evidence": {
      columns: ["Claim", "Sources", "Independent", "Strength"],
      rows: [
        { id: "1", cells: ["Documentation spend baseline $410M", "2 analyst reports", "yes", "strong"], status: "ok", link: "b3" },
        { id: "2", cells: ["Upper bound $520M", "1 press release", "no", "weak"], status: "crit", link: "b3" },
        { id: "3", cells: ["Specialty clinics lack EHR scribes", "3 interviews, 1 report", "yes", "strong"], status: "ok" },
        { id: "4", cells: ["Behavioural health notes are 2x longer", "2 studies", "yes", "medium"], status: "ok" },
        { id: "5", cells: ["Nurse shortage drives purchase", "1 survey", "yes", "medium"], status: "ok" },
      ],
      summary: "58 rows. 1 row is not independent.",
    },
    "research.hypotheses": {
      columns: ["Hypothesis", "Evidence", "Status"],
      rows: [
        { id: "1", cells: ["Specialty clinics buy first", "6 claims", "supported"], status: "ok" },
        { id: "2", cells: ["Price under $200 wins mid-size", "3 claims", "supported"], status: "ok" },
        { id: "3", cells: ["EHR bundling caps the market", "1 claim", "lacks evidence"], status: "crit" },
        { id: "4", cells: ["Consent rules slow adoption", "1 claim", "lacks evidence"], status: "crit" },
        { id: "5", cells: ["Behavioural health is a wedge", "4 claims", "supported"], status: "ok" },
      ],
    },
  },
};
