"use client";
/*
 * Full-width top bar (owner revision, 8 Dec): logo to Home, breadcrumb, Ask or jump, run indicator,
 * bell for My Attention, theme toggle, New objective, and the account menu.
 */
import { capById } from "@/data/capabilities";
import { personById, WORKSPACES } from "@/data/people";
import { capFromSlug } from "@/lib/nav";
import { locationLabel } from "@/lib/format";
import { R, useRouter, type Route } from "@/lib/router";
import { blockingCount, liveRuns, openAttention, useStore, type State } from "@/state/store";
import { useUI } from "@/state/ui";
import { Icon } from "../ui/Icon";
import { Logo } from "../ui/Logo";
import { Menu, MenuItem, MenuLabel, MenuSep } from "../ui/overlay";
import { Dot, Kbd, PersonAvatar, Segmented } from "../ui/primitives";

const SURFACE_LABEL: Record<string, string> = {
  overview: "Overview",
  workbench: "Workbench",
  work: "Work",
  artifacts: "Artifacts",
  activity: "Activity",
  agents: "Agents",
  automations: "Automations",
  integrations: "Integrations",
  capabilities: "Capabilities",
  team: "Team and budget",
  activate: "Activate",
};

export function crumbs(route: Route, s: State): { label: string; to?: Route }[] {
  const ws = WORKSPACES.find((w) => w.id === s.workspaceId)!;
  const base = [{ label: ws.name, to: R.home() }];
  switch (route.name) {
    case "home":
      return [...base, { label: "Home" }];
    case "attention":
      return [...base, { label: "My Attention" }];
    case "projects":
      return [...base, { label: "All projects" }];
    case "new-project":
      return [...base, { label: "New project" }];
    case "settings":
      return [{ label: "Account" }, { label: "Settings" }];
    case "library":
      return [...base, { label: route.kind === "agents" ? "Agent library" : "Capability catalog" }];
    case "project": {
      const p = s.projects.find((x) => x.id === route.projectId);
      if (!p) return base;
      const out: { label: string; to?: Route }[] = [...base, { label: p.name, to: R.p(p.id) }];
      if (route.surface === "x") {
        const cap = capFromSlug(route.a);
        const nav = cap ? capById(cap).nav.find((n) => n.id === route.b) : undefined;
        out.push({ label: cap ? capById(cap).name : "View" }, { label: nav?.label ?? "View" });
      } else if (route.surface === "workbench") {
        out.push({ label: "Workbench", to: R.wb(p.id) });
        const o = p.objectives.find((x) => x.id === route.a);
        if (o) out.push({ label: `${o.code} ${o.title}` });
      } else if (route.surface === "activate") {
        out.push({ label: "Capabilities", to: R.p(p.id, "capabilities") }, { label: `Activate ${capById(capFromSlug(route.a) ?? "core").name}` });
      } else out.push({ label: SURFACE_LABEL[route.surface] ?? route.surface });
      return out;
    }
  }
}

function RunIndicator() {
  const { state } = useStore();
  const { go, route } = useRouter();
  const runs = liveRuns(state);
  const cloud = runs.filter((r) => r.location.kind !== "local").length;
  return (
    <Menu
      label="Live runs"
      align="right"
      width={340}
      trigger={(t) => (
        <button type="button" className="chip" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" aria-label={`${runs.length} runs in progress`} style={{ height: 28, gap: 7, background: "transparent", border: "1px solid var(--line)", padding: "0 9px" }}>
          <Dot tone={runs.length ? "run" : "idle"} pulse={runs.some((r) => r.status === "running")} />
          <span className="hide-sm">{runs.length} running</span>
          <span style={{ color: "var(--text-3)", display: "inline-flex", gap: 3, alignItems: "center" }}>
            <Icon name="cloud" size={13} />
            {cloud}
          </span>
          <span style={{ color: "var(--text-3)", display: "inline-flex", gap: 3, alignItems: "center" }}>
            <Icon name="laptop" size={13} />
            {runs.length - cloud}
          </span>
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuLabel>Running now in this workspace</MenuLabel>
          {runs.length === 0 && <div style={{ padding: 8, color: "var(--text-3)" }}>Nothing is running.</div>}
          {runs.map((r) => {
            const p = state.projects.find((x) => x.id === r.projectId)!;
            return (
              <button
                key={r.id}
                type="button"
                role="menuitem"
                className="ni"
                style={{ alignItems: "flex-start", padding: "6px 8px", minHeight: 0 }}
                onClick={() => {
                  close();
                  go(R.p(p.id, "activity", r.id));
                }}
              >
                <span style={{ marginTop: 5 }}>
                  <Dot tone={r.status === "waiting" ? "wait" : "run"} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="truncate1" style={{ display: "block" }}>{r.title}</span>
                  <span style={{ display: "block", fontSize: 11.5, color: "var(--text-3)" }}>
                    {p.name} · {locationLabel(r.location)}
                  </span>
                </span>
                <span className="mo" style={{ color: "var(--text-3)", fontSize: 10.5 }}>${r.cost.toFixed(2)}</span>
              </button>
            );
          })}
          <MenuSep />
          <MenuItem icon="act" onSelect={() => (close(), go(route.name === "project" ? R.p(route.projectId, "activity") : R.settings("execution")))}>
            {route.name === "project" ? "All activity in this project" : "Execution environments"}
          </MenuItem>
          <MenuItem icon="laptop" onSelect={() => (close(), go(R.settings("execution")))}>Companions and cloud sandboxes</MenuItem>
        </>
      )}
    </Menu>
  );
}

function AccountMenu() {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const ui = useUI();
  const me = personById(state.persona);
  const admin = state.persona === "tr";
  return (
    <Menu
      label="Account"
      align="right"
      width={292}
      trigger={(t) => (
        <button type="button" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" aria-label={`Account menu: ${me.name}`} style={{ border: 0, background: "transparent", padding: 0, cursor: "pointer", display: "flex", borderRadius: "50%" }}>
          <PersonAvatar id={me.id} size={30} />
        </button>
      )}
    >
      {(close) => (
        <>
          <div style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 8px 10px" }}>
            <PersonAvatar id={me.id} size={34} />
            <span>
              <span style={{ display: "block", fontWeight: 600 }}>{me.name}</span>
              <span style={{ fontSize: 12, color: "var(--text-3)" }}>Halcyon Labs · {me.role}</span>
            </span>
          </div>
          <MenuSep />
          <MenuItem icon="user" onSelect={() => (close(), go(R.settings("profile")))}>Profile and preferences</MenuItem>
          <MenuItem icon="bell" onSelect={() => (close(), go(R.settings("notifications")))}>Notifications</MenuItem>
          <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "4px 8px", minHeight: 36, color: "var(--text-2)" }}>
            <Icon name="moon" />
            <span style={{ flex: 1 }}>Theme</span>
            <Segmented label="Theme" value={state.theme} onChange={(v) => dispatch({ type: "theme", theme: v })} options={[{ id: "dark", label: "Dark" }, { id: "light", label: "Light" }]} />
          </div>
          <MenuItem icon="cloud" onSelect={() => (close(), go(R.settings("execution")))}>Execution environments</MenuItem>
          <MenuItem icon="kbd" hint={<Kbd>?</Kbd>} onSelect={() => (close(), ui.setShortcuts(true))}>Keyboard shortcuts</MenuItem>
          <MenuItem icon="set" disabled={!admin} hint={admin ? undefined : "Admins"} title={admin ? undefined : "Workspace admins only"} onSelect={() => (close(), go(R.settings("workspace")))}>
            Workspace settings
          </MenuItem>
          <MenuSep />
          <MenuLabel>Prototype controls (simulated)</MenuLabel>
          <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "4px 8px", minHeight: 34, color: "var(--text-2)" }}>
            <Icon name="team" />
            <span style={{ flex: 1 }}>Act as</span>
            <Segmented label="Act as" value={state.persona} onChange={(v) => dispatch({ type: "persona", persona: v })} options={[{ id: "nh", label: "Nadia" }, { id: "tr", label: "Tomás" }]} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "4px 8px", minHeight: 34, color: "var(--text-2)" }}>
            <Icon name="play" />
            <span style={{ flex: 1 }}>Agents</span>
            <Segmented
              label="Simulation speed"
              value={String(state.simSpeed) as "0" | "1" | "2"}
              onChange={(v) => dispatch({ type: "sim-speed", speed: Number(v) as 0 | 1 | 2 })}
              options={[
                { id: "0", label: "Paused" },
                { id: "1", label: "Live" },
                { id: "2", label: "Fast" },
              ]}
            />
          </div>
          <MenuItem icon="refresh" onSelect={() => (close(), dispatch({ type: "reset" }), go(R.home()))}>Reset sample data</MenuItem>
          <MenuSep />
          <MenuItem icon="logout" onSelect={() => (close(), ui.setSignedOut(true))}>Sign out</MenuItem>
        </>
      )}
    </Menu>
  );
}

export function TopBar() {
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const ui = useUI();
  const blocking = blockingCount(state);
  const open = openAttention(state).length;
  const cs = crumbs(route, state);
  const shown = cs.length > 2 ? cs.slice(1) : cs.slice(-1);
  const inProject = route.name === "project";
  const nextTheme = state.theme === "dark" ? "light" : "dark";

  return (
    <header style={{ height: 52, flex: "none", display: "flex", alignItems: "center", gap: 14, padding: "0 14px 0 16px", borderBottom: "1px solid var(--line)", background: "var(--surface-1)", position: "relative", zIndex: 20 }}>
      <button type="button" className="ibtn show-md" aria-label="Open navigation" onClick={() => ui.setNavDrawer(true)}>
        <Icon name="menu" />
      </button>
      <a
        href="#home"
        aria-label="Xccelera home"
        className="logo-slot"
        style={{ color: "var(--text)", display: "flex", alignItems: "center", width: 224, flex: "none" }}
        onClick={(e) => {
          e.preventDefault();
          go(R.home());
        }}
      >
        <Logo height={22} />
      </a>
      <nav aria-label="Breadcrumb" className="hide-sm" style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12.5, minWidth: 0, flex: 1, overflow: "hidden" }}>
        {shown.map((c, i) => {
          const last = i === shown.length - 1;
          return (
            <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 7, minWidth: 0, flex: last ? "0 1 auto" : "none", overflow: last ? "hidden" : undefined }}>
              {i > 0 && <span style={{ color: "var(--text-3)", opacity: 0.6 }}>/</span>}
              {c.to && !last ? (
                <a href="#" onClick={(e) => (e.preventDefault(), go(c.to!))} style={{ color: "var(--text-3)", whiteSpace: "nowrap", textDecoration: "none" }}>
                  {c.label}
                </a>
              ) : (
                <span className="truncate1" aria-current={last ? "page" : undefined} style={{ color: last ? "var(--text)" : "var(--text-3)", fontWeight: last ? 500 : 400 }}>
                  {c.label}
                </span>
              )}
            </span>
          );
        })}
      </nav>
      <button
        type="button"
        onClick={() => ui.openPalette()}
        aria-label="Ask or jump to anything"
        style={{ flex: "0 1 380px", minWidth: 40, height: 32, display: "flex", alignItems: "center", gap: 8, padding: "0 10px", borderRadius: 8, background: "var(--surface-2)", border: "1px solid var(--line)", color: "var(--text-3)", cursor: "text" }}
      >
        <Icon name="search" />
        <span className="hide-sm truncate1" style={{ flex: 1, textAlign: "left" }}>Ask or jump to anything</span>
        <span className="hide-sm">
          <Kbd>Cmd K</Kbd>
        </span>
      </button>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, alignItems: "center" }}>
        <span className="hide-sm" style={{ display: "contents" }}>
          <RunIndicator />
        </span>
        <a
          href="#attention"
          onClick={(e) => (e.preventDefault(), go(R.attention()))}
          aria-label={`My Attention, ${blocking} item${blocking === 1 ? "" : "s"} block work${open > blocking ? `, ${open - blocking} more waiting` : ""}`}
          title="My Attention"
          className="ibtn"
        >
          <Icon name="bell" />
          {blocking > 0 ? (
            <span style={{ position: "absolute", top: -5, right: -5, minWidth: 16, height: 16, borderRadius: 8, background: "var(--waiting)", color: "#1A1200", font: "600 9.5px var(--font-sans)", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>{blocking}</span>
          ) : open > 0 ? (
            <span style={{ position: "absolute", top: 3, right: 3, width: 7, height: 7, borderRadius: 4, background: "var(--waiting)" }} />
          ) : null}
        </a>
        <button type="button" className="ibtn hide-sm" onClick={() => dispatch({ type: "theme", theme: nextTheme })} aria-label={`Switch to ${nextTheme} theme`} title={`Switch to ${nextTheme} theme`}>
          <Icon name={state.theme === "dark" ? "sun" : "moon"} />
        </button>
        <button type="button" className="btn btn-primary" onClick={() => go(inProject ? R.wb(route.projectId, "new") : R.newProject())} title={inProject ? "Start an objective in this project (N)" : "Objectives live in projects. Start with a new project. (N)"}>
          <Icon name="plus" />
          <span className="hide-sm">New objective</span>
        </button>
        <AccountMenu />
      </div>
    </header>
  );
}
