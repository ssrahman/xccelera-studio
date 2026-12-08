"use client";
/*
 * A capability-contributed view. The shell renders every view with the same platform
 * components (Phase 3 UX-12): a table from the view's declared columns, or the artifacts of the
 * types the view lists. The shell itself has no domain knowledge.
 */
import { Icon } from "@/components/ui/Icon";
import { Menu, MenuItem } from "@/components/ui/overlay";
import { CapMark, Empty, Participant } from "@/components/ui/primitives";
import { capById } from "@/data/capabilities";
import type { Project, ViewData, ViewKind } from "@/data/types";
import { capFromSlug, capSlug, kindSlug, resourceKindLabel, VIEW_ARTIFACT_TYPES } from "@/lib/nav";
import { R, useRouter } from "@/lib/router";
import { isActive, useStore } from "@/state/store";

const tone = (s?: ViewData["rows"][number]["status"]) => (s === "ok" ? "var(--passed)" : s === "wait" ? "var(--waiting)" : s === "crit" ? "var(--critical)" : s === "run" ? "var(--running)" : "var(--text-3)");

export function CapabilityView({ project: p }: { project: Project }) {
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const capId = capFromSlug(route.name === "project" ? route.a : undefined);
  const viewId = (route.name === "project" ? route.b : undefined) as ViewKind | undefined;
  if (!capId) return <Empty icon="cap" title="This view does not exist" action={<button type="button" className="btn" onClick={() => go(R.p(p.id))}>Back to the overview</button>} />;
  const cap = capById(capId);
  const nav = cap.nav.find((n) => n.id === viewId);
  const kept = p.artifacts.filter((a) => a.capId === capId);

  if (!isActive(p, capId)) {
    return (
      <Empty
        icon="cap"
        title={`${cap.name} is not active in ${p.name}`}
        action={
          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
            <button type="button" className="btn btn-primary" onClick={() => go(R.p(p.id, "activate", capSlug(capId)))}>{p.capabilities.some((c) => c.capId === capId) ? "Reactivate" : "Activate"} {cap.short}</button>
            {kept.length > 0 && <button type="button" className="btn" onClick={() => go(R.p(p.id, "artifacts"))}>Open its {kept.length} artifacts</button>}
          </div>
        }
      >
        {nav ? `${nav.label} left this project's menu with it.` : "Its views are not in this project's menu."} Nothing was deleted: artifacts, decisions and the audit log stay readable.
      </Empty>
    );
  }
  if (!nav) return <Empty icon="cap" title="This view does not exist" action={<button type="button" className="btn" onClick={() => go(R.p(p.id))}>Back to the overview</button>} />;

  const needs = nav.whenResource && !p.resources.some((r) => r.kind === nav.whenResource) ? nav.whenResource : undefined;
  const data = p.views[nav.id];
  const types = VIEW_ARTIFACT_TYPES[nav.id];
  const artifacts = types ? p.artifacts.filter((a) => types.includes(a.type)) : [];
  const start = (text: string) => {
    const id = `ov${state.seq + 1}`;
    dispatch({ type: "objective-create", projectId: p.id, text, id });
    go(R.wb(p.id, id, "express"));
  };

  return (
    <div className="scroll" style={{ flex: 1, padding: "18px 24px 32px" }}>
      <header style={{ display: "flex", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div className="lb" style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <CapMark capId={capId} size={7} />
            {cap.name} · contributed view
          </div>
          <h1 style={{ margin: "6px 0 0", fontSize: 21, fontWeight: 600 }}>{nav.label}</h1>
          {data?.intro && <div style={{ color: "var(--text-2)", marginTop: 4 }}>{data.intro}</div>}
        </div>
        {cap.entryPoints.length > 0 && (
          <Menu label="Start from this capability" align="right" width={240} trigger={(t) => (<button type="button" className="btn" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu"><Icon name="plus" size={14} />Start an objective</button>)}>
            {(close) => cap.entryPoints.map((e) => (
              <MenuItem key={e} icon="spark" onSelect={() => (close(), start(e))}>{e}</MenuItem>
            ))}
          </Menu>
        )}
        <button type="button" className="btn btn-quiet" onClick={() => go(R.p(p.id, "capabilities", capSlug(capId)))}>About {cap.short}</button>
      </header>

      <div style={{ marginTop: 18 }}>
        {needs ? (
          <Empty icon="plug" title={`${nav.label} needs ${resourceKindLabel(needs).toLowerCase()}`} action={<button type="button" className="btn btn-primary" onClick={() => go(R.p(p.id, "integrations", "bind", kindSlug(needs)))}>Bind one</button>}>
            {cap.name} shows this view once the project binds one.
          </Empty>
        ) : data && data.rows.length > 0 ? (
          <>
            <table className="tb" style={{ width: "100%" }}>
              <thead>
                <tr>
                  {data.columns.map((c, i) => (
                    <th key={c} className={i > 1 ? "hide-sm" : undefined}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id} tabIndex={r.link ? 0 : undefined} style={{ cursor: r.link ? "pointer" : undefined }} onClick={() => r.link && go(r.link)} onKeyDown={(e) => e.key === "Enter" && r.link && go(r.link)}>
                    {r.cells.map((c, i) => (
                      <td key={i} className={i > 1 ? "hide-sm" : undefined}>
                        {i === 0 ? (
                          <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                            {r.status && <span className={r.status === "run" ? "dot ring-running" : "dot"} style={{ background: tone(r.status) }} />}
                            <span style={{ color: r.link ? "var(--text)" : undefined, fontWeight: r.link ? 500 : undefined }}>{c}</span>
                          </span>
                        ) : (
                          c
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {data.summary && <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--text-3)" }}>{data.summary}</div>}
          </>
        ) : artifacts.length > 0 ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 }}>
            {artifacts.map((a) => (
              <button key={a.id} type="button" className="pn" style={{ textAlign: "left", padding: 14, cursor: "pointer" }} onClick={() => go(R.p(p.id, "artifacts", a.id))}>
                <span className="lb" style={{ display: "block" }}>{a.type} · v{a.version}</span>
                <span style={{ display: "block", fontWeight: 600, marginTop: 6 }}>{a.title}</span>
                <span style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10, fontSize: 12, color: "var(--text-3)" }}>
                  {a.provenance[0] && <Participant who={a.provenance[0].who} size={18} />}
                  {a.status} · {a.updated}
                  {a.findingsOpen > 0 && <span style={{ color: "var(--critical)" }}>· {a.findingsOpen} open findings</span>}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <Empty
            icon="spark"
            title={`No ${nav.label.toLowerCase()} yet`}
            action={cap.entryPoints[0] ? <button type="button" className="btn btn-primary" onClick={() => start(cap.entryPoints[0])}>{cap.entryPoints[0]}</button> : undefined}
          >
            {cap.name} fills this view as objectives run. Start one from an entry point.
          </Empty>
        )}
      </div>
    </div>
  );
}
