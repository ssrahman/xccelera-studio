"use client";
/* Project overview (Phase 3 Section 7.7): purpose, objectives, how deliverables connect, composition, decisions. */
import { Icon } from "@/components/ui/Icon";
import { CapMark, Dot } from "@/components/ui/primitives";
import { capById } from "@/data/capabilities";
import { personById } from "@/data/people";
import type { Artifact, Project } from "@/data/types";
import { money } from "@/lib/format";
import { capSlug, resolveNav, resourceKindName, viewKey } from "@/lib/nav";
import { R, useRouter } from "@/lib/router";
import { useStore } from "@/state/store";

function chain(p: Project): (Artifact | { planned: string; capId: string; note: string })[] {
  const linked = p.artifacts.filter((a) => a.relations.some((r) => r.kind === "informs" || r.kind === "satisfies") && a.status !== "superseded");
  // Activation order stands in for the order capabilities hand work to each other; the Core Kit goes last.
  const rank = (capId: string) => (capId === "core" ? 99 : p.capabilities.findIndex((c) => c.capId === capId));
  const sorted = [...linked].sort((a, b) => rank(a.capId) - rank(b.capId)).slice(0, 3);
  const out: (Artifact | { planned: string; capId: string; note: string })[] = [...sorted];
  for (const o of p.objectives) {
    const st = o.steps.find((s) => s.status === "proposed" && s.capId !== "core");
    if (st) {
      out.push({ planned: st.title, capId: st.capId, note: `planned · step ${st.n}, not approved` });
      break;
    }
  }
  return out.slice(0, 4);
}

export function Overview({ project: p }: { project: Project }) {
  const { state } = useStore();
  const { go } = useRouter();
  const owner = personById(p.ownerId);
  const links = chain(p);
  const groups = resolveNav(p);
  const agents = state.agents.filter((a) => p.agentIds.includes(a.id));
  const teams = agents.filter((a) => a.kind === "team").length;
  const kinds = p.resources.reduce<Record<string, number>>((m, r) => ((m[r.kind] = (m[r.kind] ?? 0) + 1), m), {});

  return (
    <div className="scroll" style={{ flex: 1 }}>
      <div style={{ padding: "24px 32px 48px", maxWidth: 1200 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
          <div style={{ flex: 1 }}>
            <div className="lb">
              Project · owner {owner.name} · since {p.since}
            </div>
            <h1 style={{ margin: "8px 0 6px", fontSize: 22, fontWeight: 600 }}>{p.name}</h1>
            <div style={{ fontSize: 16, lineHeight: "24px", color: "var(--text-2)" }}>{p.purpose}.</div>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => go(R.wb(p.id, "new"))}>
            <Icon name="plus" />
            New objective
          </button>
        </div>

        <h2 style={{ fontSize: 15, fontWeight: 600, margin: "28px 0 10px" }}>Objectives</h2>
        <div className="pn" style={{ overflow: "hidden" }}>
          {p.objectives.map((o, i) => {
            const spent = o.steps.reduce((n, s) => n + s.spent, 0);
            const done = o.steps.filter((s) => s.status === "done").length;
            return (
              <button key={o.id} type="button" onClick={() => go(R.wb(p.id, o.id))} className="card-row" style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "13px 18px", border: 0, borderTop: i ? "1px solid var(--line)" : 0, background: "transparent", textAlign: "left", cursor: "pointer" }}>
                {o.completed ? <Icon name="check" size={15} style={{ color: "var(--passed)" }} /> : o.stage === "express" ? <Dot hollow /> : <Dot tone={o.stage === "run" ? "run" : "wait"} />}
                <span className="se" style={{ flex: 1, fontSize: 17, lineHeight: "22px" }}>{o.title}</span>
                <span className="chip" style={{ color: o.completed ? "var(--passed)" : o.stage === "run" ? "var(--running)" : o.stage === "express" ? undefined : "var(--waiting)" }}>
                  {o.completed ? `Achieved · ${o.criteria.filter((c) => c.state !== "removed").length} of ${o.criteria.filter((c) => c.state !== "removed").length}` : o.stage === "run" ? `Run · ${done} of ${o.steps.length} steps` : o.status}
                </span>
                <span className="mo" style={{ color: "var(--text-3)", width: 120, textAlign: "right" }}>{o.completed ? `${money(Math.round(spent))} spent` : o.budget ? `${money(Math.round(spent))} of ${money(o.budget)}` : "no budget yet"}</span>
              </button>
            );
          })}
          {p.objectives.length === 0 && <div style={{ padding: 18, color: "var(--text-3)" }}>No objectives yet. Start one with New objective.</div>}
        </div>

        {links.length > 0 && (
          <>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, margin: "28px 0 10px" }}>
              <h2 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>How the deliverables connect</h2>
              <span style={{ fontSize: 12, color: "var(--text-3)" }}>typed links in the project&apos;s artifact graph</span>
            </div>
            <div style={{ display: "flex", alignItems: "stretch", gap: 0, overflowX: "auto" }}>
              {links.map((l, i) => {
                const planned = "planned" in l;
                const rel = i < links.length - 1 ? (planned ? "" : (l as Artifact).relations.find((r) => r.kind === "informs" || r.kind === "satisfies")?.kind ?? "informs") : "";
                const nextPlanned = i < links.length - 1 && "planned" in links[i + 1];
                return (
                  <div key={i} style={{ display: "flex", alignItems: "center", flex: 1, minWidth: 200 }}>
                    <button
                      type="button"
                      onClick={() => (planned ? go(R.wb(p.id, p.objectives.find((o) => o.steps.some((s) => s.title === l.planned))?.id, "plan")) : go(R.p(p.id, "artifacts", (l as Artifact).id)))}
                      className={planned ? "pn proposed card-row" : "pn card-row"}
                      style={{ flex: 1, padding: "12px 14px", textAlign: "left", cursor: "pointer", minWidth: 0 }}
                    >
                      <span className="mo" style={{ display: "flex", gap: 6, alignItems: "center", color: "var(--text-3)", fontSize: 10.5 }}>
                        <CapMark capId={l.capId} size={7} />
                        {planned ? `${l.capId}.feature` : (l as Artifact).type}
                      </span>
                      <span style={{ display: "block", fontWeight: 500, marginTop: 6 }}>{planned ? l.planned : (l as Artifact).title}</span>
                      <span style={{ display: "block", fontSize: 12, marginTop: 6, color: planned ? "var(--text-3)" : (l as Artifact).status === "accepted" ? "var(--passed)" : "var(--waiting)" }}>
                        {planned ? l.note : `v${(l as Artifact).version} · ${(l as Artifact).status}${(l as Artifact).findingsOpen ? `, ${(l as Artifact).findingsOpen} open finding${(l as Artifact).findingsOpen === 1 ? "" : "s"}` : ""}`}
                      </span>
                    </button>
                    {i < links.length - 1 && (
                      <span className="mo" style={{ width: 54, flex: "none", textAlign: "center", fontSize: 10, color: "var(--text-3)", borderBottom: "1px solid var(--line-strong)", paddingBottom: 3 }}>
                        {nextPlanned ? "satisfied by" : rel}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="split-2" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 28, marginTop: 30 }}>
          <section>
            <h2 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 10px" }}>
              Composition <span style={{ color: "var(--text-3)", fontWeight: 400 }}>v{p.composition}</span>
            </h2>
            {p.capabilities.map((c) => {
              const cap = capById(c.capId);
              return (
                <button key={c.capId} type="button" onClick={() => go(R.p(p.id, "capabilities", capSlug(c.capId)))} className="card-row" style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "5px 4px", border: 0, background: "transparent", textAlign: "left", cursor: "pointer", borderRadius: 4, opacity: c.status === "active" ? 1 : 0.55 }}>
                  <CapMark capId={c.capId} />
                  <span style={{ flex: 1 }}>{cap.name}</span>
                  {c.activatedAt === "today" || c.activatedAt === "2 days ago" ? <span className="chip" style={{ color: "var(--signal-ink)", background: "var(--signal-soft)" }}>{c.activatedAt}</span> : null}
                  {c.status === "suspended" && <span className="chip">deactivated</span>}
                  <span className="mo" style={{ color: "var(--text-3)" }}>{c.capId === "core" ? "native" : c.version}</span>
                </button>
              );
            })}
            <div className="hr" style={{ margin: "12px 0" }} />
            <div style={{ fontSize: 12.5, color: "var(--text-2)", display: "flex", flexDirection: "column", gap: 8 }}>
              <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, textAlign: "left", cursor: "pointer", fontSize: 12.5, color: "var(--text-2)" }} onClick={() => go(R.p(p.id, "integrations"))}>
                {p.resources.length} resources: {Object.entries(kinds).map(([k, n]) => `${n} ${k.replace("-", " ")}${n === 1 ? "" : "s"}`).join(", ")}
              </button>
              <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, textAlign: "left", cursor: "pointer", fontSize: 12.5, color: "var(--text-2)" }} onClick={() => go(R.p(p.id, "team"))}>
                {p.memberIds.length} people, {agents.length} agents{teams ? ` in ${teams} team${teams === 1 ? "" : "s"}` : ""}
              </button>
              <span>Policy: {p.policyPreset.toLowerCase()} preset</span>
            </div>
          </section>
          <section>
            <h2 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 10px" }}>Recent decisions</h2>
            {p.decisions.slice(0, 4).map((d) => (
              <button key={d.id} type="button" onClick={() => go(R.p(p.id, "artifacts", "decisions"))} className="card-row" style={{ width: "100%", display: "block", padding: "4px 4px 8px", border: 0, background: "transparent", textAlign: "left", cursor: "pointer", borderRadius: 4 }}>
                <span className="se" style={{ fontSize: 15 }}>
                  <span className="mo" style={{ color: "var(--text-3)", fontSize: 11.5 }}>{d.id} </span>
                  {d.text}
                </span>
                <span style={{ display: "block", fontSize: 12, color: "var(--text-3)" }}>
                  {d.by} · {d.note}
                </span>
              </button>
            ))}
            {p.decisions.length === 0 && <div style={{ color: "var(--text-3)" }}>No decisions recorded yet.</div>}
          </section>
          <section>
            <h2 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 10px" }}>From capabilities</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {groups.map((g) => {
                // Built only from the manifest and project data, the same way for every capability.
                const first = g.entries[0];
                const withSummary = g.entries.find((e) => p.views[viewKey(g.capId, e.id)]?.summary);
                const arts = p.artifacts.filter((a) => a.capId === g.capId);
                const bound = capById(g.capId)
                  .requires.map((r) => ({ name: resourceKindName(r.kind).toLowerCase(), n: p.resources.filter((x) => x.kind === r.kind).length }))
                  .filter((x) => x.n > 0)
                  .map((x) => `${x.n} ${x.n === 1 ? x.name : x.name.replace(/y$/, "ie") + "s"} bound`);
                const line = withSummary
                  ? `${withSummary.label}: ${p.views[viewKey(g.capId, withSummary.id)]!.summary}`
                  : [...bound, `${arts.length} artifact${arts.length === 1 ? "" : "s"}, ${arts.filter((a) => a.status === "in review").length} in review`].join(". ") + ".";
                return (
                  <button key={g.capId} type="button" className="pn card-row" onClick={() => first && go(R.view(p.id, g.capId, first.id))} style={{ padding: "12px 14px", textAlign: "left", cursor: "pointer" }}>
                    <span className="lb" style={{ color: `var(--cap-${g.marker})` }}>{capById(g.capId).short}</span>
                    <span style={{ display: "block", marginTop: 6 }}>{line}</span>
                  </button>
                );
              })}
              {groups.length === 0 && <div style={{ color: "var(--text-3)", fontSize: 12.5 }}>Only the Core Kit is active. Add a capability when an objective needs one.</div>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
