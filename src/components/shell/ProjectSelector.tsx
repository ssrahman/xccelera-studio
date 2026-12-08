"use client";
/*
 * Project selector, top left of the sidebar (owner revision, 8 Dec): find, recent projects with
 * their capability markers, View all, New project, and the workspace switch in its footer.
 */
import { useState } from "react";
import { WORKSPACES } from "@/data/people";
import type { Project } from "@/data/types";
import { R, useRouter } from "@/lib/router";
import { useStore, workspaceProjects } from "@/state/store";
import { Icon } from "../ui/Icon";
import { Menu, MenuItem, MenuLabel, MenuSep } from "../ui/overlay";
import { CapMark, ProjectTile } from "../ui/primitives";

export function ProjectSelector({ current }: { current?: Project }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const [q, setQ] = useState("");
  const ws = WORKSPACES.find((w) => w.id === state.workspaceId)!;
  const projects = workspaceProjects(state).filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <Menu
      label="Projects"
      width={300}
      trigger={(t) => (
        <button
          type="button"
          onClick={t.toggle}
          aria-expanded={t["aria-expanded"]}
          aria-haspopup="menu"
          style={{ width: 228, display: "flex", alignItems: "center", gap: 10, padding: 8, borderRadius: 8, border: "1px solid var(--line-strong)", background: "var(--surface-2)", color: "var(--text)", cursor: "pointer", textAlign: "left" }}
        >
          <ProjectTile code={current?.code ?? (ws.id === "product" ? "HP" : "HS")} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="lb" style={{ display: "block", fontSize: 9.5 }}>{current ? "Project" : ws.name}</span>
            <span className="truncate1" style={{ display: "block", fontWeight: 600, fontSize: 13.5 }}>{current?.name ?? "All projects"}</span>
          </span>
          <Icon name="chev" style={{ color: "var(--text-3)" }} />
        </button>
      )}
    >
      {(close) => (
        <>
          <label style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 4px 4px" }}>
            <span className="sr-only">Find a project</span>
            <span style={{ position: "relative", flex: 1 }}>
              <Icon name="search" size={14} style={{ position: "absolute", left: 9, top: 9, color: "var(--text-3)" }} />
              <input className="ip" placeholder="Find a project" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 28 }} />
            </span>
          </label>
          <MenuLabel>{q ? "Matches" : "Recent projects"}</MenuLabel>
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitem"
              className={`ni${p.id === current?.id ? " on" : ""}`}
              style={{ minHeight: 40, gap: 10 }}
              onClick={() => {
                close();
                setQ("");
                go(R.p(p.id));
                dispatch({ type: "recent", label: p.name, route: `p-${p.id}-overview` });
              }}
            >
              <ProjectTile code={p.code} size={24} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="truncate1" style={{ display: "block" }}>{p.name}</span>
                <span style={{ display: "flex", gap: 3, marginTop: 3 }}>
                  {p.capabilities.filter((c) => c.status === "active" && c.capId !== "core").map((c) => (
                    <CapMark key={c.capId} capId={c.capId} size={7} />
                  ))}
                  {p.capabilities.filter((c) => c.status === "active").length === 1 && <span style={{ fontSize: 10.5, color: "var(--text-3)" }}>Core Kit only</span>}
                </span>
              </span>
              {p.id === current?.id && <Icon name="check" size={14} style={{ color: "var(--signal-ink)" }} />}
            </button>
          ))}
          {!projects.length && <div style={{ padding: "8px", color: "var(--text-3)", fontSize: 12 }}>No project matches “{q}”.</div>}
          <MenuSep />
          <MenuItem icon="proj" onSelect={() => (close(), go(R.projects()))}>View all projects</MenuItem>
          <MenuItem icon="plus" onSelect={() => (close(), go(R.newProject()))}>New project</MenuItem>
          <MenuSep />
          <MenuLabel>{ws.org} workspaces</MenuLabel>
          {WORKSPACES.map((w) => (
            <button
              key={w.id}
              type="button"
              role="menuitem"
              className={`ni${w.id === state.workspaceId ? " on" : ""}`}
              onClick={() => {
                close();
                if (w.id !== state.workspaceId) {
                  dispatch({ type: "workspace", id: w.id });
                  go(R.home());
                }
              }}
            >
              <Icon name="building" />
              <span style={{ flex: 1 }}>{w.name}</span>
              {w.id === state.workspaceId ? <Icon name="check" size={14} style={{ color: "var(--signal-ink)" }} /> : null}
            </button>
          ))}
        </>
      )}
    </Menu>
  );
}
