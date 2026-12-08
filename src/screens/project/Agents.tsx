"use client";
/*
 * Agents (Phase 3 Section 7.10): the registry, the inspector with the permission intersection,
 * creating an agent from a description, editing, suspending, teams and run history.
 * Shared by the project surface and the workspace agent library.
 */
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Dialog, Drawer, Menu, MenuItem, useConfirm } from "@/components/ui/overlay";
import { AgentShape, CapMark, Empty, PersonAvatar, SimNote, Tabs } from "@/components/ui/primitives";
import { capById } from "@/data/capabilities";
import { PEOPLE, personById } from "@/data/people";
import type { Agent, PermissionRow, Project } from "@/data/types";
import { money, plural } from "@/lib/format";
import { useNarrow } from "@/lib/useMedia";
import { R, useRouter, type Route } from "@/lib/router";
import { useStore, workspaceProjects } from "@/state/store";

type ListTab = "agents" | "teams" | "runs";
type InspTab = "profile" | "instructions" | "tools" | "permissions" | "limits" | "scorecard";
const COLS: (keyof Omit<PermissionRow, "set" | "note">)[] = ["read", "test", "find", "comment", "write"];

const fromLabel = (a: Agent) => (a.capId === "workspace" ? "Workspace" : capById(a.capId).short);

function cell(v: boolean | null) {
  if (v === null) return <span style={{ color: "var(--text-3)" }}>n/a</span>;
  return <span style={{ color: v ? "var(--passed)" : "var(--text-3)" }}>{v ? "yes" : "no"}</span>;
}

function EditDialog({ agent, open, onClose }: { agent: Agent; open: boolean; onClose: () => void }) {
  const { dispatch } = useStore();
  const [instructions, setInstructions] = useState(agent.instructions);
  const [model, setModel] = useState(agent.model);
  const [perRun, setPerRun] = useState(agent.limits.perRun);
  const [minutes, setMinutes] = useState(agent.limits.minutes);
  const [location, setLocation] = useState(agent.location);
  const [sponsor, setSponsor] = useState(agent.sponsorId);
  const draft = agent.status === "draft";
  return (
    <Dialog
      open={open}
      onClose={onClose}
      eyebrow={draft ? "Draft agent" : `${agent.name} ${agent.version}`}
      title={draft ? "Review the draft" : `Edit ${agent.name}`}
      width={560}
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              dispatch({ type: "agent-update", id: agent.id, patch: { instructions, model, limits: { ...agent.limits, perRun, minutes }, location, sponsorId: sponsor, ...(draft ? { status: "active" as const } : {}) } });
              onClose();
            }}
          >
            {draft ? "Save and activate" : "Save as new version"}
          </button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="lb">Instructions</span>
          <textarea className="ip" rows={5} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="lb">Model</span>
            <select className="ip" value={model} onChange={(e) => setModel(e.target.value)}>
              {["A-large", "A-medium", "B-large", "B-medium", "C-small"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="lb">Sponsor</span>
            <select className="ip" value={sponsor} onChange={(e) => setSponsor(e.target.value)}>
              {PEOPLE.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="lb">Limit per run (USD)</span>
            <input className="ip" type="number" min={1} value={perRun} onChange={(e) => setPerRun(Number(e.target.value) || 1)} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="lb">Minutes per run</span>
            <input className="ip" type="number" min={1} value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 1)} />
          </label>
        </div>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="lb">Where it may run</span>
          <select className="ip" value={location} onChange={(e) => setLocation(e.target.value as Agent["location"])}>
            <option value="cloud only">Cloud only</option>
            <option value="local allowed">Local allowed</option>
            <option value="policy decides">Policy decides</option>
          </select>
        </label>
        {agent.kind === "critic" && model.startsWith("A") && <div style={{ color: "var(--waiting)", fontSize: 12.5 }}>Policy prefers critics from a different model family than the agents they review.</div>}
        <SimNote>Saving creates a new version. Runs that already started keep the version they started with.</SimNote>
      </div>
    </Dialog>
  );
}

function NewAgentDialog({ open, onClose, project, onCreated }: { open: boolean; onClose: () => void; project?: Project; onCreated: (id: string) => void }) {
  const { state, dispatch } = useStore();
  const [text, setText] = useState("");
  const ideas = ["A reviewer that checks API changes against our style guide", "An agent that drafts release notes from merged changes", "A critic that checks reports for unsupported claims"];
  const create = () => {
    if (!text.trim()) return;
    const id = `na${state.seq + 1}`;
    dispatch({ type: "agent-create", id, description: text, projectId: project?.id });
    onCreated(id);
    setText("");
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      eyebrow={project ? `New agent for ${project.name}` : "New workspace agent"}
      title="Describe the agent"
      width={540}
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!text.trim()} onClick={create}>Draft it</button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ color: "var(--text-2)" }}>Say what it should do. A draft profile appears for you to review: instructions, tools, permissions and limits. Nothing runs until you save it as its sponsor.</div>
        <textarea className="ip" rows={3} autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && create()} placeholder="A reviewer that checks API changes against our style guide" aria-label="Describe the agent" />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {ideas.map((i) => (
            <button key={i} type="button" className="chip" onClick={() => setText(i)}>{i}</button>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

function Inspector({ agent, project, onClose }: { agent: Agent; project?: Project; onClose?: () => void }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const [tab, setTab] = useState<InspTab>(agent.status === "draft" ? "instructions" : "permissions");
  const [edit, setEdit] = useState(false);
  const { confirm, node } = useConfirm();
  const effective: PermissionRow = { set: "Effective", read: true, test: true, find: true, comment: true, write: true };
  for (const r of agent.permissions) for (const c of COLS) if (r[c] !== null) effective[c] = !!effective[c] && !!r[c];
  const step = project?.objectives.flatMap((o) => o.steps).find((s) => s.assignee.kind === "agent" && s.assignee.id === agent.id);
  const others = workspaceProjects(state).filter((p) => !agent.projectIds.includes(p.id));
  const runs = state.runs.filter((r) => r.agentId === agent.id);

  return (
    <aside aria-label={`${agent.name} details`} style={{ display: "flex", flexDirection: "column", minHeight: 0, height: "100%" }}>
      <div style={{ padding: "16px 18px 12px" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <AgentShape agent={agent} size={34} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 600 }}>{agent.name}</div>
            <div style={{ fontSize: 12, color: "var(--text-3)" }}>
              {agent.version}
              {agent.template ? ` · template from ${agent.template}` : " · made in this workspace"}
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setEdit(true)}>{agent.status === "draft" ? "Review" : "Edit"}</button>
          <Menu label="Agent actions" align="right" width={230} trigger={(t) => (<button type="button" className="ibtn" aria-label="More agent actions" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu"><Icon name="more" /></button>)}>
            {(close) => (
              <>
                {agent.status === "active" && (
                  <MenuItem icon="pause" onSelect={() => (close(), confirm({ title: `Suspend ${agent.name}?`, body: "It stops taking new work in every project. Running work finishes its current step and waits. Nothing is deleted.", confirm: "Suspend", danger: true, run: () => dispatch({ type: "agent-update", id: agent.id, patch: { status: "suspended" } }) }))}>
                    Suspend everywhere
                  </MenuItem>
                )}
                {agent.status === "suspended" && <MenuItem icon="play" onSelect={() => (close(), dispatch({ type: "agent-update", id: agent.id, patch: { status: "active" } }))}>Resume</MenuItem>}
                {project && agent.projectIds.includes(project.id) && <MenuItem icon="x" onSelect={() => (close(), dispatch({ type: "agent-bind", id: agent.id, projectId: project.id, bind: false }))}>Remove from {project.name}</MenuItem>}
                {others.map((p) => (
                  <MenuItem key={p.id} icon="plus" onSelect={() => (close(), dispatch({ type: "agent-bind", id: agent.id, projectId: p.id, bind: true }))}>Add to {p.name}</MenuItem>
                ))}
              </>
            )}
          </Menu>
          {onClose && (
            <button type="button" className="ibtn" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
          )}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
          <span className="chip">sponsor {personById(agent.sponsorId).name}</span>
          <span className="chip"><Icon name={agent.location === "local allowed" ? "laptop" : "cloud"} size={11} />{agent.location}</span>
          <span className="chip">{agent.mode === "autonomous" ? "autonomous mode" : "on behalf of a person"}</span>
          {agent.status !== "active" && <span className="chip" style={{ color: "var(--waiting)" }}>{agent.status}</span>}
        </div>
        {agent.status === "draft" && (
          <div className="proposed" style={{ marginTop: 12, padding: 12, borderRadius: 8 }}>
            <div style={{ fontWeight: 600 }}>Draft from your description</div>
            <div style={{ fontSize: 12.5, color: "var(--text-2)", marginTop: 4 }}>{agent.createdNote}</div>
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => dispatch({ type: "agent-update", id: agent.id, patch: { status: "active", sponsorId: state.persona } })}>Save with me as sponsor</button>
              <button type="button" className="btn btn-sm" onClick={() => setEdit(true)}>Change first</button>
            </div>
          </div>
        )}
      </div>
      <div style={{ padding: "0 18px" }}>
        <Tabs
          label="Agent detail"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "profile", label: "Profile" },
            { id: "instructions", label: "Instructions" },
            { id: "tools", label: "Tools" },
            { id: "permissions", label: "Permissions" },
            { id: "limits", label: "Limits" },
            { id: "scorecard", label: "Scorecard" },
          ]}
        />
      </div>
      <div className="scroll" style={{ flex: 1, padding: "14px 18px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
        {tab === "profile" && (
          <dl style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: "8px 12px", margin: 0 }}>
            <dt style={{ color: "var(--text-3)" }}>Role</dt>
            <dd style={{ margin: 0 }}>{agent.role}</dd>
            <dt style={{ color: "var(--text-3)" }}>From</dt>
            <dd style={{ margin: 0, display: "flex", gap: 6, alignItems: "center" }}><CapMark capId={agent.capId} size={7} />{agent.capId === "workspace" ? "Made in this workspace" : capById(agent.capId).name}</dd>
            {agent.kind === "team" && (
              <>
                <dt style={{ color: "var(--text-3)" }}>Team</dt>
                <dd style={{ margin: 0 }}>{plural(agent.members ?? 0, "member")} · {agent.pattern}</dd>
              </>
            )}
            <dt style={{ color: "var(--text-3)" }}>Sponsor</dt>
            <dd style={{ margin: 0, display: "flex", gap: 6, alignItems: "center" }}><PersonAvatar id={agent.sponsorId} size={18} />{personById(agent.sponsorId).name}</dd>
            <dt style={{ color: "var(--text-3)" }}>Projects</dt>
            <dd style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
              {agent.projectIds.length === 0 && <span style={{ color: "var(--text-3)" }}>None yet</span>}
              {agent.projectIds.map((id) => (
                <button key={id} type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => go(R.p(id, "agents", agent.id))}>{state.projects.find((p) => p.id === id)?.name}</button>
              ))}
            </dd>
            <dt style={{ color: "var(--text-3)" }}>Skills</dt>
            <dd style={{ margin: 0 }}>{agent.skills.join(", ") || "none"}</dd>
          </dl>
        )}
        {tab === "instructions" && (
          <>
            <div className="pn" style={{ padding: 12, whiteSpace: "pre-wrap" }}>{agent.instructions || "No instructions yet."}</div>
            <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{agent.context}</div>
          </>
        )}
        {tab === "tools" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {agent.tools.map((t) => (
              <div key={t} className="pn mo" style={{ padding: "8px 10px", fontSize: 12 }}>{t}</div>
            ))}
            {agent.tools.length === 0 && <div style={{ color: "var(--text-3)" }}>No tools.</div>}
            <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Tools are called through the tool gateway with short-lived tokens scoped to the run. Runtime adapters such as OpenCode are tools too.</div>
          </div>
        )}
        {tab === "permissions" && (
          <>
            <div style={{ color: "var(--text-2)" }}>
              What this agent can do is the overlap of six sets. No single layer can widen it.
              {step && project ? ` Shown for ${project.name}, plan step ${step.n}.` : ""}
            </div>
            <table className="tb" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Set</th>
                  {COLS.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {agent.permissions.map((r) => (
                  <tr key={r.set}>
                    <td style={{ color: r.note ? "var(--text-3)" : undefined }}>{r.set}</td>
                    {r.note ? <td colSpan={5} style={{ color: "var(--text-3)" }}>{r.note}</td> : COLS.map((c) => <td key={c}>{cell(r[c])}</td>)}
                  </tr>
                ))}
                <tr style={{ background: "var(--signal-soft)" }}>
                  <td style={{ fontWeight: 600 }}>Effective</td>
                  {COLS.map((c) => (
                    <td key={c} style={{ fontWeight: 600 }}>{cell(effective[c])}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </>
        )}
        {(tab === "limits" || tab === "permissions") && (
          <div className="pn" style={{ padding: 12 }}>
            <dl style={{ display: "grid", gridTemplateColumns: "90px 1fr", gap: "8px 12px", margin: 0 }}>
              <dt style={{ color: "var(--text-3)" }}>Model</dt>
              <dd style={{ margin: 0 }}>
                {agent.model}, fallback {agent.fallback}.{agent.kind === "critic" ? " Different family from the developer agents, as policy requires for critics." : ""}
              </dd>
              <dt style={{ color: "var(--text-3)" }}>Context</dt>
              <dd style={{ margin: 0 }}>{agent.context}</dd>
              <dt style={{ color: "var(--text-3)" }}>Limits</dt>
              <dd className="mo" style={{ margin: 0 }}>
                {money(agent.limits.perRun)} / run · {agent.limits.minutes} min · {agent.limits.delegation ? "may delegate" : "no delegation"}
              </dd>
            </dl>
          </div>
        )}
        {(tab === "scorecard" || tab === "permissions") && (
          <div>
            <div className="lb" style={{ marginBottom: 8 }}>Scorecard, last 30 days</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
              {agent.scorecard.map((s) => (
                <div key={s.label} className="pn" style={{ padding: "10px 12px" }}>
                  <div className="mo" style={{ fontSize: 17 }}>{s.value}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{s.sub || s.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
        {tab === "scorecard" && (
          <div>
            <div className="lb" style={{ margin: "6px 0 8px" }}>Run history</div>
            {agent.runs.length === 0 && <div style={{ color: "var(--text-3)" }}>No runs yet. The scorecard fills as its work is judged.</div>}
            {agent.runs.map((r) => {
              const live = runs.find((x) => x.id === r.id);
              return (
                <button key={r.id} type="button" className="ni" style={{ padding: "6px 8px" }} onClick={() => go(live ? R.p(live.projectId, "activity", r.id) : R.p(r.projectId, "activity"))}>
                  <span className="mo" style={{ color: "var(--text-3)", width: 48 }}>{r.id}</span>
                  <span style={{ flex: 1 }}>{r.title}</span>
                  <span style={{ color: r.outcome === "accepted" ? "var(--passed)" : r.outcome === "running" ? "var(--running)" : "var(--waiting)" }}>{r.outcome}</span>
                  <span className="mo" style={{ color: "var(--text-3)" }}>{money(r.cost, 2)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <EditDialog key={`${agent.id}-${agent.version}-${edit}`} agent={agent} open={edit} onClose={() => setEdit(false)} />
      {node}
    </aside>
  );
}

export function AgentRegistry({ project, selected, base }: { project?: Project; selected?: string; base: (id?: string) => Route }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const narrow = useNarrow();
  const [tab, setTab] = useState<ListTab>("agents");
  const [critics, setCritics] = useState(false);
  const [localOnly, setLocalOnly] = useState(false);
  const [source, setSource] = useState<string>("all");
  const [creating, setCreating] = useState(selected === "new");
  const scope = project ? state.agents.filter((a) => project.agentIds.includes(a.id) || (a.status === "draft" && a.projectIds.includes(project.id))) : state.agents;
  const sources = Array.from(new Set(scope.map((a) => a.capId)));
  const list = scope.filter((a) => (tab !== "teams" || a.kind === "team") && (!critics || a.kind === "critic") && (!localOnly || a.location === "local allowed") && (source === "all" || a.capId === source));
  const sel = state.agents.find((a) => a.id === selected);
  const suspendedHere = project ? state.agents.filter((a) => !project.agentIds.includes(a.id) && project.capabilities.some((c) => c.capId === a.capId && c.status === "suspended")) : [];
  const runs = state.runs.filter((r) => (project ? r.projectId === project.id : workspaceProjects(state).some((p) => p.id === r.projectId)));

  return (
    <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
      <section style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header style={{ padding: "18px 24px 0", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>{project ? "Agents" : "Agent library"}</h1>
          <span className="mo hide-sm" style={{ color: "var(--text-3)", fontSize: 11.5, flex: 1 }}>
            {project ? `${scope.length} on this project · ${state.agents.length} in the workspace library` : `${state.agents.length} agents · every one has a sponsor`}
          </span>
          {project && (
            <Menu label="Add from the library" align="right" width={260} trigger={(t) => (<button type="button" className="btn" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">Add from library</button>)}>
              {(close) => {
                const avail = state.agents.filter((a) => !project.agentIds.includes(a.id) && a.status !== "draft");
                return avail.length ? (
                  avail.map((a) => (
                    <MenuItem key={a.id} icon="agent" hint={fromLabel(a)} onSelect={() => (close(), dispatch({ type: "agent-bind", id: a.id, projectId: project.id, bind: true }), go(base(a.id)))}>
                      {a.name}
                    </MenuItem>
                  ))
                ) : (
                  <div style={{ padding: 10, color: "var(--text-3)" }}>Every library agent is already here.</div>
                );
              }}
            </Menu>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}><Icon name="plus" size={14} />New agent</button>
        </header>
        <div style={{ padding: "10px 24px 0", display: "flex", alignItems: "flex-end", gap: 10, flexWrap: "wrap" }}>
          <div style={{ flex: 1 }}>
            <Tabs label="Agents" value={tab} onChange={setTab} tabs={[{ id: "agents", label: "Agents" }, { id: "teams", label: "Teams", count: scope.filter((a) => a.kind === "team").length }, { id: "runs", label: "Runs", count: runs.length }]} />
          </div>
          {tab !== "runs" && (
            <div style={{ display: "flex", gap: 6, paddingBottom: 8 }}>
              <Menu label="Source" align="right" width={200} trigger={(t) => (<button type="button" className="chip" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu"><Icon name="filter" size={11} />{source === "all" ? "All sources" : source === "workspace" ? "Workspace" : capById(source).short}</button>)}>
                {(close) => (
                  <>
                    <MenuItem onSelect={() => (close(), setSource("all"))}>All sources</MenuItem>
                    {sources.map((s) => (
                      <MenuItem key={s} onSelect={() => (close(), setSource(s))}>{s === "workspace" ? "Workspace" : capById(s).name}</MenuItem>
                    ))}
                  </>
                )}
              </Menu>
              <button type="button" className="chip" aria-pressed={critics} onClick={() => setCritics(!critics)}>Critics</button>
              <button type="button" className="chip" aria-pressed={localOnly} onClick={() => setLocalOnly(!localOnly)}>Local allowed</button>
            </div>
          )}
        </div>
        <div className="scroll" style={{ flex: 1, padding: "0 24px 24px" }}>
          {tab !== "runs" ? (
            <>
              <table className="tb" style={{ width: "100%" }}>
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th className="hide-sm">From</th>
                    <th>Sponsor</th>
                    <th className="hide-md">Model</th>
                    <th className="hide-md">Projects</th>
                    <th>Accepted</th>
                    <th className="hide-sm">Per accepted</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((a) => (
                    <tr key={a.id} aria-selected={sel?.id === a.id} tabIndex={0} onClick={() => go(base(a.id))} onKeyDown={(e) => e.key === "Enter" && go(base(a.id))} style={{ cursor: "pointer", opacity: a.status === "suspended" ? 0.6 : 1 }} className={a.status === "draft" ? "proposed" : undefined}>
                      <td>
                        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          <AgentShape agent={a} size={24} />
                          <div>
                            <div style={{ fontWeight: 500 }}>{a.name}</div>
                            <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>
                              {a.status === "active" ? a.role : a.status}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="hide-sm"><span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><CapMark capId={a.capId} size={7} />{fromLabel(a)}</span></td>
                      <td><PersonAvatar id={a.sponsorId} size={20} /></td>
                      <td className="mo hide-md">{a.model}</td>
                      <td className="hide-md">{a.projectIds.length}</td>
                      <td>{a.accepted}</td>
                      <td className="mo hide-sm">{a.costPerAccepted ? money(a.costPerAccepted, a.costPerAccepted < 2 ? 2 : 0) : "n/a"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {list.length === 0 && <Empty icon="agent" title="No agents match">Clear a filter, or activate a capability that brings agents.</Empty>}
              {suspendedHere.length > 0 && (
                <section style={{ marginTop: 18 }}>
                  <div className="lb" style={{ marginBottom: 6 }}>Suspended in this project · not deleted</div>
                  {suspendedHere.map((a) => (
                    <button key={a.id} type="button" className="ni" style={{ padding: "6px 8px", opacity: 0.7 }} onClick={() => go(base(a.id))}>
                      <AgentShape agent={a} size={20} />
                      <span style={{ flex: 1 }}>{a.name}</span>
                      <span style={{ fontSize: 12, color: "var(--text-3)" }}>
                        {capById(a.capId).name} is deactivated here
                        {a.projectIds.length ? ` · still active in ${a.projectIds.map((id) => state.projects.find((x) => x.id === id)?.name).join(", ")}` : " · suspended"}
                      </span>
                    </button>
                  ))}
                </section>
              )}
              <div style={{ marginTop: 12, fontSize: 12.5, color: "var(--text-3)" }}>Runtime adapters such as OpenCode are tools that these agents call, so they are not listed here. Their cost and audit records go to the calling agent.</div>
            </>
          ) : (
            <table className="tb" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Run</th>
                  <th>Agent</th>
                  <th>Where</th>
                  <th>Status</th>
                  <th>Cost</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id} tabIndex={0} style={{ cursor: "pointer" }} onClick={() => go(R.p(r.projectId, "activity", r.id))} onKeyDown={(e) => e.key === "Enter" && go(R.p(r.projectId, "activity", r.id))}>
                    <td>
                      <span className="mo" style={{ color: "var(--text-3)" }}>{r.id}</span> {r.title}
                    </td>
                    <td>{state.agents.find((a) => a.id === r.agentId)?.name}</td>
                    <td><Icon name={r.location.kind === "local" ? "laptop" : "cloud"} size={12} /> {r.location.kind === "local" ? r.location.device : "cloud"}</td>
                    <td style={{ color: r.status === "running" ? "var(--running)" : r.status === "completed" ? "var(--passed)" : "var(--waiting)" }}>{r.status}</td>
                    <td className="mo">{money(r.cost, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
      {sel && !narrow && (
        <div style={{ width: 400, flex: "none", borderLeft: "1px solid var(--line)" }}>
          <Inspector key={sel.id} agent={sel} project={project} onClose={() => go(base())} />
        </div>
      )}
      {sel && narrow && (
        <Drawer open onClose={() => go(base())} title={sel.name} width={420}>
          <Inspector key={sel.id} agent={sel} project={project} />
        </Drawer>
      )}
      <NewAgentDialog open={creating} onClose={() => setCreating(false)} project={project} onCreated={(id) => go(base(id))} />
    </div>
  );
}

export function Agents({ project }: { project: Project }) {
  const { route } = useRouter();
  const a = route.name === "project" ? route.a : undefined;
  return <AgentRegistry project={project} selected={a} base={(id) => R.p(project.id, "agents", id)} />;
}
