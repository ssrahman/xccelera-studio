"use client";
/*
 * Account and workspace settings, reached from the avatar menu (Phase 3, shell revision):
 * profile and preferences, notifications, execution environments, shortcuts, and workspace
 * settings for admins.
 */
import { useState } from "react";
import { SHORTCUTS } from "@/components/shell/AppShell";
import { Icon } from "@/components/ui/Icon";
import { Dialog } from "@/components/ui/overlay";
import { Empty, Kbd, PersonAvatar, Segmented, SimNote, Tabs, Toggle } from "@/components/ui/primitives";
import { capById } from "@/data/capabilities";
import { PEOPLE, WORKSPACES, personById } from "@/data/people";
import { money } from "@/lib/format";
import { R, useRouter } from "@/lib/router";
import { capsInstalled, useStore, workspaceProjects } from "@/state/store";
import { CompanionCard } from "./project/Activity";

type Tab = "profile" | "notifications" | "execution" | "shortcuts" | "workspace";

function Row({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", gap: 16, alignItems: "center", padding: "12px 0", borderBottom: "1px solid var(--line)", flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ fontWeight: 500 }}>{label}</div>
        {sub && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{sub}</div>}
      </div>
      {children}
    </div>
  );
}

function Notifications() {
  const { dispatch } = useStore();
  const [prefs, setPrefs] = useState({ blocking: true, findings: true, digest: true, slack: true, email: false, quiet: false });
  const set = (k: keyof typeof prefs, v: boolean) => {
    setPrefs({ ...prefs, [k]: v });
    dispatch({ type: "toast", toast: { text: "Notification preference saved for this session", tone: "info", ms: 2200 } });
  };
  return (
    <div style={{ maxWidth: 720 }}>
      <Row label="Anything that blocks work" sub="Approvals, questions and disputes where you are the decider. Always shown in My Attention.">
        <Toggle on={prefs.blocking} onChange={(v) => set("blocking", v)} label="Notify about blocking items" />
      </Row>
      <Row label="Critical and high findings" sub="On deliverables you are accountable for">
        <Toggle on={prefs.findings} onChange={(v) => set("findings", v)} label="Notify about findings" />
      </Row>
      <Row label="Weekly objective digest" sub="Mondays at 08:00, India Standard Time">
        <Toggle on={prefs.digest} onChange={(v) => set("digest", v)} label="Weekly digest" />
      </Row>
      <Row label="Answer approvals from Slack" sub="Through the Slack connector in bound channels">
        <Toggle on={prefs.slack} onChange={(v) => set("slack", v)} label="Slack approvals" />
      </Row>
      <Row label="Email for blocking items" sub="Only when you have not opened Xccelera Studio for 4 hours">
        <Toggle on={prefs.email} onChange={(v) => set("email", v)} label="Email" />
      </Row>
      <Row label="Quiet hours" sub="21:00 to 08:00. Blocking items still wait for you; nothing expires.">
        <Toggle on={prefs.quiet} onChange={(v) => set("quiet", v)} label="Quiet hours" />
      </Row>
      <div style={{ marginTop: 12 }}>
        <SimNote>The prototype sends no notifications outside this page.</SimNote>
      </div>
    </div>
  );
}

function Execution() {
  const { state } = useStore();
  const { go } = useRouter();
  const [pair, setPair] = useState(false);
  const cloud = state.runs.filter((r) => r.location.kind === "cloud" && (r.status === "running" || r.status === "waiting"));
  const local = state.runs.filter((r) => r.location.kind === "local" && (r.status === "running" || r.status === "paused"));
  return (
    <div style={{ maxWidth: 820, display: "flex", flexDirection: "column", gap: 20 }}>
      <section>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
          <h2 className="lb" style={{ margin: 0, flex: 1 }}>Cloud sandboxes</h2>
          <span className="chip" style={{ color: "var(--passed)" }}>Healthy</span>
        </div>
        <div className="pn" style={{ padding: 14 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Icon name="cloud" size={16} />
            <span style={{ flex: 1, fontWeight: 500 }}>Sandbox pool eu-1</span>
            <span className="mo" style={{ color: "var(--text-2)" }}>{cloud.length} active leases</span>
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 6 }}>One region for now. Each run gets its own sandbox with egress limited to the domains its capability declared. Nothing to install.</div>
          {cloud.map((r) => (
            <button key={r.id} type="button" className="ni" style={{ marginTop: 4 }} onClick={() => go(R.p(r.projectId, "activity", r.id))}>
              <span className="mo" style={{ width: 48, color: "var(--text-3)" }}>{r.id}</span>
              <span style={{ flex: 1 }}>{r.title}</span>
              <span style={{ color: "var(--text-3)" }}>{state.projects.find((p) => p.id === r.projectId)?.name}</span>
            </button>
          ))}
        </div>
      </section>
      <section>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
          <h2 className="lb" style={{ margin: 0, flex: 1 }}>Your computers</h2>
          <button type="button" className="btn btn-sm" onClick={() => setPair(true)}><Icon name="plus" size={13} />Add a computer</button>
        </div>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))" }}>
          {state.companions.map((c) => (
            <CompanionCard key={c.id} id={c.id} />
          ))}
        </div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 8 }}>
          {local.length} runs on companions now. A companion runs pinned OpenCode locally; all controls stay in this web app. If a computer goes offline its runs pause and wait. They never move themselves.
        </div>
      </section>
      <section className="pn proposed" style={{ padding: 14 }}>
        <div style={{ fontWeight: 500 }}>Self-hosted runners</div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 4 }}>Planned after the MVP: run sandboxes in your own cloud account with the same policies.</div>
      </section>
      <Dialog open={pair} onClose={() => setPair(false)} title="Add a computer" eyebrow="Local companion" width={500} footer={<button type="button" className="btn btn-primary" onClick={() => setPair(false)}>Done</button>}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div>Install the headless companion on the computer, then pair it with this account. It asks which folders agents may use.</div>
          <pre className="pn mo" style={{ margin: 0, padding: 12, fontSize: 12 }}>{"npm install -g @xccelera/companion\nxccelera companion pair"}</pre>
          <SimNote>Illustrative only. No companion package exists for the prototype.</SimNote>
        </div>
      </Dialog>
    </div>
  );
}

function Workspace() {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const ws = WORKSPACES.find((w) => w.id === state.workspaceId)!;
  if (personById(state.persona).role !== "Workspace admin")
    return (
      <Empty icon="lock" title="Workspace settings are for workspace admins" action={<button type="button" className="btn" onClick={() => dispatch({ type: "persona", persona: "tr" })}>Act as Tomás Reyes (prototype)</button>}>
        Tomás Reyes is the admin of {ws.name}. Ask Tomás to install capabilities or change workspace policies.
      </Empty>
    );
  const installs = capsInstalled(state);
  const projects = workspaceProjects(state);
  const pending = state.installRequests.filter((r) => r.status === "pending");
  return (
    <div style={{ maxWidth: 820, display: "flex", flexDirection: "column", gap: 20 }}>
      <section>
        <h2 className="lb" style={{ margin: "0 0 8px" }}>{ws.name} · {ws.org}</h2>
        <Row label="Members" sub={`${PEOPLE.length} people · seats plus prepaid usage credits`}>
          <span style={{ display: "flex", gap: 4 }}>
            {PEOPLE.map((p) => (
              <PersonAvatar key={p.id} id={p.id} size={22} />
            ))}
          </span>
        </Row>
        <Row label="Usage this month" sub="Across every project in the workspace">
          <span className="mo">{money(projects.reduce((n, p) => n + p.budget.spent, 0))}</span>
        </Row>
        <Row label="Audit retention" sub="One year minimum. It can be extended, never shortened.">
          <span className="chip">1 year</span>
        </Row>
        <Row label="Data region" sub="One region in this release. Residency options come later.">
          <span className="chip">eu-1</span>
        </Row>
      </section>
      <section>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
          <h2 className="lb" style={{ margin: 0, flex: 1 }}>Installed capabilities · {installs.length}</h2>
          <button type="button" className="btn btn-sm" onClick={() => go(R.library("catalog"))}>Open the catalog</button>
        </div>
        {installs.map((i) => (
          <Row key={i.capId} label={capById(i.capId).name} sub={`${i.version} · ${i.consented.length} scopes consented · installed ${i.installedAt}`}>
            <button type="button" className="btn btn-sm" onClick={() => go(R.library("catalog", i.capId.replace(/-/g, "")))}>Review</button>
          </Row>
        ))}
      </section>
      <section>
        <h2 className="lb" style={{ margin: "0 0 8px" }}>Install requests</h2>
        {pending.length === 0 && <div style={{ color: "var(--text-3)" }}>None waiting.</div>}
        {pending.map((r) => {
          const att = state.attention.find((a) => a.requestId === r.id);
          return (
            <Row key={r.id} label={`${capById(r.capId).name} for ${state.projects.find((p) => p.id === r.projectId)?.name}`} sub={`Asked by ${personById(r.requestedBy).name}: ${r.reason}`}>
              <span style={{ display: "flex", gap: 6 }}>
                <button type="button" className="btn btn-sm" onClick={() => dispatch({ type: "cap-decline", requestId: r.id })}>Decline</button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => (att ? go(R.attention(att.id)) : dispatch({ type: "cap-install", capId: r.capId, requestId: r.id }))}>Review and install</button>
              </span>
            </Row>
          );
        })}
      </section>
    </div>
  );
}

export function Settings() {
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const raw = route.name === "settings" ? route.tab : undefined;
  const tab: Tab = (["profile", "notifications", "execution", "shortcuts", "workspace"] as Tab[]).includes(raw as Tab) ? (raw as Tab) : "profile";
  const me = personById(state.persona);
  const admin = me.role === "Workspace admin";
  return (
    <div className="scroll" style={{ flex: 1, padding: "20px 28px 40px" }}>
      <h1 style={{ margin: 0, fontSize: 21, fontWeight: 600 }}>Settings</h1>
      <div style={{ marginTop: 12 }}>
        <Tabs
          label="Settings"
          value={tab}
          onChange={(t) => go(R.settings(t))}
          tabs={[
            { id: "profile", label: "Profile and preferences" },
            { id: "notifications", label: "Notifications" },
            { id: "execution", label: "Execution environments" },
            { id: "shortcuts", label: "Shortcuts" },
            ...(admin ? [{ id: "workspace" as Tab, label: "Workspace" }] : []),
          ]}
        />
      </div>
      <div style={{ marginTop: 16 }}>
        {tab === "profile" && (
          <div style={{ maxWidth: 720 }}>
            <div style={{ display: "flex", gap: 14, alignItems: "center", paddingBottom: 14, borderBottom: "1px solid var(--line)" }}>
              <PersonAvatar id={me.id} size={44} />
              <div>
                <div style={{ fontSize: 16, fontWeight: 600 }}>{me.name}</div>
                <div style={{ color: "var(--text-3)" }}>{me.email} · {me.role}</div>
              </div>
            </div>
            <Row label="Theme" sub="Graphite dark or Paper light">
              <Segmented label="Theme" value={state.theme} onChange={(t) => dispatch({ type: "theme", theme: t })} options={[{ id: "dark", label: "Dark", icon: "moon" }, { id: "light", label: "Light", icon: "sun" }]} />
            </Row>
            <Row label="Density" sub="Compact tightens tables and lists">
              <Segmented label="Density" value={state.density} onChange={(d) => dispatch({ type: "density", density: d })} options={[{ id: "comfortable", label: "Comfortable" }, { id: "compact", label: "Compact" }]} />
            </Row>
            <Row label="Time zone" sub="Times in the product use it">
              <span className="chip">India Standard Time</span>
            </Row>
            <Row label="Agent activity in the prototype" sub="How fast simulated agents move">
              <Segmented label="Simulation speed" value={String(state.simSpeed) as "0" | "1" | "2"} onChange={(v) => dispatch({ type: "sim-speed", speed: Number(v) as 0 | 1 | 2 })} options={[{ id: "0", label: "Paused" }, { id: "1", label: "Live" }, { id: "2", label: "Fast" }]} />
            </Row>
          </div>
        )}
        {tab === "notifications" && <Notifications />}
        {tab === "execution" && <Execution />}
        {tab === "shortcuts" && (
          <table className="tb" style={{ maxWidth: 620 }}>
            <tbody>
              {SHORTCUTS.map(([k, v]) => (
                <tr key={k}>
                  <td style={{ width: 170 }}><Kbd>{k}</Kbd></td>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === "workspace" && <Workspace />}
      </div>
    </div>
  );
}
