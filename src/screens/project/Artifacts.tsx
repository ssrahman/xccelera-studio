"use client";
/*
 * Artifacts and knowledge (Phase 3 Section 7.14): typed, versioned outputs with relations,
 * provenance and AI involvement, plus project knowledge and the decision log.
 */
import { useState } from "react";
import { ArtifactBody } from "@/components/ArtifactBody";
import { Icon } from "@/components/ui/Icon";
import { Dialog, Menu, MenuItem } from "@/components/ui/overlay";
import { CapMark, Empty, Participant, SimNote, Tabs } from "@/components/ui/primitives";
import { capById } from "@/data/capabilities";
import { personById } from "@/data/people";
import type { Artifact, Project } from "@/data/types";
import { markerVar } from "@/lib/nav";
import { R, useRouter } from "@/lib/router";
import { agentName, useStore } from "@/state/store";

const statusTone = (s: Artifact["status"]) => (s === "accepted" ? "var(--passed)" : s === "in review" ? "var(--waiting)" : s === "changes requested" ? "var(--critical)" : "var(--text-3)");

function Viewer({ p, a }: { p: Project; a: Artifact }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const [compare, setCompare] = useState(false);
  const [exported, setExported] = useState(false);
  const pinned = p.pinned.some((x) => x.route === `p-${p.id}-artifacts-${a.id}`);
  const accepted = a.versions.find((v) => v.status === "accepted");
  const target = (id?: string) => (id ? p.artifacts.find((x) => x.id === id) : undefined);

  return (
    <div style={{ flex: 1, display: "flex", minWidth: 0, minHeight: 0 }}>
      <article className="scroll" style={{ flex: 1, minWidth: 0 }} aria-label={a.title}>
        <header style={{ padding: "18px 28px 16px", borderBottom: "1px solid var(--line)" }}>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="lb" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <CapMark capId={a.capId} size={7} />
                {a.type.replace(".", " ").replace("_", " ")} · version {a.version} of {a.versions.length}
              </div>
              <h1 className="se" style={{ margin: "6px 0 10px", fontSize: 24, lineHeight: "30px" }}>{a.title}</h1>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <span className="chip" style={{ color: statusTone(a.status) }}>
                  {a.status === "accepted" && <Icon name="check" size={11} />}
                  {a.status === "accepted" && accepted ? `Accepted, ${accepted.date}` : a.status}
                </span>
                <span className="chip" style={{ color: a.findingsOpen ? "var(--critical)" : undefined }}>{a.findingsOpen} open findings</span>
                {a.sources !== undefined && <span className="chip">{a.sources} sources</span>}
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="ibtn" aria-label={pinned ? "Unpin" : "Pin to the sidebar"} title={pinned ? "Unpin" : "Pin to the sidebar"} onClick={() => dispatch({ type: "pin", projectId: p.id, label: a.title, route: `p-${p.id}-artifacts-${a.id}` })} style={{ color: pinned ? "var(--signal-ink)" : undefined }}>
                <Icon name="pin" />
              </button>
              <button type="button" className="btn" disabled={a.versions.length < 2} onClick={() => setCompare(true)}>Compare versions</button>
              <Menu
                label="Export"
                align="right"
                width={200}
                trigger={(t) => (
                  <button type="button" className="btn" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">
                    Export
                  </button>
                )}
              >
                {(close) => (
                  <>
                    {["PDF", "Markdown", "Google Docs"].map((f) => (
                      <MenuItem key={f} icon="up" onSelect={() => (close(), setExported(true), dispatch({ type: "toast", toast: { text: `Export to ${f} prepared (simulated, nothing was written)`, tone: "info" } }))}>
                        {f}
                      </MenuItem>
                    ))}
                  </>
                )}
              </Menu>
            </div>
          </div>
        </header>
        <div style={{ padding: "20px 28px 40px" }}>
          <ArtifactBody a={a} />
          {exported && (
            <div style={{ marginTop: 16 }}>
              <SimNote>Exports are simulated in the prototype.</SimNote>
            </div>
          )}
        </div>
      </article>
      <aside className="scroll hide-md" aria-label="Versions and provenance" style={{ width: 300, flex: "none", borderLeft: "1px solid var(--line)", padding: "16px 18px", display: "flex", flexDirection: "column", gap: 20 }}>
        <section>
          <div className="lb" style={{ marginBottom: 8 }}>Versions</div>
          {a.versions.map((v) => (
            <div key={v.v} style={{ display: "flex", alignItems: "center", gap: 8, padding: "3px 0" }}>
              <span className="dot" style={{ background: v.v === a.version ? statusTone(v.status as Artifact["status"]) : "transparent", border: v.v === a.version ? undefined : "1.5px solid var(--text-3)" }} />
              <span style={{ flex: 1 }}>
                v{v.v} {v.status}
                {v.note && <span style={{ display: "block", fontSize: 11.5, color: "var(--text-3)" }}>{v.note}</span>}
              </span>
              <span className="mo" style={{ color: "var(--text-3)" }}>{v.date}</span>
            </div>
          ))}
        </section>
        <section>
          <div className="lb" style={{ marginBottom: 8 }}>Relations</div>
          {/* The objective link below covers "delivers"; a stored copy of it would show twice. */}
          {a.relations.filter((r) => !(a.objectiveId && r.kind === "delivers" && !r.targetId)).map((r, i) => {
            const t = target(r.targetId);
            return (
              <div key={i} style={{ display: "flex", gap: 10, padding: "3px 0" }}>
                <span className="mo" style={{ width: 70, color: "var(--text-3)", flex: "none" }}>{r.kind}</span>
                {t ? (
                  <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", textAlign: "left" }} onClick={() => go(R.p(p.id, "artifacts", t.id))}>
                    {r.label}
                  </button>
                ) : (
                  <span>{r.label}</span>
                )}
              </div>
            );
          })}
          {a.objectiveId && (
            <div style={{ display: "flex", gap: 10, padding: "3px 0" }}>
              <span className="mo" style={{ width: 70, color: "var(--text-3)" }}>delivers</span>
              <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => go(R.wb(p.id, a.objectiveId))}>
                Objective {p.objectives.find((o) => o.id === a.objectiveId)?.code}
              </button>
            </div>
          )}
        </section>
        <section>
          <div className="lb" style={{ marginBottom: 8 }}>Provenance</div>
          {a.provenance.map((x, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
              <Participant who={x.who} size={20} />
              <span style={{ flex: 1 }}>{x.text}</span>
              {x.run && <span className="mo" style={{ color: "var(--text-3)" }}>run {x.run}</span>}
            </div>
          ))}
        </section>
        <section className="pn" style={{ padding: 12 }}>
          <div className="lb" style={{ marginBottom: 6 }}>AI involvement</div>
          <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>{a.ai}</div>
          {a.provenance.some((x) => x.run) && (
            <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, marginTop: 8, cursor: "pointer", color: "var(--signal-ink)", fontSize: 12.5 }} onClick={() => go(R.p(p.id, "activity", a.provenance.find((x) => x.run)!.run))}>
              Open the run trace
            </button>
          )}
        </section>
        <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Owned by {capById(a.capId).name}. Updated {a.updated}. {state.agents.length ? "" : ""}</div>
      </aside>
      <Dialog open={compare} onClose={() => setCompare(false)} title={`Compare v${a.versions[1]?.v} and v${a.version}`} eyebrow={a.title} width={620}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {[a.versions[1], a.versions[0]].filter(Boolean).map((v) => (
            <div key={v.v} className="pn" style={{ padding: 12 }}>
              <div style={{ fontWeight: 600 }}>v{v.v}</div>
              <div style={{ fontSize: 12, color: statusTone(v.status as Artifact["status"]) }}>{v.status}</div>
              <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>
                {v.date} by {v.by.kind === "person" ? personById(v.by.id).name : agentName(state, v.by)}
              </div>
              {v.note && <div style={{ marginTop: 8 }}>{v.note}</div>}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 12, fontSize: 12.5, color: "var(--text-2)" }}>{a.body.kind === "frames" ? "Frames 3 and 9 changed: keyboard map added to the slot grid, icon and label added to the cancel confirmation." : a.body.kind === "diff" ? "Line-level diff is shown in the change itself." : "Section 2 rewritten after the evidence critic's findings; 4 citations replaced."}</div>
      </Dialog>
    </div>
  );
}

export function Artifacts({ project: p }: { project: Project }) {
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const a0 = route.name === "project" ? route.a : undefined;
  const tab: "artifacts" | "knowledge" | "decisions" = a0 === "knowledge" ? "knowledge" : a0 === "decisions" ? "decisions" : "artifacts";
  const [cap, setCap] = useState<string>("all");
  const [acceptedOnly, setAcceptedOnly] = useState(false);
  const list = p.artifacts.filter((a) => (cap === "all" || a.capId === cap) && (!acceptedOnly || a.status === "accepted"));
  const sel = p.artifacts.find((a) => a.id === a0) ?? (tab === "artifacts" ? list[0] : undefined);
  const caps = Array.from(new Set(p.artifacts.map((a) => a.capId)));
  const proposals = p.objectives.flatMap((o) => o.proposals.filter((x) => x.status === "proposed").map((x) => ({ o, x })));

  return (
    <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
      <section aria-label="Library" style={{ width: 300, flex: "none", borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ padding: "12px 16px 0" }}>
          <Tabs
            label="Library"
            value={tab}
            onChange={(t) => go(R.p(p.id, "artifacts", t === "artifacts" ? undefined : t))}
            tabs={[
              { id: "artifacts", label: "Artifacts" },
              { id: "knowledge", label: "Knowledge", count: p.knowledge.length },
              { id: "decisions", label: "Decisions", count: p.decisions.length },
            ]}
          />
        </div>
        {tab === "artifacts" && (
          <>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", padding: "12px 16px 8px" }}>
              <button type="button" className="chip" aria-pressed={cap === "all"} onClick={() => setCap("all")}>All {p.artifacts.length}</button>
              {caps.map((c) => (
                <button key={c} type="button" className="chip" aria-pressed={cap === c} onClick={() => setCap(c)}>
                  <CapMark capId={c} size={7} />
                  {capById(c).short}
                </button>
              ))}
              <button type="button" className="chip" aria-pressed={acceptedOnly} onClick={() => setAcceptedOnly(!acceptedOnly)}>Accepted</button>
            </div>
            <div className="scroll" style={{ flex: 1, padding: "0 8px 8px" }} role="listbox" aria-label="Artifacts">
              {list.map((a) => (
                <button key={a.id} type="button" role="option" aria-selected={sel?.id === a.id} onClick={() => go(R.p(p.id, "artifacts", a.id))} className="ni" style={{ alignItems: "flex-start", padding: "8px 10px", minHeight: 0, background: sel?.id === a.id ? "var(--surface-3)" : undefined }}>
                  <Icon name={a.body.kind === "diff" ? "branch" : "art"} size={15} style={{ color: markerVar(capById(a.capId).marker), marginTop: 2 }} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", color: "var(--text)" }}>{a.title}</span>
                    <span style={{ display: "block", fontSize: 11.5, color: "var(--text-3)" }}>
                      {a.type} · v{a.version} {a.status}
                    </span>
                  </span>
                </button>
              ))}
              {list.length === 0 && <Empty icon="art" title="No artifacts match" />}
            </div>
            {proposals.length > 0 && (
              <div style={{ margin: 12, padding: 12, borderRadius: 8, border: "1px dashed var(--line-strong)" }}>
                <div style={{ display: "flex", alignItems: "center" }}>
                  <span className="lb" style={{ flex: 1 }}>Memory proposals</span>
                  <span className="chip" style={{ color: "var(--waiting)" }}>{proposals.length} to review</span>
                </div>
                <div style={{ marginTop: 8, fontSize: 12.5 }}>“{proposals[0].x.text}”</div>
                <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, marginTop: 6, cursor: "pointer", fontSize: 12.5 }} onClick={() => go(R.wb(p.id, proposals[0].o.id, "learn"))}>
                  Review in Learn
                </button>
              </div>
            )}
          </>
        )}
        {tab !== "artifacts" && <div style={{ padding: 16, fontSize: 12.5, color: "var(--text-3)" }}>{tab === "knowledge" ? "What agents may rely on in this project. Every entry has a source and the person who accepted it." : "Decisions are recorded when someone answers a question, accepts a risk or accepts a proposal."}</div>}
      </section>

      {tab === "artifacts" && (sel ? <Viewer key={sel.id} p={p} a={sel} /> : <Empty icon="art" title="No artifacts yet">Runs produce artifacts: reports, briefs, prototypes, changes.</Empty>)}
      {tab === "knowledge" && (
        <div className="scroll" style={{ flex: 1, padding: "20px 28px" }}>
          <h1 style={{ margin: "0 0 14px", fontSize: 20, fontWeight: 600 }}>Project knowledge</h1>
          {p.knowledge.length === 0 && <Empty icon="spark" title="No knowledge yet">Accepted proposals from Learn appear here.</Empty>}
          {p.knowledge.map((k) => (
            <div key={k.id} className="pn" style={{ padding: 14, marginBottom: 10 }}>
              <div>{k.text}</div>
              <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>
                {k.source} · accepted by {k.acceptedBy}
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === "decisions" && (
        <div className="scroll" style={{ flex: 1, padding: "20px 28px" }}>
          <h1 style={{ margin: "0 0 14px", fontSize: 20, fontWeight: 600 }}>Decision log</h1>
          {p.decisions.map((d) => (
            <div key={d.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
              <div className="se" style={{ fontSize: 16 }}>
                <span className="mo" style={{ color: "var(--text-3)", fontSize: 12 }}>{d.id} </span>
                {d.text}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>
                {d.by} · {d.note} · {d.date}
              </div>
            </div>
          ))}
          {state.persona && (
            <button type="button" className="btn btn-quiet" style={{ marginTop: 12 }} onClick={() => dispatch({ type: "toast", toast: { text: "Decisions are recorded from the Workbench and My Attention, so each has a source.", tone: "info" } })}>
              Why can&apos;t I add one here?
            </button>
          )}
        </div>
      )}
    </div>
  );
}
