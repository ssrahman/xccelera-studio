"use client";
/*
 * Team and budget (Phase 3 Section 7.17): people and their sponsorships, roles, policies with
 * shadow mode, budgets with soft and hard limits, and the audit log.
 */
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Dialog, Menu, MenuItem, useConfirm } from "@/components/ui/overlay";
import { AgentShape, Meter, PersonAvatar, SimNote, Tabs } from "@/components/ui/primitives";
import { personById } from "@/data/people";
import type { Project } from "@/data/types";
import { money, pct } from "@/lib/format";
import { R, useRouter } from "@/lib/router";
import { useStore, workspaceProjects } from "@/state/store";

type Tab = "overview" | "members" | "roles" | "policies" | "budgets" | "audit";
const TABS: Tab[] = ["overview", "members", "roles", "policies", "budgets", "audit"];

function People({ p }: { p: Project }) {
  const { state } = useStore();
  const { go } = useRouter();
  const ids = Array.from(new Set([...p.memberIds, "tr"]));
  return (
    <table className="tb" style={{ width: "100%" }}>
      <thead>
        <tr>
          <th>Member</th>
          <th>Workspace role</th>
          <th>Sponsors</th>
          <th>Approves</th>
        </tr>
      </thead>
      <tbody>
        {ids.map((id) => {
          const person = personById(id);
          const sponsored = state.agents.filter((a) => a.sponsorId === id && p.agentIds.includes(a.id));
          const approves = state.attention.filter((a) => a.assigneeId === id && a.status === "open" && a.projectId === p.id).length;
          return (
            <tr key={id}>
              <td>
                <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                  <PersonAvatar id={id} size={22} />
                  {person.name}
                </span>
              </td>
              <td>{person.role === "Workspace admin" ? <span className="chip">Workspace admin</span> : `Member${p.ownerId === id ? " · owner of this project" : ""}`}</td>
              <td>
                <span style={{ display: "inline-flex", gap: 4 }}>
                  {sponsored.length === 0 && <span style={{ color: "var(--text-3)" }}>none</span>}
                  {sponsored.map((a) => (
                    <button key={a.id} type="button" title={a.name} aria-label={a.name} style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => go(R.p(p.id, "agents", a.id))}>
                      <AgentShape agent={a} size={20} />
                    </button>
                  ))}
                </span>
              </td>
              <td className="mo">{person.role === "Workspace admin" ? "installs" : `${approves} open`}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Policies({ compact }: { compact?: boolean }) {
  const { state, dispatch } = useStore();
  const { confirm, node } = useConfirm();
  const list = compact ? state.policies.filter((x) => ["P-00", "P-07", "P-11"].includes(x.id)) : state.policies;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {list.map((x) => (
        <div key={x.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "9px 0", borderBottom: compact ? undefined : "1px solid var(--line)" }}>
          <Icon name={x.mode === "shadow" ? "eye" : "shield"} size={15} style={{ marginTop: 2, color: "var(--text-2)" }} />
          <span style={{ flex: 1 }}>
            <span style={{ display: "block", fontWeight: 500 }}>{x.name}</span>
            <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{x.mode === "shadow" && x.shadowNote ? x.shadowNote : x.desc}</span>
          </span>
          {x.mode === "enforced" ? (
            x.id === "P-00" ? (
              <span className="chip" style={{ color: "var(--passed)" }}>Enforced</span>
            ) : (
              <button type="button" className="chip" style={{ color: "var(--passed)" }} title="Move back to shadow mode" onClick={() => confirm({ title: `Put ${x.id} in shadow mode?`, body: "It stops blocking and only logs what it would have done. Use this to test a change before enforcing it again.", confirm: "Shadow mode", run: () => dispatch({ type: "policy-mode", id: x.id, mode: "shadow" }) })}>
                Enforced
              </button>
            )
          ) : (
            <span style={{ display: "flex", gap: 6 }}>
              <span className="chip proposed">Shadow mode</span>
              <button type="button" className="btn btn-sm" onClick={() => dispatch({ type: "policy-mode", id: x.id, mode: "enforced" })}>Enforce</button>
            </span>
          )}
        </div>
      ))}
      {node}
    </div>
  );
}

function Budgets({ p, full }: { p: Project; full?: boolean }) {
  const { state, dispatch } = useStore();
  const projects = workspaceProjects(state);
  const total = projects.reduce((n, x) => ({ spent: n.spent + x.budget.spent, limit: n.limit + x.budget.limit }), { spent: 0, limit: 0 });
  const ws = state.workspaceId === "product" ? "Product workspace" : "Strategy workspace";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <div style={{ display: "flex", alignItems: "baseline", marginBottom: 6 }}>
          <span style={{ flex: 1, fontWeight: 600 }}>{ws}</span>
          <span className="mo" style={{ color: "var(--text-2)" }}>{money(total.spent)} of {money(Math.max(total.limit, 9000))}</span>
        </div>
        <Meter spent={total.spent} limit={Math.max(total.limit, 9000)} showText={false} />
      </div>
      <div style={{ borderLeft: "1px solid var(--line)", paddingLeft: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        {projects.map((x) => {
          const soft = pct(x.budget.spent, x.budget.limit) >= 80;
          return (
            <div key={x.id}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                <span style={{ fontWeight: x.id === p.id ? 600 : 400 }}>{x.name}</span>
                {soft && <span className="chip" style={{ color: "var(--waiting)" }}>past 80% soft limit</span>}
                <span style={{ flex: 1 }} />
                <span className="mo" style={{ color: "var(--text-2)" }}>{money(x.budget.spent)} of {money(x.budget.limit)}</span>
                {full && (
                  <Menu label={`Raise the limit for ${x.name}`} align="right" width={190} trigger={(t) => (<button type="button" className="btn btn-sm" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">Raise limit</button>)}>
                    {(close) => (
                      <>
                        {[100, 500, 1000].map((n) => (
                          <MenuItem key={n} icon="plus" onSelect={() => (close(), dispatch({ type: "budget-raise", projectId: x.id, amount: n }))}>Add {money(n)}</MenuItem>
                        ))}
                      </>
                    )}
                  </Menu>
                )}
              </div>
              <Meter spent={x.budget.spent} reserved={x.budget.reserved} limit={x.budget.limit} showText={false} />
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Soft limit at 80% notifies the owner. A hard limit pauses runs and asks for a top-up; nothing is cut off mid-step. Billing uses seats plus prepaid usage credits.</div>
    </div>
  );
}

function Audit({ p, limit }: { p: Project; limit?: number }) {
  const { state, dispatch } = useStore();
  const [scope, setScope] = useState<"project" | "workspace">("project");
  const rows = state.audit.filter((a) => scope === "workspace" || !a.projectId || a.projectId === p.id);
  return (
    <div>
      {!limit && (
        <div style={{ display: "flex", gap: 6, marginBottom: 10, alignItems: "center" }}>
          <button type="button" className="chip" aria-pressed={scope === "project"} onClick={() => setScope("project")}>This project</button>
          <button type="button" className="chip" aria-pressed={scope === "workspace"} onClick={() => setScope("workspace")}>Whole workspace</button>
          <span style={{ flex: 1 }} />
          <button type="button" className="btn btn-sm" onClick={() => dispatch({ type: "toast", toast: { text: `Audit export of ${rows.length} entries prepared (simulated, nothing was written)`, tone: "info" } })}>Export</button>
        </div>
      )}
      {(limit ? rows.slice(0, limit) : rows).map((a, i) => (
        <div key={i} className="mo" style={{ display: "flex", gap: 14, padding: "7px 0", borderBottom: "1px solid var(--line)", fontSize: 12 }}>
          <span style={{ width: 44, color: "var(--text-3)", flex: "none" }}>{a.t}</span>
          <span style={{ flex: 1 }}>
            {a.event} {a.detail} · {a.actor}
          </span>
        </div>
      ))}
    </div>
  );
}

const ROLES: [string, string[]][] = [
  ["Approve plans and deliverables", ["Owner"]],
  ["Activate or deactivate capabilities", ["Owner"]],
  ["Grant scopes and bind resources", ["Owner"]],
  ["Start objectives and steer runs", ["Owner", "Member"]],
  ["Answer questions and review findings", ["Owner", "Member"]],
  ["Read artifacts, decisions and the audit log", ["Owner", "Member", "Viewer"]],
  ["Install capabilities in the workspace", ["Workspace admin"]],
];

export function Team({ project: p }: { project: Project }) {
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const a = route.name === "project" ? route.a : undefined;
  const tab: Tab = TABS.includes(a as Tab) ? (a as Tab) : "overview";
  const [invite, setInvite] = useState(false);
  const [who, setWho] = useState("");
  const [role, setRole] = useState("Member");
  const agents = state.agents.filter((x) => p.agentIds.includes(x.id)).length;

  return (
    <div className="scroll" style={{ flex: 1, padding: "18px 24px 32px" }}>
      <header style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>Team</h1>
        <span className="mo hide-sm" style={{ color: "var(--text-3)", fontSize: 11.5, flex: 1 }}>
          This project · {p.memberIds.length} people · {agents} agents · workspace budget shown for context
        </span>
        <button type="button" className="btn btn-primary" onClick={() => setInvite(true)}><Icon name="plus" size={14} />Invite</button>
      </header>
      <div style={{ marginTop: 12 }}>
        <Tabs
          label="Team"
          value={tab}
          onChange={(t) => go(R.p(p.id, "team", t === "overview" ? undefined : t))}
          tabs={[
            { id: "overview", label: "Overview" },
            { id: "members", label: "Members" },
            { id: "roles", label: "Roles" },
            { id: "policies", label: "Policies" },
            { id: "budgets", label: "Budgets" },
            { id: "audit", label: "Audit log" },
          ]}
        />
      </div>

      {tab === "overview" && (
        <div className="split-2" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 14, marginTop: 16 }}>
          <section className="pn" style={{ padding: 14 }}>
            <div className="lb" style={{ marginBottom: 8 }}>People</div>
            <People p={p} />
            <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--text-3)" }}>Every agent has a human sponsor. When a sponsor leaves, their agents pause until someone takes them over.</div>
          </section>
          <section className="pn" style={{ padding: 14 }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
              <span className="lb" style={{ flex: 1 }}>Budgets</span>
              <span className="chip">USD · December</span>
            </div>
            <Budgets p={p} />
          </section>
          <section className="pn" style={{ padding: 14 }}>
            <div className="lb" style={{ marginBottom: 4 }}>Policies</div>
            <Policies compact />
          </section>
          <section className="pn" style={{ padding: 14 }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 4 }}>
              <span className="lb" style={{ flex: 1 }}>Audit log</span>
              <span className="chip">Kept 1 year minimum</span>
            </div>
            <Audit p={p} limit={4} />
            <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, marginTop: 8, cursor: "pointer" }} onClick={() => go(R.p(p.id, "team", "audit"))}>Open the full log</button>
          </section>
        </div>
      )}
      {tab === "members" && (
        <div style={{ marginTop: 16, maxWidth: 820 }}>
          <People p={p} />
        </div>
      )}
      {tab === "roles" && (
        <div style={{ marginTop: 16, maxWidth: 820 }}>
          <table className="tb" style={{ width: "100%" }}>
            <thead>
              <tr>
                <th>Can</th>
                {["Owner", "Member", "Viewer", "Workspace admin"].map((r) => (
                  <th key={r}>{r}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROLES.map(([can, who]) => (
                <tr key={can}>
                  <td>{can}</td>
                  {["Owner", "Member", "Viewer", "Workspace admin"].map((r) => (
                    <td key={r}>{who.includes(r) ? <Icon name="check" size={13} style={{ color: "var(--passed)" }} label="yes" /> : <span style={{ color: "var(--text-3)" }}>no</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--text-3)" }}>A person may delegate reversible, internal, low-cost approvals to a named agent under a policy, with audit. External or irreversible approvals stay with people.</div>
        </div>
      )}
      {tab === "policies" && (
        <div style={{ marginTop: 12, maxWidth: 820 }}>
          <Policies />
          <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--text-3)" }}>Capability policies merge in when a capability is activated and can only tighten. Shadow mode logs what a policy would have done without blocking.</div>
        </div>
      )}
      {tab === "budgets" && (
        <div style={{ marginTop: 16, maxWidth: 820 }}>
          <Budgets p={p} full />
        </div>
      )}
      {tab === "audit" && (
        <div style={{ marginTop: 16, maxWidth: 900 }}>
          <Audit p={p} />
        </div>
      )}

      <Dialog
        open={invite}
        onClose={() => setInvite(false)}
        eyebrow={p.name}
        title="Invite someone"
        width={460}
        footer={
          <>
            <button type="button" className="btn btn-quiet" onClick={() => setInvite(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={!who.trim()} onClick={() => (dispatch({ type: "toast", toast: { text: `Invitation for ${who.trim()} as ${role} prepared (simulated, nothing was sent)`, tone: "info" } }), setInvite(false), setWho(""))}>
              Invite
            </button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="lb">Name or work email</span>
            <input className="ip" value={who} onChange={(e) => setWho(e.target.value)} autoFocus />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="lb">Role in this project</span>
            <select className="ip" value={role} onChange={(e) => setRole(e.target.value)}>
              <option>Member</option>
              <option>Viewer</option>
            </select>
          </label>
          <SimNote>The prototype sends no email.</SimNote>
        </div>
      </Dialog>
    </div>
  );
}
