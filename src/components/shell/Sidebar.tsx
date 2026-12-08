"use client";
/*
 * The project sidebar (spine). Core entries are always present; capability groups come only from
 * the navigation resolver (Spec 6.3), so activating or deactivating a capability changes this menu.
 * Outside a project the sidebar lists your work across projects.
 */
import { useState } from "react";
import { capById } from "@/data/capabilities";
import type { Project } from "@/data/types";
import { kindSlug, resolveNav, resourceKindLabel, markerVar, slug } from "@/lib/nav";
import { R, useRouter, type Route } from "@/lib/router";
import { blockingCount, liveRuns, openAttention, useStore, workspaceProjects } from "@/state/store";
import { useUI } from "@/state/ui";
import { Icon, type IconName } from "../ui/Icon";
import { Menu, MenuItem, MenuLabel, MenuSep } from "../ui/overlay";
import { CapMark, Dot, Meter, ProjectTile } from "../ui/primitives";
import { ProjectSelector } from "./ProjectSelector";

function NavLink({ to, icon, label, current, extra, small }: { to: Route | string; icon?: IconName; label: React.ReactNode; current?: boolean; extra?: React.ReactNode; small?: boolean }) {
  const { go } = useRouter();
  const { setNavDrawer } = useUI();
  const href = typeof to === "string" ? to : undefined;
  return (
    <a
      href={href ? `#${href}` : undefined}
      onClick={(e) => {
        e.preventDefault();
        setNavDrawer(false);
        go(to);
      }}
      className="ni"
      aria-current={current ? "page" : undefined}
      style={{ minHeight: small ? 26 : 28, cursor: "pointer" }}
    >
      {icon && <Icon name={icon} size={small ? 15 : 16} />}
      <span className="truncate1" style={{ flex: 1, minWidth: 0 }}>{label}</span>
      {extra}
    </a>
  );
}

const Count = ({ n, tone }: { n?: number; tone?: string }) => (n ? <span className="mo" style={{ marginLeft: "auto", color: tone ?? "var(--text-3)", fontSize: 10.5 }}>{n}</span> : null);

export function ProjectSidebar({ project }: { project: Project }) {
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const [showOverflow, setShowOverflow] = useState<Record<string, boolean>>({});
  const r = route.name === "project" ? route : undefined;
  const groups = resolveNav(project, state.newEntries[project.id]);
  const notices = state.notices.filter((n) => n.projectId === project.id);
  const live = state.runs.filter((x) => x.projectId === project.id && (x.status === "running" || x.status === "waiting"));
  const cloudN = live.filter((x) => x.location.kind !== "local").length;
  const localN = live.length - cloudN;
  const waitingHere = openAttention(state).some((a) => a.projectId === project.id);
  const openWork = project.workItems.filter((w) => !["done", "cancelled"].includes(w.status)).length;
  const objective = project.objectives.find((o) => !o.completed) ?? project.objectives[0];

  const core: { s: Route; icon: IconName; label: string; key: string; extra?: React.ReactNode }[] = [
    { s: R.p(project.id), icon: "ov", label: "Overview", key: "overview" },
    { s: R.wb(project.id), icon: "wb", label: "Workbench", key: "workbench", extra: waitingHere ? <span style={{ marginLeft: "auto" }}><Dot tone="wait" title="Waiting for you" /></span> : undefined },
    { s: R.p(project.id, "work"), icon: "work", label: "Work", key: "work", extra: <Count n={openWork} /> },
    { s: R.p(project.id, "artifacts"), icon: "art", label: "Artifacts", key: "artifacts" },
    { s: R.p(project.id, "activity"), icon: "act", label: "Activity", key: "activity" },
  ];
  const projectSection: { s: Route; icon: IconName; label: string; key: string }[] = [
    { s: R.p(project.id, "agents"), icon: "agent", label: "Agents", key: "agents" },
    { s: R.p(project.id, "automations"), icon: "auto", label: "Automations", key: "automations" },
    { s: R.p(project.id, "integrations"), icon: "plug", label: "Integrations", key: "integrations" },
    { s: R.p(project.id, "capabilities"), icon: "cap", label: "Capabilities", key: "capabilities" },
    { s: R.p(project.id, "team"), icon: "team", label: "Team and budget", key: "team" },
  ];

  return (
    <aside aria-label="Project" style={{ width: 248, flex: "none", background: "var(--surface-1)", borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", padding: "14px 10px 12px", gap: 16, height: "100%", overflowY: "auto", overflowX: "hidden" }}>
      <ProjectSelector current={project} />
      <div style={{ padding: "0 8px" }}>
        <div style={{ fontSize: 13, lineHeight: 1.4, color: "var(--text-2)" }}>{project.purpose}</div>
        <div style={{ marginTop: 10 }}>
          <Meter spent={project.budget.spent} reserved={project.budget.reserved} limit={project.budget.limit} label={`Budget: ${objective?.code ?? "project"}`} />
        </div>
      </div>

      {notices.map((n) => (
        <div key={n.id} role="status" className="fade-in" style={{ margin: "0 2px", padding: "8px 10px", borderRadius: 6, background: n.kind === "removed" ? "var(--surface-3)" : "var(--signal-soft)", color: "var(--text)", fontSize: 12, display: "flex", gap: 8, alignItems: "flex-start" }}>
          <Icon name={n.kind === "removed" ? "info" : "spark"} size={14} style={{ color: n.kind === "removed" ? "var(--text-3)" : "var(--signal-ink)", marginTop: 1 }} />
          <span style={{ flex: 1 }}>
            {n.text}
            {n.kind === "removed" && (
              <button type="button" className="link" style={{ display: "block", marginTop: 4, background: "none", border: 0, padding: 0, cursor: "pointer", fontSize: 12 }} onClick={() => go(R.p(project.id, "capabilities", n.capId))}>
                Reactivate or review
              </button>
            )}
          </span>
          <button type="button" className="ibtn ibtn-sm" style={{ width: 18, height: 18 }} aria-label="Dismiss notice" onClick={() => dispatch({ type: "notice-dismiss", id: n.id })}>
            <Icon name="x" size={11} />
          </button>
        </div>
      ))}

      <nav aria-label="Project core" style={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {core.map((c) => (
          <NavLink key={c.key} to={c.s} icon={c.icon} label={c.label} current={r?.surface === c.key} extra={c.extra} />
        ))}
      </nav>

      {groups.map((g) => {
        const open = showOverflow[g.capId];
        const entries = open ? [...g.entries, ...g.overflow] : g.entries;
        return (
          <nav key={g.capId} aria-label={g.name} className="fade-in">
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 4px 0 8px", marginBottom: 4 }}>
              <CapMark capId={g.capId} />
              <span className="lb" style={{ flex: 1 }}>{g.name}</span>
              <Menu
                label={`${g.name} options`}
                align="right"
                width={230}
                trigger={(t) => (
                  <button type="button" className="ibtn ibtn-sm" style={{ width: 20, height: 20 }} aria-label={`${g.name} options`} onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">
                    <Icon name="more" size={13} />
                  </button>
                )}
              >
                {(close) => (
                  <>
                    <MenuItem icon="cap" onSelect={() => (close(), go(R.p(project.id, "capabilities", g.capId)))}>Manage {capById(g.capId).short}</MenuItem>
                    <MenuSep />
                    <MenuLabel>Views in this menu</MenuLabel>
                    {capById(g.capId).nav.map((n) => {
                      const key = `${g.capId}.${n.id}`;
                      const hiddenByYou = project.hiddenViews.includes(key);
                      const needs = g.hidden.find((h) => h.id === n.id && h.reason.startsWith("needs"));
                      return (
                        <MenuItem key={n.id} icon={hiddenByYou || needs ? "hide" : "eye"} disabled={!!needs} title={needs?.reason} hint={needs ? "needs resource" : hiddenByYou ? "Show" : "Hide"} onSelect={() => dispatch({ type: "view-hide", projectId: project.id, key, hidden: !hiddenByYou })}>
                          {n.label}
                        </MenuItem>
                      );
                    })}
                  </>
                )}
              </Menu>
            </div>
            <div style={{ marginLeft: 11, paddingLeft: 6, borderLeft: `1.5px solid ${markerVar(g.marker)}`, display: "flex", flexDirection: "column", gap: 1 }}>
              {entries.map((e) => (
                <NavLink
                  key={e.id}
                  small
                  to={R.view(project.id, g.capId, e.id)}
                  label={e.label}
                  current={r?.surface === "x" && r.a === slug(g.capId) && r.b === slug(e.id)}
                  extra={
                    <>
                      {e.isNew && <span className="new-marker" title="New in this menu">new</span>}
                      <Count n={e.count} />
                    </>
                  }
                />
              ))}
              {g.overflow.length > 0 && (
                <button type="button" className="ni" style={{ minHeight: 24, color: "var(--text-3)", fontSize: 12 }} onClick={() => setShowOverflow({ ...showOverflow, [g.capId]: !open })}>
                  {open ? "Fewer" : `${g.overflow.length} more`}
                </button>
              )}
              {g.missing.map((m) => (
                <button key={m.kind} type="button" onClick={() => go(R.p(project.id, "integrations", "bind", kindSlug(m.kind)))} className="ni" style={{ minHeight: 0, padding: "4px 8px", fontSize: 11.5, color: "var(--text-3)", alignItems: "flex-start" }} title={`Bind ${resourceKindLabel(m.kind)} to show ${m.labels.join(", ")}`}>
                  <Icon name="plus" size={12} style={{ marginTop: 2 }} />
                  <span>
                    {m.labels.join(", ")} needs {resourceKindLabel(m.kind)}. <span className="link">Bind one</span>
                  </span>
                </button>
              ))}
            </div>
          </nav>
        );
      })}

      <nav aria-label="Project settings">
        <div className="lb" style={{ padding: "0 8px", marginBottom: 4 }}>Project</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {projectSection.map((c) => (
            <NavLink key={c.key} small to={c.s} icon={c.icon} label={c.label} current={r?.surface === c.key || (c.key === "capabilities" && r?.surface === "activate")} />
          ))}
        </div>
      </nav>

      {(project.pinned.length > 0 || project.suggested.length > 0) && (
        <div>
          {project.pinned.length > 0 && (
            <>
              <div className="lb" style={{ padding: "0 8px", marginBottom: 4 }}>Pinned</div>
              {project.pinned.map((p) => (
                <NavLink key={p.route} small to={p.route} icon="pin" label={p.label} current={false} />
              ))}
            </>
          )}
          {project.suggested.map((sg) => (
            <div key={sg.route}>
              <div className="lb" style={{ padding: "0 8px", margin: "10px 0 4px" }}>Suggested</div>
              <a
                href={`#${sg.route}`}
                className="ni"
                style={{ flexDirection: "column", alignItems: "flex-start", gap: 0, padding: "4px 8px" }}
                onClick={(e) => {
                  e.preventDefault();
                  go(sg.route);
                }}
              >
                <span>{sg.label}</span>
                <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{sg.reason}</span>
              </a>
            </div>
          ))}
        </div>
      )}

      <button type="button" onClick={() => go(R.p(project.id, "activity"))} style={{ marginTop: "auto", padding: "10px 8px 0", borderTop: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-2)", background: "none", borderLeft: 0, borderRight: 0, borderBottom: 0, cursor: "pointer", textAlign: "left", whiteSpace: "nowrap" }}>
        <Dot tone={live.length ? "run" : "idle"} />
        {live.length} running
        <span style={{ display: "inline-flex", gap: 3, alignItems: "center", color: "var(--text-3)" }}>
          <Icon name="cloud" size={13} />
          {cloudN}
        </span>
        <span style={{ display: "inline-flex", gap: 3, alignItems: "center", color: "var(--text-3)" }}>
          <Icon name="laptop" size={13} />
          {localN}
        </span>
        <span className="mo" style={{ marginLeft: "auto", color: "var(--text-3)", fontSize: 10.5 }} title="Composition version: every activation, binding or upgrade bumps it" aria-label={`Composition version ${project.composition}`}>
          v{project.composition}
        </span>
      </button>
    </aside>
  );
}

export function HomeSidebar() {
  const { state } = useStore();
  const { route } = useRouter();
  const projects = workspaceProjects(state);
  const runs = liveRuns(state);
  const admin = state.persona === "tr";
  const blocking = blockingCount(state);
  const att = openAttention(state).length;
  return (
    <aside aria-label="Your work" style={{ width: 248, flex: "none", background: "var(--surface-1)", borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", padding: "14px 10px 12px", gap: 16, height: "100%", overflowY: "auto", overflowX: "hidden" }}>
      <ProjectSelector />
      <nav aria-label="Main" style={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <NavLink to={R.home()} icon="home" label="Home" current={route.name === "home"} />
        <NavLink to={R.attention()} icon="attn" label="My Attention" current={route.name === "attention"} extra={att ? <Count n={blocking || att} tone={blocking ? "var(--waiting)" : undefined} /> : undefined} />
        <NavLink to={R.projects()} icon="proj" label="All projects" current={route.name === "projects"} />
        <NavLink to={R.newProject()} icon="plus" label="New project" current={route.name === "new-project"} />
      </nav>
      <nav aria-label="Your projects">
        <div className="lb" style={{ padding: "0 8px", marginBottom: 4 }}>Your projects</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {projects.map((p) => (
            <NavLink
              key={p.id}
              to={R.p(p.id)}
              label={
                <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <ProjectTile code={p.code} size={22} />
                  <span className="truncate1" style={{ flex: 1 }}>{p.name}</span>
                  <span style={{ display: "flex", gap: 2 }}>
                    {p.capabilities.filter((c) => c.status === "active" && c.capId !== "core").map((c) => (
                      <CapMark key={c.capId} capId={c.capId} size={6} />
                    ))}
                  </span>
                </span>
              }
            />
          ))}
        </div>
      </nav>
      <nav aria-label="Workspace">
        <div className="lb" style={{ padding: "0 8px", marginBottom: 4 }}>Workspace</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <NavLink small to={R.library("catalog")} icon="cap" label="Capability catalog" current={route.name === "library" && route.kind === "catalog"} />
          <NavLink small to={R.library("agents")} icon="agent" label="Agent library" current={route.name === "library" && route.kind === "agents"} />
          {admin ? (
            <NavLink small to={R.settings("workspace")} icon="set" label="Workspace settings" current={route.name === "settings" && route.tab === "workspace"} />
          ) : (
            <span className="ni" style={{ minHeight: 26, opacity: 0.45, cursor: "not-allowed" }} title="Workspace admins only. Switch to Tomás Reyes in the account menu to try it.">
              <Icon name="set" size={15} />
              <span style={{ flex: 1 }}>Workspace settings</span>
              <span style={{ fontSize: 11 }}>Admins</span>
            </span>
          )}
        </div>
      </nav>
      <div style={{ marginTop: "auto", padding: "10px 8px 0", borderTop: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "var(--text-2)" }}>
        <Dot tone={runs.length ? "run" : "idle"} />
        {runs.length} running across {new Set(runs.map((x) => x.projectId)).size} projects
      </div>
    </aside>
  );
}
