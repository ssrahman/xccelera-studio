# Xccelera Studio: Phase 4 prototype quality review

Review date: 8 December 2026. Reviewed against the Master Brief, the Phase 1 research, the Phase 2 architecture specification, the Phase 3 UX document and the design canvas in `design/app/`.

**Labels.** *Finding* is something observed in the running prototype or the code, with the evidence. *Assumption* is something not checked. *Recommendation* is a proposed change. Severity runs Critical, High, Medium, Low. Nothing was rated Critical: every scenario and the negative test ran end to end.

## Verdict

The prototype behaves like an objective-centred work system rather than a software tool with extras. Navigation is composed from capability manifests, Research, Design and Software coexist in one project, and the negative test passes. The serious problems were in the layer underneath: the planner, the shared type definitions and two shell surfaces carried knowledge of specific capabilities. That knowledge still produced the right screens for the three sample factories, but it contradicted Spec 4.2 and 6.5 and would have broken the first capability nobody wrote a branch for. One capability view in Scenario C was unreachable. These are fixed on this branch, along with the medium and low issues listed below as Fixed.

## How the review was done

- Read the code paths behind every question: manifests (`src/data/capabilities.ts`), navigation resolver (`src/lib/nav.ts`), router, planner (`src/lib/compose.ts`), store and simulator, and each surface.
- Ran the hosted preview build in headless Chromium:
  - Opened every sidebar entry in all four sample projects and checked for dead ends.
  - Clicked every enabled button (up to 70 per screen) on 31 routes, with fresh sample data for each route, and recorded runtime errors and clicks that changed nothing.
  - Ran the Phase 3 negative test (deactivate Software Factory in Clinic booking launch).
  - Drafted, planned, approved and ran four new objectives to Review at fast simulator speed, including one that matches no factory.
- `npm run typecheck` and `npm run build` pass before and after the fixes.

**Assumption.** Narrow widths (1024 and 390 pixels) and the light/dark switch were checked in the earlier Phase 4 pass and were only spot-checked here. The fixes change no layout.

## Findings by severity

| ID | Severity | Finding | Status |
| --- | --- | --- | --- |
| H1 | High | Design reviews in Scenario C opened "This view does not exist" | Fixed |
| H2 | High | The planner held every factory's steps, criteria and questions | Fixed |
| H3 | High | Objectives unrelated to any factory borrowed factory criteria and steps | Fixed |
| H4 | High | Platform types and shell code enumerated capability and view ids | Fixed |
| M1 | Medium | View data was not namespaced by capability | Fixed |
| M2 | Medium | Step counts disagreed between Home, Workbench, Overview and Activity | Fixed |
| M3 | Medium | Approvals could not be delegated to an agent (UQ-05) | Fixed |
| M4 | Medium | The Core Kit plan had the plan critic author the work it reviews | Fixed |
| M5 | Medium | Contributed table views are static seed data | Open |
| M6 | Medium | Navigation skips the permission filter (Spec 6.3 step 4) | Open |
| M7 | Medium | Navigation personalization is partial (no reorder or pin) | Open |
| L1 | Low | Home notifications chose their links by matching words in the text | Fixed |
| L2 | Low | New project wizard kept its own copy of capability criteria | Fixed |
| L3 | Low | Copy defects: "allowed by policy allowed by policy", "vv1.3", "1 phases", "1 changes", a relation listed twice | Fixed |
| L4 | Low | Accepted criteria and target-less relation chips looked clickable and did nothing | Fixed |
| L5 | Low | Core Kit artifacts used the Software marker colour | Fixed |
| L6 | Low | Capability marker colours are tokens named after three factories | Open |
| L7 | Low | The spine does not show the project's default execution location (Phase 3 Section 3.3) | Open |
| L8 | Low | `npm run lint` fails: ESLint 10 finds no `eslint.config.*` | Open |

### H1. A Scenario C view was unreachable (Fixed)

**Finding.** Clicking Design reviews in Clinic booking launch showed "This view does not exist". The hash router joins segments with hyphens, and the view id `design-reviews` contains one, so the route split into the wrong parts. Any manifest id with a hyphen had the same problem, and `capFromSlug` worked around it for capability ids with a hand-written list of every capability.

**Fix.** Routes carry a slug of the capability id and the view id. The shell finds both again by matching slugs against the manifests (`slug`, `capFromSlug`, `navFromSlug` in `src/lib/nav.ts`). No id list remains in the shell.

### H2. The planner held domain knowledge (Fixed)

**Finding.** `src/lib/compose.ts` had a `switch` over capability ids with the step templates for research, design, software, data and legal. It also had one table of default criteria per capability, one of clarifying questions, and a hardcoded order `research, design, data, legal, software`. Spec 4.2 lists `playbooks` as a capability contribution that the planner instantiates, and Q1 answered that a playbook is a planner template. A new factory could not take part in planning without a platform change.

**Fix.** Each manifest now declares a `playbook` with its criteria, optional question and steps. The planner orders capabilities by the earliest phase their playbook declares, then by activation order. It picks the first active agent in each step's preference list and appends the accountable person's review to every plan. For the three scenarios the generated plans are the same as before: same steps, agents, estimates and approvals, checked by running the same four objectives before and after.

### H3. Unrelated objectives borrowed factory content (Fixed)

**Finding.** In Clinic booking launch, the objective "Plan the staff party" got five proposed criteria, including "All existing tests still pass" and "No open high security findings". It also got the research question "Which sources should count?" and a plan with a design brief and a prototype. Two causes: every active factory counted as a match even with no keyword hit, and the planner matched on the proposed criteria, so the criteria it had just proposed pulled their own factories back in. This contradicts the domain-agnostic goal and the Core Kit decision ("a project with no factory works").

**Fix.** Only factories whose keywords match the objective contribute. When none match, the Core Kit playbook plans it, and the Workbench says so: "No active factory matches it, so the Core Kit plans it." The planner matches on the objective and the person's own words, never on its own proposals.

### H4. Platform code enumerated capabilities and views (Fixed)

**Finding.** The shared domain types fixed `CapId` to nine ids, including the project-specific `clinic-sms`, and `ViewKind` to 18 domain view names such as `evidence`, `repositories` and `clauses`. The navigation resolver kept its own map from view names to artifact types. The project overview had a branch for `software` ("3 repositories bound. 1 changes."). Two components fell back to the Software colour for the Core Kit. My Attention fell back to `clinic-sms` when an install request was missing. `src/data/build.ts` carried an unused second marker table with capability ids.

**Fix.** Capability and view ids are strings that come from manifests. A navigation entry declares the artifact types its view shows (`artifactTypes`), which is the data binding in the Spec 12.3 view contract. The overview cards are built the same way for every capability, from the manifest's required resource kinds and the project's artifacts. The fallbacks and the dead table are gone. Outside sample data and project templates, no screen, component, library or store file names a capability id now (checked with a search).

### M1. View data was not namespaced (Fixed)

**Finding.** Projects stored contributed view data by view id alone. Spec 6.3 step 5 and Phase 3 Section 3.4 say same-named entries from two capabilities stay separate. Two capabilities that both contribute a "reports" view would have shown each other's rows.

**Fix.** View data is keyed `capabilityId.viewId`, the same key that hidden views already used. Stored state version moved from 9 to 10, so browsers with older saved state start from fresh sample data.

### M2. Numbers disagreed across surfaces (Fixed)

**Finding.**
- The Ledger API v2 objective header said "Run, 9 of 12 steps" while its plan has 9 steps.
- The Clinic objective said "4 of 8" on Home and "3 of 8" in the Workbench and on the Overview.
- The run detail said "step 6 of 9" for work the plan calls step 4 of 8.

Status lines were typed into the sample data, and the store only recomputed them after an action. Phase 3 Section 7.7 asks that every number link to the place it comes from.

**Fix.** Status lines are derived from the steps when the state is created. The run detail names the plan step it serves, "plan step 4 of 8". That chip differs from the drawn Execution artboard, so it is listed in `design/REQUESTS.md` for the owner to confirm.

### M3. Delegation to an agent was missing (Fixed)

**Finding.** Owner answer UQ-05 allows a person to delegate reversible, internal, low-cost approvals to a named agent under a policy, with audit. The approval card's Delegate menu offered only people.

**Fix.** For approvals that are reversible, internal and low cost, the Delegate menu adds "Agents, under P-05". The store enforces the same rule, so a request for anything external or irreversible is refused even if it reaches the store. The audit log records "Delegated to QA agent under P-05, on behalf of Nadia Haddad". The sample policy P-05 now says it allows this. External or irreversible approvals still show "External or irreversible approvals stay with people (UQ-05)."

### M4. Critic independence in the Core Kit plan (Fixed)

**Finding.** The Core Kit plan assigned "Break the objective into work" to the plan critic. Spec 9.7 keeps critics independent of the work they judge.

**Fix.** The Core Kit playbook now matches the Q1 board pack sample: the knowledge updater outlines and drafts, the plan critic reviews against the criteria, and the owner reviews last.

### M5. Contributed table views are static (Open)

**Finding.** Sources, Evidence, Hypotheses, Flows, Design reviews, Repositories, Quality and Releases show rows seeded per project. When a new objective runs and saves "Evidence table v1", the Evidence view does not change. Views bound to artifact types (Reports, Briefs, Prototypes, Architecture, Changes) do update.

**Recommendation.** Bind each table view to work items or artifacts of declared types, the way artifact-bound views already work, and let the simulator append rows when a step saves an artifact. This needs no new concept: Spec 4.2 says the MVP uses artifact and work item fields until the Records API exists.

### M6. No permission filter in navigation (Open)

**Finding.** Spec 6.3 step 4 checks each entry's `requires` permission for the viewer. The resolver skips that step, so Act as (Nadia Haddad or Tomás Reyes) shows the same menu.

**Recommendation.** Add an optional `requires` to navigation entries and filter by the acting persona's role. Hidden entries stay reachable by link, as Spec 6.4 says.

### M7. Personalization is partial (Open)

**Finding.** People can hide and restore entries, and the spine shows Pinned and Suggested. Reordering groups and entries, and pinning a view, are not built (README, Known limitations). Spec 6.3 step 6 puts the person's order first. The resolver now honours a manifest `order`, so only the personal layer is missing.

### L1 to L8

- **L1 (Fixed).** Home chose a notification's link by searching its text for "2.4 is available" or "sign in again". Notifications now carry their own action and route.
- **L2 (Fixed).** The new project wizard had a second copy of each capability's default criteria, already drifting ("People finish" against "People can finish"). It now reads the manifest playbooks. New projects also record the Core Kit as "native", as the catalog does, instead of "1.6.0".
- **L3 (Fixed).** Activity showed "allowed by policy allowed by policy P-02" and "Design lead vv1.3". The plan header said "1 phases", the Overview said "1 changes", and the research report listed "delivers Objective O-1" twice.
- **L4 (Fixed).** Accepted success criteria in the Workbench header, and relation chips without a target in Review, were buttons that did nothing. They are plain labels now; proposed criteria stay clickable to accept.
- **L5 (Fixed).** The artifact list painted Core Kit artifacts in the Software marker blue.
- **L6 (Open).** Marker colours are tokens named `--cap-software`, `--cap-research` and so on. A third-party capability cannot bring a hue. *Recommendation:* a fixed set of marker slots in the design system, with the manifest naming a slot.
- **L7 (Open).** Phase 3 Section 3.3 puts the default execution location under the project selector. The spine shows the purpose and budget only.
- **L8 (Open).** `npm run lint` fails because ESLint 10 finds no `eslint.config.*`.

## The twelve questions

1. **Does it behave like an AI-native Work Operating System?** Yes. Home opens on "What outcome are you after?" Each project runs objectives through Express, Plan, Run, Review, Deliver and Learn, agents appear as participants, and My Attention is the one ranked queue. The weak spots are M5 (capability views do not grow with the work) and canned Ask answers, which are acceptable for a prototype.
2. **Is the architecture domain-agnostic?** It is now. Before this review it looked agnostic on screen but was not underneath (H2, H3, H4). What remains is sample content (four projects, project templates) and the marker token names (L6).
3. **Is project navigation capability-driven?** Yes. The sidebar renders only what the resolver returns from active manifests, `when` conditions hide views until a resource is bound, and activation, deactivation and upgrade show change notices. Gaps: the permission filter (M6) and personal ordering (M7).
4. **Can Software Factory and Research Factory coexist?** Yes. Clinic booking launch runs Research, Design and Software together, and the negative test passes. The Software group leaves with the notice "Software Factory was deactivated. 5 views left this menu; nothing was deleted." Composition moves to v8, five open software work items reach My Attention, the local run pauses, and artifacts stay readable.
5. **Does the AI Workbench feel like the primary surface?** Yes. Home, the top bar, Ask or jump, every contributed view, and Automations start objectives in the Workbench, and approvals dock in its conversation. Projects open on the Overview, which is the approved Phase 3 Section 7.7 design.
6. **Are agents, workflows and work items properly represented?** Yes, as the separate concepts of Spec 2.2: objectives with plan versions, work items with core status, workflow definitions under Automations, and agent runs under Activity. Workflow definitions are shown but not parsed (README).
7. **Are human approvals and supervised autonomy clear?** Yes. Every approval uses the card standard: action, target, consequence, reversibility, cost, policy, rationale and expiry. Irreversible actions hold Approve for two seconds, and edits narrow the approval. With M3 fixed, delegation follows UQ-05.
8. **Are cloud and local execution understandable?** Yes. Every step and run shows its location and the reason, runs are grouped by cloud sandbox and companion, and a run can move to the companion and back. Self-hosted runners are marked as later. M2 removes the one confusing count.
9. **Is the interface visually consistent and polished?** Mostly. Tokens, type voices and participant shapes are applied evenly. The defects found were copy and state issues (L3, L4, L5), now fixed.
10. **Are interactions functional?** Yes. The sweep found no runtime errors before or after the fixes. Apart from the controls fixed in L4, the clicks that changed nothing hit something already showing: a selected tab, a link to the current stage, or a setting that does not redraw the page.
11. **Are there architectural inconsistencies?** There were four: H2, H4, M1 and M4, all fixed. M5 and M6 remain as gaps against the spec rather than contradictions.
12. **Are there unnecessary static modules or hardcoded assumptions?** The planner tables, view-name map, overview branch, notification text matching, duplicate criteria and dead marker table were all removed (H2, H4, L1, L2). The remaining static part is M5.

## New concepts introduced

None. Each change puts behaviour where the approved documents already place it:

- `playbook` on a manifest is the Spec 4.2 `playbooks` contribution, and Q1 answered that a playbook is a planner template.
- `artifactTypes` and `order` on a navigation entry are the Spec 12.3 view data binding and the Spec 6.2 `order` field.
- Delegation to an agent is owner answer UQ-05, and "Owner review" at the end of every plan was already in every generated plan.

## Changed files

The planner and manifests (`src/lib/compose.ts`, `src/data/capabilities.ts`), the types (`src/data/types.ts`), the resolver and router (`src/lib/nav.ts`, `src/lib/router.tsx`), sample data keys, the store, and the screens named above. `design/REQUESTS.md` gained two items: the run chip wording and the agent section of the Delegate menu.
