# Requests to the design

These are pieces the prototype builds that no canvas artboard draws yet. Each was built from the canvas components and tokens.

- Design system artifact (all screens). No separate design system exists in Claude, so `src/styles/tokens.css` was transcribed by hand from the Foundations artboard. Please publish the design system so tokens can be generated.
- Activate wizard steps 1, 2, 4, 5 and 6 (Activate.dc.html). Only "Grant scopes" is drawn. The build adds Configure (default location, review depth, entry points), Bind resources (pick or "Bind later. Its views stay hidden until then."), Agents and sponsors (sponsor per agent), Policies and budget (policies only tighten, optional suggested budget) and Review with a Change link per row.
- Capability detail tabs Access, Dependencies, Versions and Where active (Marketplace.dc.html). Only "What it composes" is drawn.
- Install, upgrade and deactivate dialogs (Marketplace.dc.html). Admin "Consent and install", member "Request install" with a reason, "Update 2.4.0 asks for more" with the permission diff, and a deactivation confirm that lists views, agents, open work and paused steps, ending "Nothing is deleted."
- Capability view states (Main.dc.html sidebar entries). Empty view with an entry-point button, "needs a source collection" with Bind one, and "Software Factory is not active in Clinic booking launch" after deactivation.
- Agents: new agent from a description, edit dialog, "Suspended in this project · not deleted" section (Agents.dc.html).
- Integrations: Bind a resource and Add an MCP server dialogs (Resources.dc.html).
- Automations: New automation and Edit definition dialogs (Workflows.dc.html). New automation hands off to the Workbench.
- Team tabs Members, Roles, Policies, Budgets and Audit log, plus Invite (Governance.dc.html). Only Overview is drawn.
- Settings (avatar menu). Profile and preferences, Notifications, Execution environments, Shortcuts, Workspace (admins only).
- Workspace library (sidebar Workspace section). Capability catalog and Agent library without a project in scope.
- Signed-out screen and favicon. The favicon uses the logo mark on Graphite.
- Type: Inter replaces Instrument Serif and Instrument Sans (all screens, owner decision 2026-12-08). Headings that used the serif "intent" voice are Inter 600 at about 85% of the drawn size, with -0.015em tracking; JetBrains Mono stays for machine data. Project purpose lines and run outcomes are Inter 400. The sidebar footer shows "v12" in place of "composition v12" so it fits beside the run counts in Inter; its tooltip keeps the full label.
- New-entry marker in the sidebar (Main.dc.html capability groups). The build shows a small "NEW" pill (mono caps, signal-soft fill, signal-ink text) beside entries a capability just added, in place of a thin signal bar that read as broken next to the word.
- Run detail status chip (Execution.dc.html). The canvas draws "Running · step 6 of 9" for the booking prototype run, while the Workbench draws the same work as plan step 4 of 8. The build names the plan step the run serves, "Running · plan step 4 of 8", so the two surfaces count the same way. Please confirm or redraw.
- Delegate menu on the approval card (Attention.dc.html, Workbench approval dock). For approvals that are reversible, internal and low cost, the menu adds a section "Agents, under P-05" listing the project's agents (owner decision UQ-05). Choosing one records "Delegated to QA agent under P-05, on behalf of Nadia Haddad" in the audit log. Other approvals keep the note "External or irreversible approvals stay with people (UQ-05)."
