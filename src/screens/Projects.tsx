"use client";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { CapMark, Empty, Meter, PageHeader, Participant, ProjectTile } from "@/components/ui/primitives";
import { capById } from "@/data/capabilities";
import { R, useRouter } from "@/lib/router";
import { openAttention, useStore, workspaceProjects } from "@/state/store";

export function Projects() {
  const { state } = useStore();
  const { go } = useRouter();
  const [q, setQ] = useState("");
  const list = workspaceProjects(state).filter((p) => `${p.name} ${p.purpose}`.toLowerCase().includes(q.toLowerCase()));
  const att = openAttention(state);
  return (
    <div className="scroll" style={{ flex: 1 }}>
      <PageHeader
        eyebrow="Projects"
        title="All projects"
        sub="Every piece of work lives in a project with an objective. Each project composes its own capabilities, resources and agents."
        actions={
          <>
            <label style={{ position: "relative" }}>
              <span className="sr-only">Filter projects</span>
              <Icon name="search" size={14} style={{ position: "absolute", left: 9, top: 9, color: "var(--text-3)" }} />
              <input className="ip" placeholder="Filter" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 28, width: 220 }} />
            </label>
            <button type="button" className="btn btn-primary" onClick={() => go(R.newProject())}>
              <Icon name="plus" />
              New project
            </button>
          </>
        }
      />
      <div style={{ padding: "0 28px 40px" }}>
        {list.length === 0 ? (
          <Empty icon="proj" title={q ? `No project matches “${q}”` : "No projects in this workspace yet"} action={<button className="btn btn-primary" onClick={() => go(R.newProject())}>New project</button>}>
            Start from one sentence about the outcome you want.
          </Empty>
        ) : (
          <table className="tb">
            <thead>
              <tr>
                <th>Project</th>
                <th>Capabilities</th>
                <th>Objectives</th>
                <th>Needs you</th>
                <th style={{ width: 220 }}>Budget</th>
                <th>Owner</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const caps = p.capabilities.filter((c) => c.status === "active");
                return (
                  <tr key={p.id} onClick={() => go(R.p(p.id))} style={{ cursor: "pointer" }}>
                    <td>
                      <a href={`#p-${p.id}-overview`} onClick={(e) => e.preventDefault()} style={{ display: "flex", gap: 10, alignItems: "center", color: "inherit", textDecoration: "none" }}>
                        <ProjectTile code={p.code} />
                        <span>
                          <span style={{ display: "block", fontWeight: 500 }}>{p.name}</span>
                          <span style={{ display: "block", fontSize: 12, color: "var(--text-3)", maxWidth: 380 }} className="truncate1">{p.purpose}</span>
                        </span>
                      </a>
                    </td>
                    <td>
                      <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {caps.map((c) => (
                          <span key={c.capId} className="chip">
                            <CapMark capId={c.capId} size={7} />
                            {capById(c.capId).short}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="mo">{p.objectives.filter((o) => !o.completed).length} open</td>
                    <td className="mo" style={{ color: att.some((a) => a.projectId === p.id) ? "var(--waiting)" : "var(--text-3)" }}>{att.filter((a) => a.projectId === p.id).length || "none"}</td>
                    <td>
                      <Meter spent={p.budget.spent} reserved={p.budget.reserved} limit={p.budget.limit} />
                    </td>
                    <td>
                      <Participant who={{ kind: "person", id: p.ownerId }} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
