"use client";
/*
 * Integrations (Phase 3 Section 7.15): connectors, MCP servers, model providers and the
 * resources this project binds. Connecting and binding are simulated; no credentials exist.
 */
import { useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Dialog, Menu, MenuItem } from "@/components/ui/overlay";
import { AgentShape, Empty, SimNote } from "@/components/ui/primitives";
import { capById } from "@/data/capabilities";
import type { Connector, Project, ResourceKind } from "@/data/types";
import { AVAILABLE_RESOURCES, MODEL_PROVIDERS } from "@/data/workspace";
import { kindFromSlug, kindSlug, resourceKindName } from "@/lib/nav";
import { useNarrow } from "@/lib/useMedia";
import { R, useRouter } from "@/lib/router";
import { useStore } from "@/state/store";

const ICON: Record<Connector["icon"], IconName | "#"> = { github: "branch", slack: "#", drive: "doc", linear: "list", jira: "plus", gitlab: "plus", figma: "grid" };

function ConnIcon({ c }: { c: Connector }) {
  const i = ICON[c.icon];
  return (
    <span aria-hidden style={{ width: 26, height: 26, borderRadius: 6, border: "1px solid var(--line-strong)", display: "grid", placeItems: "center", flex: "none", fontWeight: 600 }}>
      {i === "#" ? "#" : <Icon name={c.status === "available" ? "plus" : i} size={14} />}
    </span>
  );
}

/** Kinds that an active capability in this project asks for but nothing is bound to. */
export function missingKinds(p: Project): { kind: ResourceKind; capName: string; label: string }[] {
  const out: { kind: ResourceKind; capName: string; label: string }[] = [];
  for (const ac of p.capabilities.filter((c) => c.status === "active")) {
    const cap = capById(ac.capId);
    for (const r of cap.requires) if (!p.resources.some((x) => x.kind === r.kind) && !out.some((o) => o.kind === r.kind)) out.push({ kind: r.kind, capName: cap.name, label: r.label });
  }
  return out;
}

function BindDialog({ p, kind, onClose }: { p: Project; kind?: ResourceKind; onClose: () => void }) {
  const { dispatch } = useStore();
  const kinds = Array.from(new Set(AVAILABLE_RESOURCES.map((r) => r.kind)));
  const [k, setK] = useState<ResourceKind>(kind ?? kinds[0]);
  const offer = AVAILABLE_RESOURCES.filter((r) => r.kind === k && !p.resources.some((x) => x.name === r.name));
  const [pick, setPick] = useState<string>("");
  const res = offer.find((r) => r.id === pick);
  const views = p.capabilities.filter((c) => c.status === "active").flatMap((c) => capById(c.capId).nav.filter((n) => n.whenResource === k).map((n) => n.label));
  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={p.name}
      title="Bind a resource"
      width={540}
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!res} onClick={() => res && (dispatch({ type: "resource-bind", projectId: p.id, resource: { ...res, id: `rb${res.id}${p.resources.length}` } }), onClose())}>
            Bind {res ? res.name : ""}
          </button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="lb">Kind</span>
          <select className="ip" value={k} onChange={(e) => (setK(e.target.value as ResourceKind), setPick(""))}>
            {kinds.map((x) => (
              <option key={x} value={x}>{resourceKindName(x)}</option>
            ))}
          </select>
        </label>
        <div role="radiogroup" aria-label="Available resources" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {offer.length === 0 && <div style={{ color: "var(--text-3)" }}>Nothing of this kind is available from the workspace&apos;s connectors.</div>}
          {offer.map((r) => (
            <label key={r.id} className="pn" style={{ display: "flex", gap: 10, alignItems: "center", padding: "9px 12px", cursor: "pointer", borderColor: pick === r.id ? "var(--signal)" : undefined }}>
              <input type="radio" name="res" checked={pick === r.id} onChange={() => setPick(r.id)} style={{ accentColor: "var(--signal)" }} />
              <span style={{ flex: 1 }}>
                <span style={{ display: "block", fontWeight: 500 }}>{r.name}</span>
                <span style={{ fontSize: 12, color: "var(--text-3)" }}>
                  via {r.via} · {r.access}
                </span>
              </span>
              <span className="mo" style={{ color: "var(--text-3)" }}>{r.meta}</span>
            </label>
          ))}
        </div>
        <div style={{ fontSize: 12.5, color: views.length ? "var(--text)" : "var(--text-3)" }}>
          {views.length ? `Binding one adds ${views.join(", ")} to this project's menu.` : "No active capability adds a view for this kind; agents can still read it."}
        </div>
        <SimNote>Binding is simulated. Nothing is read from the connector.</SimNote>
      </div>
    </Dialog>
  );
}

function McpDialog({ p, onClose }: { p: Project; onClose: () => void }) {
  const { dispatch } = useStore();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const ok = /^[a-z0-9][a-z0-9-]{1,40}$/i.test(name) && /^https:\/\/\S+$/.test(url);
  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={p.name}
      title="Add an MCP server"
      width={500}
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!ok} onClick={() => (dispatch({ type: "mcp-add", name, url, projectId: p.id }), onClose())}>Add read only</button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="lb">Name</span>
          <input className="ip" value={name} onChange={(e) => setName(e.target.value)} placeholder="clinic-schedule" aria-invalid={!!name && !/^[a-z0-9][a-z0-9-]{1,40}$/i.test(name)} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="lb">Server URL</span>
          <input className="ip" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://mcp.example.com/sse" aria-invalid={!!url && !/^https:\/\/\S+$/.test(url)} />
        </label>
        <div style={{ color: "var(--text-2)", fontSize: 12.5 }}>MCP servers are read only in this release. Every call goes through the tool gateway and lands in the audit log.</div>
        <SimNote>No connection is made in the prototype.</SimNote>
      </div>
    </Dialog>
  );
}

function ConnectorPanel({ c }: { c: Connector }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <div className="lb">Connector</div>
        <div style={{ fontSize: 17, fontWeight: 600, marginTop: 4 }}>{c.name}</div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 2 }}>{c.installedBy ?? c.desc}</div>
      </div>
      {c.status === "available" && (
        <div className="pn" style={{ padding: 12 }}>
          <div>{c.suggestion ?? c.desc}</div>
          <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={() => dispatch({ type: "connector", id: c.id, op: "connect" })}>Connect {c.name}</button>
          <div style={{ marginTop: 8 }}><SimNote>Simulated: no sign-in window opens.</SimNote></div>
        </div>
      )}
      {c.status === "needs sign-in" && (
        <div className="pn" style={{ padding: 12, borderColor: "var(--waiting)" }}>
          <div>{c.desc}</div>
          <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={() => dispatch({ type: "connector", id: c.id, op: "reauth" })}>Sign in again</button>
        </div>
      )}
      {c.bound.length > 0 && (
        <section>
          <div className="lb" style={{ marginBottom: 6 }}>Bound to projects</div>
          {c.bound.map((b) => (
            <button key={b.projectId} type="button" className="ni" style={{ padding: "4px 6px" }} onClick={() => go(R.p(b.projectId, "integrations", c.id))}>
              <Icon name="proj" size={14} />
              <span style={{ flex: 1 }}>{state.projects.find((p) => p.id === b.projectId)?.name}</span>
              <span className="mo" style={{ color: "var(--text-3)" }}>{b.meta}</span>
            </button>
          ))}
        </section>
      )}
      {c.allowed.length > 0 && (
        <section>
          <div className="lb" style={{ marginBottom: 6 }}>What agents may do</div>
          {c.allowed.map((x) => (
            <div key={x.text} style={{ display: "flex", gap: 8, padding: "3px 0", alignItems: "center" }}>
              <Icon name={x.mode === "yes" ? "check" : x.mode === "approval" ? "lock" : "x"} size={13} style={{ color: x.mode === "yes" ? "var(--passed)" : x.mode === "approval" ? "var(--waiting)" : "var(--text-3)" }} />
              <span style={{ color: x.mode === "never" ? "var(--text-3)" : undefined }}>{x.text}</span>
            </div>
          ))}
        </section>
      )}
      {c.usedBy.length > 0 && (
        <section>
          <div className="lb" style={{ marginBottom: 6 }}>Used by</div>
          <div style={{ display: "flex", gap: 6 }}>
            {c.usedBy.map((id) => {
              const a = state.agents.find((x) => x.id === id);
              return a ? (
                <button key={id} type="button" title={a.name} aria-label={a.name} style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => go(R.p(a.projectIds[0] ?? "clinic", "agents", a.id))}>
                  <AgentShape agent={a} size={22} />
                </button>
              ) : null;
            })}
          </div>
        </section>
      )}
      <div className="pn" style={{ padding: 12, fontSize: 12.5, color: "var(--text-2)" }}>Credentials stay in the vault. Agents get short-lived tokens through the tool gateway, scoped to the run.</div>
    </div>
  );
}

export function Integrations({ project: p }: { project: Project }) {
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const narrow = useNarrow();
  const a = route.name === "project" ? route.a : undefined;
  const bindKind = a === "bind" ? kindFromSlug(route.name === "project" ? route.b : undefined) : undefined;
  const [mcp, setMcp] = useState(false);
  const missing = missingKinds(p);
  const sel = state.connectors.find((c) => c.id === a) ?? state.connectors[0];
  const servers = state.mcpServers.filter((m) => !m.projectIds || m.projectIds.includes(p.id));
  const available = state.connectors.filter((c) => c.status === "available");

  return (
    <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
      <div className="scroll" style={{ flex: 1, minWidth: 0, padding: "18px 24px 32px" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>Integrations</h1>
          <span className="mo hide-sm" style={{ color: "var(--text-3)", fontSize: 11.5, flex: 1 }}>
            Used by this project · {state.connectors.filter((c) => c.status !== "available").length} connections from the workspace
          </span>
          <button type="button" className="btn" onClick={() => setMcp(true)}><Icon name="plus" size={14} />Add MCP server</button>
          <Menu label="Connect" align="right" width={220} trigger={(t) => (<button type="button" className="btn btn-primary" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu"><Icon name="plus" size={14} />Connect</button>)}>
            {(close) =>
              available.length ? (
                available.map((c) => (
                  <MenuItem key={c.id} icon="plug" onSelect={() => (close(), dispatch({ type: "connector", id: c.id, op: "connect" }), go(R.p(p.id, "integrations", c.id)))}>{c.name}</MenuItem>
                ))
              ) : (
                <div style={{ padding: 10, color: "var(--text-3)" }}>Every catalog connector is connected.</div>
              )
            }
          </Menu>
        </header>

        {missing.map((m) => (
          <div key={m.kind} role="status" style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 8, border: "1px solid var(--waiting)", background: "color-mix(in srgb, var(--waiting) 8%, transparent)" }}>
            <Icon name="tri" size={15} style={{ color: "var(--waiting)" }} />
            <span style={{ flex: 1 }}>
              <b>{p.name}</b> needs one more resource: {m.capName} asks for {m.label}. Nothing runs against it until you bind one.
            </span>
            <button type="button" className="btn" onClick={() => go(R.p(p.id, "integrations", "bind", kindSlug(m.kind)))}>Bind resource</button>
          </div>
        ))}

        <section style={{ marginTop: 20 }}>
          <h2 className="lb" style={{ margin: "0 0 8px" }}>Connectors</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 10 }}>
            {state.connectors.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => go(R.p(p.id, "integrations", c.id))}
                className={c.status === "available" ? "pn proposed" : "pn"}
                aria-pressed={sel.id === c.id}
                style={{ textAlign: "left", padding: 14, cursor: "pointer", borderColor: sel.id === c.id ? "var(--signal)" : undefined, background: sel.id === c.id ? "var(--surface-2)" : undefined }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <ConnIcon c={c} />
                  <span style={{ flex: 1, fontWeight: 600 }}>{c.name}</span>
                  <span className="chip" style={{ color: c.status === "connected" ? "var(--passed)" : c.status === "needs sign-in" ? "var(--waiting)" : undefined }}>
                    {c.status === "connected" ? "Connected" : c.status === "needs sign-in" ? "Sign in again" : "Available"}
                  </span>
                </span>
                <span style={{ display: "block", marginTop: 10, fontSize: 12.5, color: "var(--text-2)" }}>{c.desc}</span>
              </button>
            ))}
          </div>
        </section>

        <div className="split-2" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 12, marginTop: 16 }}>
          <section className="pn" style={{ padding: 14 }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
              <span className="lb" style={{ flex: 1 }}>MCP servers</span>
              <span className="chip">Read-only in this release</span>
            </div>
            {servers.map((m) => (
              <div key={m.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                <span style={{ flex: 1 }}>{m.name}</span>
                <span style={{ color: "var(--text-3)" }}>{m.tools} tools</span>
                <span className="chip"><Icon name="eye" size={11} />{m.mode}</span>
                <span className="dot" style={{ background: "var(--passed)" }} title="Healthy" />
              </div>
            ))}
          </section>
          <section className="pn" style={{ padding: 14 }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
              <span className="lb" style={{ flex: 1 }}>Model providers</span>
              <span className="chip">Through the model gateway</span>
            </div>
            {MODEL_PROVIDERS.map((m) => (
              <div key={m.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                <span style={{ width: 90 }}>{m.name}</span>
                <span style={{ flex: 1, color: "var(--text-3)" }}>{m.key}</span>
                <span className="mo">{m.models}</span>
                <span className="dot" style={{ background: "var(--passed)" }} title="Healthy" />
              </div>
            ))}
          </section>
        </div>

        <section style={{ marginTop: 20 }}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
            <h2 className="lb" style={{ margin: 0, flex: 1 }}>Resources this project binds</h2>
            <button type="button" className="btn btn-sm" onClick={() => go(R.p(p.id, "integrations", "bind"))}><Icon name="plus" size={13} />Bind a resource</button>
          </div>
          {p.resources.length === 0 ? (
            <Empty icon="plug" title="Nothing bound yet">Bind a source collection, a repository or a dataset so capabilities can use it.</Empty>
          ) : (
            <table className="tb" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Resource</th>
                  <th>Kind</th>
                  <th className="hide-sm">Via</th>
                  <th className="hide-sm">Access</th>
                </tr>
              </thead>
              <tbody>
                {p.resources.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {r.name} <span style={{ color: "var(--text-3)" }}>· {r.meta}</span>
                    </td>
                    <td>{resourceKindName(r.kind)}</td>
                    <td className="hide-sm">{r.via}</td>
                    <td className="hide-sm">{r.access}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        {narrow && (
          <section className="pn" style={{ marginTop: 20, padding: 16 }}>
            <ConnectorPanel c={sel} />
          </section>
        )}
      </div>

      {!narrow && (
        <aside className="scroll" aria-label={`${sel.name} details`} style={{ width: 320, flex: "none", borderLeft: "1px solid var(--line)", padding: "18px 18px" }}>
          <ConnectorPanel c={sel} />
        </aside>
      )}
      {a === "bind" && <BindDialog key={bindKind ?? "any"} p={p} kind={bindKind} onClose={() => go(R.p(p.id, "integrations"))} />}
      {mcp && <McpDialog p={p} onClose={() => setMcp(false)} />}
    </div>
  );
}
