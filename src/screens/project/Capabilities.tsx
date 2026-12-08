"use client";
/*
 * Capabilities (Phase 3 Section 7.12): installed and catalog packages under one contract, the
 * detail of what a package composes and can access, install requests, upgrades with a
 * permission diff, and activation or deactivation in a project.
 */
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Dialog, Menu, MenuItem, useConfirm } from "@/components/ui/overlay";
import { CapMark, Empty, SimNote, Tabs } from "@/components/ui/primitives";
import { CAPABILITIES, capById } from "@/data/capabilities";
import { personById } from "@/data/people";
import type { Capability, CapId, Project } from "@/data/types";
import { capFromSlug, capSlug, markerVar, resourceKindLabel } from "@/lib/nav";
import { plural } from "@/lib/format";
import { R, useRouter, type Route } from "@/lib/router";
import { capsInstalled, isActive, useStore, workspaceProjects, type State } from "@/state/store";

type Filter = "all" | "factory" | "native" | "connector-pack" | "runtime-adapter";
type DetailTab = "composes" | "access" | "dependencies" | "versions" | "where";

const KIND_LABEL: Record<Capability["kind"], string> = {
  native: "native capability",
  factory: "factory",
  "connector-pack": "connector pack",
  "runtime-adapter": "runtime adapter",
};

export const isAdmin = (s: State) => personById(s.persona).role === "Workspace admin";

function CapSquare({ cap, size = 40 }: { cap: Capability; size?: number }) {
  const outline = cap.kind === "connector-pack" || cap.kind === "runtime-adapter";
  return (
    <span aria-hidden style={{ width: size, height: size, flex: "none", borderRadius: 8, border: "1px solid var(--line-strong)", background: "var(--surface-2)", display: "grid", placeItems: "center" }}>
      {outline ? (
        <Icon name={cap.kind === "connector-pack" ? "plug" : "kbd"} size={size * 0.42} style={{ color: "var(--text-2)" }} />
      ) : (
        <span style={{ width: size * 0.36, height: size * 0.36, borderRadius: 3, background: markerVar(cap.marker) }} />
      )}
    </span>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="pn" style={{ padding: "12px 14px" }}>
      <div className="lb" style={{ marginBottom: 8 }}>{title}</div>
      {children}
    </div>
  );
}

/** Install request (member) or consent-and-install (admin) dialog. */
export function InstallDialog({ cap, open, onClose, projectId }: { cap: Capability; open: boolean; onClose: () => void; projectId?: string }) {
  const { state, dispatch } = useStore();
  const admin = isAdmin(state);
  const projects = workspaceProjects(state);
  const [reason, setReason] = useState("");
  const [pid, setPid] = useState(projectId ?? projects[0]?.id ?? "");
  return (
    <Dialog
      open={open}
      onClose={onClose}
      eyebrow={admin ? "Workspace admin" : "Request install"}
      title={admin ? `Consent to ${cap.name} ${cap.latest}` : `Ask to install ${cap.name}`}
      width={520}
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          {admin ? (
            <button type="button" className="btn btn-primary" onClick={() => (dispatch({ type: "cap-install", capId: cap.id }), onClose())}>
              Consent and install
            </button>
          ) : (
            <button type="button" className="btn btn-primary" disabled={!pid} onClick={() => (dispatch({ type: "cap-request-install", projectId: pid, capId: cap.id, reason: reason.trim() || `Needed for ${projects.find((p) => p.id === pid)?.name}` }), onClose())}>
              Send request
            </button>
          )}
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ color: "var(--text-2)" }}>
          {admin
            ? "Installing makes it available to every project in the workspace. Each project owner still activates it and grants scopes per project."
            : "Installing is a workspace decision. Tomás Reyes, the workspace admin, sees your request in My Attention."}
        </div>
        <div>
          <div className="lb" style={{ marginBottom: 6 }}>It asks for</div>
          {cap.permissions.map((x) => (
            <div key={x.id} style={{ display: "flex", gap: 8, padding: "4px 0", alignItems: "flex-start" }}>
              <Icon name={x.neverByDefault ? "x" : x.consequential ? "lock" : "check"} size={13} style={{ marginTop: 3, color: x.neverByDefault ? "var(--text-3)" : x.consequential ? "var(--waiting)" : "var(--passed)" }} />
              <span style={{ flex: 1 }}>
                {x.plain}
                {x.neverByDefault && <span style={{ color: "var(--text-3)" }}> (not consented by default)</span>}
              </span>
              <span className="mo" style={{ color: "var(--text-3)", fontSize: 11 }}>{x.scope}</span>
            </div>
          ))}
          {cap.egress.length > 0 && (
            <div className="mo" style={{ marginTop: 8, fontSize: 11.5, color: "var(--text-2)" }}>EGRESS {cap.egress.join(" · ")}</div>
          )}
        </div>
        {!admin && (
          <>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="lb">For project</span>
              <select className="ip" value={pid} onChange={(e) => setPid(e.target.value)}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="lb">Why this project needs it</span>
              <textarea className="ip" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Send usability test invitations from the clinic number" />
            </label>
          </>
        )}
        <SimNote>Installing is simulated. No package is downloaded and no credentials are created.</SimNote>
      </div>
    </Dialog>
  );
}

function UpgradeDialog({ cap, open, onClose }: { cap: Capability; open: boolean; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const admin = isAdmin(state);
  const inst = capsInstalled(state).find((i) => i.capId === cap.id);
  const next = cap.versions.find((v) => v.v === cap.latest);
  const affected = workspaceProjects(state).filter((p) => p.capabilities.some((c) => c.capId === cap.id));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      eyebrow={`${cap.name} ${inst?.version} to ${cap.latest}`}
      title={`Update ${cap.latest} asks for more`}
      width={520}
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Not now</button>
          {admin ? (
            <button type="button" className="btn btn-primary" onClick={() => (dispatch({ type: "cap-upgrade", capId: cap.id }), onClose())}>
              Consent and roll out
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => (dispatch({ type: "toast", toast: { text: `Asked Tomás Reyes to review ${cap.name} ${cap.latest}`, tone: "info" } }), onClose())}>
              Ask Tomás to review
            </button>
          )}
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div>{next?.note}.</div>
        <div style={{ color: "var(--text-2)" }}>
          Because access grows, an admin must consent again and each project owner must re-grant. Until then, projects stay on {inst?.version}.
        </div>
        <div className="pn" style={{ padding: 12 }}>
          <div className="lb" style={{ marginBottom: 6 }}>Permission diff</div>
          {(next?.grows ?? ["no new access"]).map((g) => (
            <div key={g} className="mo" style={{ color: "var(--passed)", fontSize: 12 }}>+ {g}</div>
          ))}
        </div>
        <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Rolls out to {plural(affected.length, "project")}: {affected.map((p) => p.name).join(", ")}.</div>
      </div>
    </Dialog>
  );
}

function Detail({ cap, project }: { cap: Capability; project?: Project }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const [tab, setTab] = useState<DetailTab>("composes");
  const [install, setInstall] = useState(false);
  const [upgrade, setUpgrade] = useState(false);
  const { confirm, node } = useConfirm();
  const admin = isAdmin(state);
  const inst = capsInstalled(state).find((i) => i.capId === cap.id);
  const ac = project?.capabilities.find((c) => c.capId === cap.id);
  const activeHere = !!ac && ac.status === "active";
  const pending = state.installRequests.find((r) => r.capId === cap.id && r.status === "pending");
  const update = inst && inst.version !== "native" && inst.version !== cap.latest;
  const projects = workspaceProjects(state);
  const firstView = project && cap.nav.find((n) => !n.whenResource || project.resources.some((r) => r.kind === n.whenResource));

  function deactivate() {
    if (!project) return;
    const views = cap.nav;
    const agents = state.agents.filter((a) => a.capId === cap.id && project.agentIds.includes(a.id));
    const open = project.workItems.filter((w) => w.capId === cap.id && !["done", "cancelled", "failed"].includes(w.status));
    const running = project.objectives.flatMap((o) => o.steps).filter((st) => st.capId === cap.id && (st.status === "running" || st.status === "approved"));
    confirm({
      title: `Deactivate ${cap.name} in ${project.name}?`,
      confirm: "Deactivate",
      danger: true,
      body: (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div>Nothing is deleted. Artifacts, decisions and the audit log stay readable.</div>
          <ul style={{ listStyle: "disc", margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
            <li>{plural(views.length, "view")} leave the project menu: {views.map((v) => v.label).join(", ") || "none"}</li>
            <li>{plural(agents.length, "agent")} leave this project and are suspended where no other project uses them</li>
            <li>{plural(open.length, "open work item")} wait for a decision in My Attention</li>
            <li>{plural(running.length, "running or approved step")} pause and are kept</li>
          </ul>
        </div>
      ),
      run: () => dispatch({ type: "cap-deactivate", projectId: project.id, capId: cap.id }),
    });
  }

  const actions: ReactNode[] = [];
  if (cap.id === "core") actions.push(<span key="core" className="chip">Always on</span>);
  else if (!inst) {
    if (pending) actions.push(<span key="req" className="chip" style={{ color: "var(--waiting)" }}>Requested · waits for Tomás Reyes</span>);
    if (admin) actions.push(<button key="ins" type="button" className="btn btn-primary" onClick={() => setInstall(true)}>{pending ? "Review request" : "Consent and install"}</button>);
    else if (!pending) actions.push(<button key="ask" type="button" className="btn btn-primary" onClick={() => setInstall(true)}>Request install</button>);
  } else if (project) {
    if (activeHere) {
      if (firstView) actions.push(<button key="open" type="button" className="btn" onClick={() => go(R.view(project.id, capSlug(cap.id), firstView.id))}>Open {firstView.label}</button>);
      if (cap.nav.length || cap.kind === "factory") actions.push(<button key="de" type="button" className="btn btn-danger" onClick={deactivate}>Deactivate</button>);
    } else actions.push(<button key="act" type="button" className={update ? "btn" : "btn btn-primary"} onClick={() => go(R.p(project.id, "activate", capSlug(cap.id)))}>{ac ? "Reactivate" : "Activate in this project"}</button>);
  } else {
    const candidates = projects.filter((p) => !isActive(p, cap.id));
    actions.push(
      <Menu key="lib" label="Activate in a project" align="right" width={240} trigger={(t) => (<button type="button" className="btn" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" disabled={!candidates.length}>Activate in a project</button>)}>
        {(close) => candidates.map((p) => (
          <MenuItem key={p.id} icon="proj" onSelect={() => (close(), go(R.p(p.id, "activate", capSlug(cap.id))))}>{p.name}</MenuItem>
        ))}
      </Menu>,
    );
  }
  if (update) actions.push(<button key="up" type="button" className="btn btn-primary" onClick={() => setUpgrade(true)}>Review update {cap.latest}</button>);

  const activeIn = projects.filter((p) => isActive(p, cap.id));
  return (
    <div className="scroll" style={{ flex: 1, minWidth: 0, padding: "22px 28px 40px" }}>
      <header style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
        <CapSquare cap={cap} size={44} />
        <div style={{ flex: 1, minWidth: 260 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h1 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>{cap.name}</h1>
            <span className="chip">{KIND_LABEL[cap.kind]}</span>
            {activeHere && <span className="chip" style={{ color: "var(--passed)" }}>active here</span>}
            {ac?.status === "suspended" && <span className="chip" style={{ color: "var(--waiting)" }}>deactivated here</span>}
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-2)", marginTop: 4 }}>
            {cap.packageId} · {cap.publisher}
            {cap.verified ? " · signed" : ""}
            {inst ? ` · installed ${inst.version} by ${inst.installedBy === "Platform" ? "the platform" : personById(inst.installedBy).name}` : " · not installed"}
          </div>
          <p style={{ margin: "10px 0 0", maxWidth: 620, color: "var(--text-2)" }}>{cap.description}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{actions}</div>
      </header>

      <div style={{ marginTop: 18 }}>
        <Tabs
          label="Capability detail"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "composes", label: "What it composes" },
            { id: "access", label: "Access" },
            { id: "dependencies", label: "Dependencies" },
            { id: "versions", label: "Versions" },
            { id: "where", label: "Where active", count: activeIn.length },
          ]}
        />
      </div>

      {tab === "composes" && (
        <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 12 }}>
            <Panel title="Capabilities inside">
              {cap.inside.map((x) => (
                <div key={x.pkg} className="mo" style={{ fontSize: 12, padding: "2px 0", color: x.shared ? "var(--text-3)" : undefined }}>
                  {x.pkg} {x.version}
                  {x.shared ? ", shared" : ""}
                </div>
              ))}
            </Panel>
            <Panel title="Agent team template">
              {cap.agentTemplates.length === 0 && <div style={{ color: "var(--text-3)" }}>No agents. Agents call it as a tool.</div>}
              {cap.agentTemplates.map((t) => (
                <div key={t} style={{ display: "flex", alignItems: "center", gap: 8, padding: "3px 0" }}>
                  <span className={/critic|validator/i.test(t) ? "ag cr" : /team|scouts/i.test(t) ? "ag tm" : "ag"} style={{ width: 20, height: 20, fontSize: 8.5 }}>
                    {t.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                  </span>
                  {t}
                </div>
              ))}
            </Panel>
            <Panel title="Playbooks">
              {cap.playbooks.length === 0 && <div style={{ color: "var(--text-3)" }}>None</div>}
              {cap.playbooks.map((x) => (
                <div key={x} style={{ padding: "2px 0" }}>{x}</div>
              ))}
            </Panel>
            <Panel title="Work and artifact types">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {cap.workTypes.length + cap.artifactTypes.length === 0 && <span style={{ color: "var(--text-3)" }}>None</span>}
                {[...cap.workTypes, ...cap.artifactTypes.filter((a) => !cap.workTypes.includes(a))].map((x) => (
                  <span key={x} className="chip mo" style={{ fontSize: 11 }}>{x}</span>
                ))}
              </div>
            </Panel>
            <Panel title="Evaluators">
              {cap.evaluators.length === 0 && <div style={{ color: "var(--text-3)" }}>None</div>}
              {cap.evaluators.map((e) => (
                <div key={e.name} style={{ padding: "2px 0" }}>
                  {e.name} <span style={{ color: "var(--text-3)" }}>({e.kind})</span>
                </div>
              ))}
            </Panel>
            <Panel title="Views, workflows, policies">
              <div style={{ padding: "2px 0" }}>{cap.nav.length ? `${plural(cap.nav.length, "view")}: ${cap.nav.map((n) => n.label).join(", ")}` : "No views of its own"}</div>
              {cap.workflows.map((w) => (
                <div key={w} style={{ padding: "2px 0" }}>Workflow: {w}</div>
              ))}
              {cap.policies.map((w) => (
                <div key={w} style={{ padding: "2px 0" }}>Policy: {w}</div>
              ))}
            </Panel>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: update ? "minmax(0,1fr) minmax(0,1fr)" : "1fr", gap: 16 }} className="split-2">
            <section>
              <h2 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 600 }}>What it can access</h2>
              <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6, color: "var(--text-2)", listStyle: "disc" }}>
                {cap.permissions.map((x) => (
                  <li key={x.id}>{x.plain}</li>
                ))}
              </ul>
            </section>
            {update && (
              <section className="pn" style={{ padding: 14, borderColor: "var(--waiting)" }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600 }}>
                  <Icon name="up" size={14} style={{ color: "var(--waiting)" }} />
                  Update {cap.latest} asks for more
                </div>
                <div style={{ marginTop: 6, color: "var(--text-2)", fontSize: 12.5 }}>
                  {cap.versions[0].note}. Because access grows, an admin must consent again and each project owner must re-grant. Until then, projects stay on {inst?.version}.
                </div>
                {(cap.versions[0].grows ?? []).map((g) => (
                  <div key={g} className="mo" style={{ marginTop: 8, fontSize: 12, color: "var(--passed)" }}>+ {g}</div>
                ))}
                <button type="button" className="btn btn-sm" style={{ marginTop: 10 }} onClick={() => setUpgrade(true)}>Review update</button>
              </section>
            )}
          </div>
        </div>
      )}

      {tab === "access" && (
        <div style={{ marginTop: 16 }}>
          <table className="tb" style={{ width: "100%" }}>
            <thead>
              <tr>
                <th>Scope</th>
                <th>Workspace consent</th>
                {project && <th>{project.name}</th>}
              </tr>
            </thead>
            <tbody>
              {cap.permissions.map((x) => {
                const consented = inst?.consented.includes(x.id);
                const granted = ac?.granted.includes(x.id);
                return (
                  <tr key={x.id}>
                    <td>
                      <div style={{ color: x.neverByDefault ? "var(--text-3)" : undefined }}>{x.plain}</div>
                      <div className="mo" style={{ fontSize: 11, color: "var(--text-3)" }}>
                        {x.scope}
                        {x.consequential ? " · consequential" : ""}
                      </div>
                    </td>
                    <td style={{ color: consented ? "var(--passed)" : "var(--text-3)" }}>{!inst ? "not installed" : consented ? "consented" : "not consented"}</td>
                    {project && <td style={{ color: granted ? "var(--text)" : "var(--text-3)" }}>{!ac ? "not active" : granted ? (x.consequential ? "granted, approval each time" : "granted") : "not granted"}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="pn mo" style={{ marginTop: 12, padding: "10px 12px", fontSize: 12 }}>
            <span className="lb">Egress </span> {cap.egress.length ? cap.egress.join(" · ") : "none"}
          </div>
          <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--text-3)" }}>An agent can only do what every layer allows: workspace consent, project grants, the manifest, its own profile and the plan step.</div>
        </div>
      )}

      {tab === "dependencies" && (
        <div style={{ marginTop: 16, display: "grid", gap: 16, gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }} className="split-2">
          <Panel title="Packages it depends on">
            {cap.dependencies.length === 0 && <div style={{ color: "var(--text-3)" }}>None</div>}
            {cap.dependencies.map((d) => (
              <div key={d.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "3px 0" }}>
                <Icon name={d.satisfied ? "check" : "tri"} size={13} style={{ color: d.satisfied ? "var(--passed)" : "var(--waiting)" }} />
                <span style={{ flex: 1 }}>{d.id}</span>
                <span className="mo" style={{ color: "var(--text-3)" }}>{d.range}</span>
              </div>
            ))}
          </Panel>
          <Panel title={project ? `Resources in ${project.name}` : "Resources a project binds"}>
            {cap.requires.length === 0 && <div style={{ color: "var(--text-3)" }}>Needs no resource</div>}
            {cap.requires.map((r) => {
              const bound = project?.resources.filter((x) => x.kind === r.kind) ?? [];
              return (
                <div key={r.kind} style={{ display: "flex", gap: 8, alignItems: "center", padding: "3px 0" }}>
                  {project && <Icon name={bound.length ? "check" : "tri"} size={13} style={{ color: bound.length ? "var(--passed)" : "var(--waiting)" }} />}
                  <span style={{ flex: 1 }}>
                    {r.label}
                    {project && <span style={{ color: "var(--text-3)" }}> · {bound.length ? bound.map((b) => b.name).join(", ") : "none bound"}</span>}
                  </span>
                  {project && !bound.length && (
                    <button type="button" className="btn btn-sm" onClick={() => go(R.p(project.id, "integrations", "bind", r.kind.replace(/-/g, "")))}>Bind one</button>
                  )}
                </div>
              );
            })}
            <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-3)" }}>Views that need a resource appear only once one is bound: {cap.nav.filter((n) => n.whenResource).map((n) => `${n.label} (${resourceKindLabel(n.whenResource!)})`).join(", ") || "none"}.</div>
          </Panel>
        </div>
      )}

      {tab === "versions" && (
        <div style={{ marginTop: 16, maxWidth: 640 }}>
          {cap.versions.map((v) => (
            <div key={v.v} style={{ display: "flex", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
              <span className="mo" style={{ width: 60, flex: "none" }}>{v.v}</span>
              <span style={{ flex: 1 }}>
                {v.note}
                {v.grows?.map((g) => (
                  <span key={g} className="mo" style={{ display: "block", fontSize: 11.5, color: "var(--passed)" }}>+ {g}</span>
                ))}
              </span>
              <span style={{ color: "var(--text-3)" }}>{v.date}</span>
              {inst?.version === v.v && <span className="chip">installed</span>}
            </div>
          ))}
        </div>
      )}

      {tab === "where" && (
        <div style={{ marginTop: 16, maxWidth: 640 }}>
          {projects.map((p) => {
            const c = p.capabilities.find((x) => x.capId === cap.id);
            return (
              <div key={p.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
                <span style={{ flex: 1 }}>{p.name}</span>
                <span style={{ color: c?.status === "active" ? "var(--passed)" : "var(--text-3)" }}>{c ? `${c.status} · ${c.version}` : "not active"}</span>
                <button type="button" className="btn btn-sm" onClick={() => go(R.p(p.id, "capabilities", capSlug(cap.id)))}>Open</button>
              </div>
            );
          })}
        </div>
      )}

      <InstallDialog key={`i-${install}`} cap={cap} open={install} onClose={() => setInstall(false)} projectId={project?.id} />
      <UpgradeDialog cap={cap} open={upgrade} onClose={() => setUpgrade(false)} />
      {node}
    </div>
  );
}

/** Shared by the project's Capabilities surface and the workspace catalog. */
export function CapabilityBrowser({ project, selected, base }: { project?: Project; selected?: CapId; base: (slug?: string) => Route }) {
  const { state } = useStore();
  const { go } = useRouter();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const installs = capsInstalled(state);
  const projects = workspaceProjects(state);
  const match = (c: Capability) => (filter === "all" || c.kind === filter) && (!q || `${c.name} ${c.summary} ${c.packageId}`.toLowerCase().includes(q.toLowerCase()));
  const installed = CAPABILITIES.filter((c) => installs.some((i) => i.capId === c.id) && match(c));
  const catalog = CAPABILITIES.filter((c) => !installs.some((i) => i.capId === c.id) && match(c));
  const fallback = project?.capabilities.find((c) => c.capId !== "core" && c.status === "active")?.capId ?? installed.find((c) => c.id !== "core")?.id ?? "core";
  const cap = capById(selected ?? fallback);
  const requests = state.installRequests.filter((r) => r.status === "pending");

  const row = (c: Capability) => {
    const inst = installs.find((i) => i.capId === c.id);
    const n = projects.filter((p) => isActive(p, c.id)).length;
    const pending = requests.some((r) => r.capId === c.id);
    const update = inst && inst.version !== "native" && inst.version !== c.latest;
    const here = project && isActive(project, c.id);
    const sub = inst
      ? `${KIND_LABEL[c.kind]} · ${inst.version === "native" ? "native" : inst.version} · ${here ? "active here" : n ? `active in ${plural(n, "project")}` : c.kind === "factory" ? "not active anywhere" : "workspace-wide"}`
      : `${KIND_LABEL[c.kind]} · ${c.publisher}`;
    return (
      <button key={c.id} type="button" role="option" aria-selected={cap.id === c.id} className="ni" onClick={() => go(base(capSlug(c.id)))} style={{ alignItems: "flex-start", padding: "7px 10px", minHeight: 0, background: cap.id === c.id ? "var(--surface-3)" : undefined }}>
        <span style={{ marginTop: 5 }}>{c.kind === "connector-pack" || c.kind === "runtime-adapter" ? <Icon name={c.kind === "connector-pack" ? "plug" : "kbd"} size={12} /> : <CapMark capId={c.id} size={8} />}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", color: "var(--text)" }}>{c.name}</span>
          <span style={{ display: "block", fontSize: 11.5, color: "var(--text-3)" }}>{sub}</span>
        </span>
        {update && <span className="mo" style={{ color: "var(--waiting)", fontSize: 11 }}>update</span>}
        {pending && <span className="chip" style={{ fontSize: 11 }}>requested</span>}
      </button>
    );
  };

  return (
    <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
      <section aria-label="Capabilities" className="hide-sm" style={{ width: 320, flex: "none", borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ padding: "18px 16px 8px" }}>
          <h1 style={{ margin: "0 0 12px", fontSize: 20, fontWeight: 600 }}>{project ? "Capabilities" : "Capability catalog"}</h1>
          <input className="ip" style={{ width: "100%" }} placeholder="Search the catalog and installed" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search capabilities" />
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 10 }}>
            {(
              [
                ["all", "All"],
                ["factory", "Factories"],
                ["native", "Native"],
                ["connector-pack", "Connector packs"],
                ["runtime-adapter", "Runtime adapters"],
              ] as [Filter, string][]
            ).map(([id, l]) => (
              <button key={id} type="button" className="chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="scroll" role="listbox" aria-label="Capabilities" style={{ flex: 1, padding: "0 8px 12px" }}>
          <div className="lb" style={{ padding: "10px 8px 4px" }}>Installed in workspace · {installed.length}</div>
          {installed.map(row)}
          <div className="lb" style={{ padding: "14px 8px 4px" }}>Catalog · not installed</div>
          {catalog.map(row)}
          {installed.length + catalog.length === 0 && <Empty icon="search" title="Nothing matches">Try another word or clear the filter.</Empty>}
          {requests.length > 0 && (
            <div style={{ margin: "14px 4px 0", padding: 12, borderRadius: 8, border: "1px dashed var(--line-strong)" }}>
              <div className="lb">Install requests</div>
              {requests.map((r) => {
                const att = state.attention.find((a) => a.requestId === r.id);
                return (
                  <div key={r.id} style={{ marginTop: 8, fontSize: 12.5 }}>
                    <div>{capById(r.capId).name} for {state.projects.find((p) => p.id === r.projectId)?.name}</div>
                    <div style={{ color: "var(--text-3)" }}>asked by {personById(r.requestedBy).name} · {r.at}</div>
                    {att && isAdmin(state) && (
                      <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", fontSize: 12.5 }} onClick={() => go(R.attention(att.id))}>
                        Decide in My Attention
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
      <Detail key={cap.id} cap={cap} project={project} />
    </div>
  );
}

export function Capabilities({ project }: { project: Project }) {
  const { route } = useRouter();
  const { state } = useStore();
  const a = route.name === "project" ? route.a : undefined;
  const sel = a === "catalog" ? CAPABILITIES.find((c) => !capsInstalled(state).some((i) => i.capId === c.id))?.id : capFromSlug(a);
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <NarrowPicker project={project} selected={sel} />
      <CapabilityBrowser project={project} selected={sel} base={(slug) => R.p(project.id, "capabilities", slug)} />
    </div>
  );
}

/** Below 768px the list column hides; a select keeps every capability reachable. */
export function NarrowPicker({ project, selected, toRoute }: { project?: Project; selected?: CapId; toRoute?: (slug: string) => Route }) {
  const { go } = useRouter();
  return (
    <div className="show-sm" style={{ padding: "10px 16px", borderBottom: "1px solid var(--line)" }}>
      <select className="ip" style={{ width: "100%" }} aria-label="Choose a capability" value={selected ? capSlug(selected) : ""} onChange={(e) => go(toRoute ? toRoute(e.target.value) : R.p(project!.id, "capabilities", e.target.value))}>
        <option value="" disabled>Choose a capability</option>
        {CAPABILITIES.map((c) => (
          <option key={c.id} value={capSlug(c.id)}>{c.name}</option>
        ))}
      </select>
    </div>
  );
}

