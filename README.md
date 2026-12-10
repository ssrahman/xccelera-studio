# Xccelera Studio prototype

An interactive prototype of Xccelera Studio (Phase 4). It implements the approved Phase 3 design on top of typed sample data, with simulated agents. There is no backend and nothing leaves the browser.

## Run it

Needs Node 22.

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck
npm run build        # production Next.js build
npm run preview:build  # preview-dist/index.html, one self-contained page
```

State lives in `localStorage` under `xccelera-prototype-state`. The avatar menu has **Reset sample data**, **Act as** (Nadia Haddad, project owner, or Tomás Reyes, workspace admin) and an agent speed switch (Paused, Live, Fast).

## Deploying

The prototype runs as one Cloudflare Worker, `xccelera-studio`, which Workers Builds deploys from GitHub. Production builds from the `prod` branch. Every other branch builds as a Worker Preview of the same Worker, so `main` is staging.

| | Production (the link you share) | Staging (preview of `main`) |
| --- | --- | --- |
| Git branch | `prod` | `main` (other branches get their own preview) |
| URL | `xccelera-studio.<account>.workers.dev` | `main-xccelera-studio.<account>.workers.dev` |
| Dashboard settings | Settings > Builds > Production | Settings > Builds > Previews Base, and each preview's own Settings |
| Build command | `npm run build:cloudflare` | `npm run build:cloudflare:staging` |
| Deploy / preview command | `npx opennextjs-cloudflare deploy` | `npx wrangler preview` |
| Build token | created for this Worker in the import form | the same token |

The repository has no GitHub Actions workflow. Work lands on `main` and shows up on staging; `git push origin main:prod` releases whatever is on `main` to production. Both build commands run `npm run typecheck` first, so a type error stops the deploy. The staging build also runs `opennextjs-cloudflare populateCache local`, because `npx wrangler preview` uploads the assets without copying the prerendered pages into them.

Both links are public, but the product is unannounced, so nothing should be indexed. Every page carries `noindex, nofollow` and `robots.txt` disallows every crawler, on production and staging alike.

Set it up in the Cloudflare dashboard (save each change on the "Unsaved changes" bar, then reload to confirm):

1. Create `prod` from `main` if it does not exist: `git push origin main:prod`.
2. Workers and Pages > Create > Import a repository > `ssrahman/xccelera-studio`. Project name `xccelera-studio`, which must match `name` in `wrangler.jsonc`. Build command `npm run build:cloudflare`, deploy command `npx opennextjs-cloudflare deploy`, preview command `npx wrangler preview`, preview builds on, Cloudflare Access off. Under Advanced, create a new API token for this Worker rather than reusing one. The first build runs from `main` as production.
3. Settings > Builds > Production: production branch `prod`, and check the API token.
4. Settings > Builds > Previews Base: build command `npm run build:cloudflare:staging`, preview command `npx wrangler preview`, the same API token. Do this before pushing to `main` again. Previews Base only seeds previews created afterwards, and each preview keeps its own build settings (fix an existing one under its own Settings > Builds, then retry its build).
5. Settings > Build > Build watch paths: include `*`, exclude `design/*`.
6. Push to `main` and open the `main` preview.

The `previews` block in `wrangler.jsonc` is empty on purpose: `npx wrangler preview` refuses to run without it. A manual deploy from a laptop still works after `npx wrangler login`: `npm run deploy` for production, `npm run deploy:staging` for the `main` preview. `npm run preview` serves the Worker build locally.

## Where to start

| Try | Go to |
| --- | --- |
| Scenario C, three factories in one project | `#p-clinic-workbench-o2-run` |
| Scenario A, Software Factory only | `#p-ledger-overview` |
| Scenario B, Research Factory only | `#p-ambient-overview` |
| Activate a capability and watch the sidebar change | `#p-ambient-activate-design` |
| Negative test: deactivate Software Factory | `#p-clinic-capabilities-software`, then Deactivate |
| Approvals, questions and findings | `#attention` |
| Ask or jump | Cmd K or Ctrl K anywhere; `?` lists shortcuts |

## What is built

- Shell. Top bar with logo, breadcrumb, Ask or jump, run indicator, My Attention bell (blocking count, or a dot when only non-blocking items wait), theme toggle, New objective and the account menu. Project selector with search, recents, workspace switch and New project. Light and dark themes. Narrow layouts move the sidebar and the conversation into drawers.
- Project composition. Conversational project creation with templates, criteria, capability proposals (dashed until accepted), resources, policy and budget.
- Dynamic navigation. Sidebar groups come only from the active capabilities' manifests. Views that need a resource show a "Bind one" prompt. Activating, deactivating, binding and upgrading change the menu at once, with a notice and a new composition version.
- AI Workbench. Express (question, context, capability tiers), Plan (versions, diff, per-step location and assignee, partial approval with dependency closure), Run (disclosure ladder, pause, redirect, take over, move between cloud and local), Review (quality gate, critic findings, human findings), Deliver and Learn, with a docked conversation channel and approval dock.
- Capabilities. Installed and catalog under one contract, detail tabs, install requests, admin install, upgrade with a permission diff, six-step activation wizard with a live navigation preview, deactivation that keeps everything.
- Agents. Registry and library, inspector with the six-layer permission intersection, scorecards and run history, new agent from a description, edit as a new version, suspend, add to or remove from a project.
- Work. List, board (drag to change status) and timeline, filters, dependencies, an inspector with criteria and actions.
- Artifacts. Viewer for documents, frames, diffs, tables and ADRs, versions and compare, relations, provenance, AI involvement, knowledge and the decision log.
- Execution. Runs grouped by cloud sandbox and local companion, run detail with trace, companions that go offline and pause local runs, Settings > Execution environments.
- Automations, Integrations, Team and budget, Settings.

## Simulated versus real

| Area | In the prototype |
| --- | --- |
| Agents, runs, plans, critics | Simulated. A timer advances scripted steps; plans come from the `playbook` each capability manifest declares in `src/data/capabilities.ts`, and `src/lib/compose.ts` only orders and instantiates them. The prototype calls no model. |
| Capability install, activation, upgrade | Simulated state changes. The prototype fetches no package. |
| Connectors, MCP servers, sign-in | Simulated. It uses no credentials and makes no network calls. |
| Exports, invitations, notifications, emails | Simulated. A toast says nothing was sent or written. |
| Local companion | Simulated. The pairing command is illustrative. |
| Navigation composition, permissions intersection, policy shadow mode, budgets | Real logic over sample data. |
| Persistence | Real, in this browser's `localStorage` only. |

Controls whose effect is simulated carry a small "info" note in the UI.

## Known limitations

- Table views a capability contributes (Sources, Evidence, Quality and the like) show seeded rows; they do not grow as new objectives run. Views bound to artifact types do.
- Navigation does not yet filter entries by the viewer's permissions (Spec 6.3 step 4), so Act as shows the same menu.

- One user per browser; Act as switches the persona instead of signing in.
- Search in Ask or jump covers sample objects only; Ask answers are canned.
- Workflow definitions are shown and editable but not parsed or executed.
- Unbinding a resource and reordering sidebar entries are not built.
- Visual checks were done at 1440, 1024 and 390 pixels wide; other widths may need polish.
