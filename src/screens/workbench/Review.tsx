"use client";
/* Review, Deliver and Learn: findings against the deliverable, acceptance, and memory proposals (Sections 8.5, 8.9). */
import { useState } from "react";
import { ArtifactBody } from "@/components/ArtifactBody";
import { FindingCard, ProposalCard } from "@/components/ui/cards";
import { Icon } from "@/components/ui/Icon";
import { Dialog } from "@/components/ui/overlay";
import { CapMark, Dot, Empty } from "@/components/ui/primitives";
import type { Objective, Project, Severity } from "@/data/types";
import { R, useRouter } from "@/lib/router";
import { useStore } from "@/state/store";

const isOpen = (s: string) => ["open", "fixing", "rechecking", "rebutted"].includes(s);

function DeliverBlock({ p, o, big }: { p: Project; o: Objective; big?: boolean }) {
  const { dispatch } = useStore();
  const { go } = useRouter();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const blocking = o.findings.filter((f) => f.blocking && isOpen(f.status));
  const runLeft = o.steps.some((s) => ["running", "waiting", "approved", "paused"].includes(s.status));
  const main = p.artifacts.find((a) => a.id === o.deliverableIds[0]);
  const met = o.criteria.filter((c) => c.state === "met").length;
  const crit = o.criteria.filter((c) => c.state !== "removed");
  return (
    <section aria-labelledby="deliver-h">
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}>
        <h2 id="deliver-h" style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Deliver</h2>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>
          {met} of {crit.length} criteria met
        </span>
      </div>
      <div className="pn" style={{ padding: "6px 0" }}>
        {crit.map((c) => (
          <div key={c.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 14px" }}>
            {c.state === "met" ? <Icon name="check" size={14} style={{ color: "var(--passed)" }} /> : <Dot hollow />}
            <span className="se" style={{ flex: 1, fontSize: 15 }}>{c.text}</span>
            <span className="mo" style={{ color: "var(--text-3)", fontSize: 11 }}>{c.state === "met" ? c.measure ?? "met" : c.kind === "qualitative" ? c.judge ?? "a person judges" : "after release"}</span>
          </div>
        ))}
      </div>
      {big && o.deliverableIds.length > 0 && (
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="lb">Deliverables</div>
          {o.deliverableIds.map((id) => {
            const a = p.artifacts.find((x) => x.id === id);
            if (!a) return null;
            return (
              <button key={id} type="button" className="pn card-row" onClick={() => go(R.p(p.id, "artifacts", id))} style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 14px", textAlign: "left", cursor: "pointer" }}>
                <CapMark capId={a.capId} />
                <span style={{ flex: 1 }}>{a.title}</span>
                <span className="chip mo" style={{ fontSize: 10.5 }}>{a.type}</span>
                <span className="mo" style={{ color: a.status === "accepted" ? "var(--passed)" : "var(--text-3)" }}>v{a.version} · {a.status}</span>
              </button>
            );
          })}
        </div>
      )}
      {o.accepted ? (
        <div role="status" style={{ marginTop: 12, color: "var(--passed)", display: "flex", gap: 8, alignItems: "center" }}>
          <Icon name="check" size={14} />
          Accepted. {o.completed ? "The objective is complete." : "Knowledge proposals wait in Learn."}
          {!o.completed && (
            <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => go(R.wb(p.id, o.id, "learn"))}>
              Open Learn
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 12, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={blocking.length > 0 || runLeft}
            onClick={() => {
              dispatch({ type: "deliver", projectId: p.id, objectiveId: o.id, accept: true });
              go(R.wb(p.id, o.id, "learn"));
            }}
          >
            Accept {main ? `${main.title.toLowerCase().startsWith("booking flow prototype") ? "prototype" : main.title} v${main.version}` : "the deliverables"}
          </button>
          <button type="button" className="btn" onClick={() => setRejecting(true)}>Reject and replan</button>
          {(blocking.length > 0 || runLeft) && <span style={{ fontSize: 12, color: "var(--text-3)", maxWidth: 260 }}>{runLeft ? "Accepting waits for the run to finish." : `Accepting waits for the gate: ${blocking.map((f) => f.id).join(", ")} must be resolved or its risk accepted.`}</span>}
        </div>
      )}
      <Dialog
        open={rejecting}
        onClose={() => setRejecting(false)}
        title="Reject and replan"
        eyebrow={o.code}
        footer={
          <>
            <button type="button" className="btn btn-quiet" onClick={() => setRejecting(false)}>Cancel</button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={!reason.trim()}
              onClick={() => {
                dispatch({ type: "deliver", projectId: p.id, objectiveId: o.id, accept: false, reason: reason.trim() });
                setRejecting(false);
                go(R.wb(p.id, o.id, "plan"));
              }}
            >
              Reject and replan
            </button>
          </>
        }
      >
        <label className="lb" htmlFor="dl-reason" style={{ display: "block", marginBottom: 6 }}>What is wrong with it</label>
        <textarea id="dl-reason" className="ip" rows={3} style={{ height: "auto", padding: 8 }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: the reschedule link must be in the confirmation email" />
        <p style={{ fontSize: 12.5, color: "var(--text-3)" }}>Finished steps are kept. The planner proposes a revision step for your reason, which you approve like any other.</p>
      </Dialog>
    </section>
  );
}

export function Review({ p, o }: { p: Project; o: Objective }) {
  const { dispatch } = useStore();
  const { go } = useRouter();
  const main = p.artifacts.find((a) => a.id === o.deliverableIds[0]);
  const [v, setV] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [sev, setSev] = useState<Severity>("medium");
  const blocking = o.findings.filter((f) => f.blocking && isOpen(f.status));
  const sorted = [...o.findings].sort((a, b) => Number(isOpen(b.status)) - Number(isOpen(a.status)));

  return (
    <div style={{ padding: "18px 28px 32px", display: "flex", flexDirection: "column", gap: 24 }}>
      <div className="split-2" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.1fr)", gap: 18, alignItems: "start" }}>
        {main ? (
          <section className="pn" style={{ padding: 16 }} aria-label="Deliverable">
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
              <CapMark capId={main.capId} />
              <span style={{ fontWeight: 600, flex: 1 }}>{main.title}</span>
              <span className="chip mo" style={{ fontSize: 10.5 }}>{main.type}</span>
              {main.versions.slice(0, 3).reverse().map((ver) => (
                <button key={ver.v} type="button" className="chip" aria-pressed={(v ?? main.version) === ver.v} onClick={() => setV(ver.v)}>
                  v{ver.v}
                </button>
              ))}
            </div>
            <ArtifactBody a={{ ...main, version: v ?? main.version, body: main.body.kind === "frames" ? { ...main.body, highlighted: o.findings.some((f) => f.id === "F-31" && isOpen(f.status)) ? 3 : undefined } : main.body }} />
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
              {main.relations.map((r) => (
                r.targetId ? (
                  <button key={r.label} type="button" className="chip" onClick={() => go(R.p(p.id, "artifacts", r.targetId!))}>
                    {r.kind} {r.label}
                  </button>
                ) : (
                  <span key={r.label} className="chip">
                    {r.kind} {r.label}
                  </span>
                )
              ))}
              <span className="chip">{main.ai}</span>
            </div>
          </section>
        ) : (
          <Empty icon="art" title="No deliverable yet">The run produces it.</Empty>
        )}
        <section aria-label="Findings" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="pn" style={{ padding: "12px 14px", display: "flex", gap: 10, alignItems: "flex-start", borderColor: blocking.length ? "var(--critical)" : "var(--passed)" }}>
            <Icon name="shield" size={16} style={{ color: blocking.length ? "var(--critical)" : "var(--passed)", marginTop: 1 }} />
            <span style={{ fontWeight: 600, width: 120 }}>{blocking.length ? "Quality gate blocked" : "Quality gate passed"}</span>
            <span style={{ fontSize: 12.5, color: "var(--text-2)", flex: 1 }}>
              {blocking.length ? `${blocking.length} blocking finding${blocking.length === 1 ? "" : "s"} until ${blocking.some((f) => f.status === "rechecking" || f.status === "fixing") ? "the re-check passes" : "it is fixed or its risk accepted"}` : "No high findings are open."}
            </span>
          </div>
          {sorted.map((f) => (
            <FindingCard key={f.id} f={f} projectId={p.id} objectiveId={o.id} />
          ))}
          {o.findings.length === 0 && <div style={{ color: "var(--text-3)" }}>No findings. The critics passed every step.</div>}
          {adding ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!text.trim()) return;
                dispatch({ type: "finding-add", projectId: p.id, objectiveId: o.id, text: text.trim(), severity: sev });
                setText("");
                setAdding(false);
              }}
              className="pn"
              style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}
            >
              <label className="lb" htmlFor="nf">Your finding</label>
              <input id="nf" className="ip" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="What is wrong, and where" />
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <select className="ip" style={{ width: 140 }} value={sev} onChange={(e) => setSev(e.target.value as Severity)} aria-label="Severity">
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setAdding(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={!text.trim()}>Add finding</button>
              </div>
            </form>
          ) : (
            <button type="button" className="btn btn-quiet" style={{ alignSelf: "flex-start" }} onClick={() => setAdding(true)}>
              <Icon name="plus" />
              Add a finding as a reviewer
            </button>
          )}
        </section>
      </div>
      <div className="split-2" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.1fr)", gap: 18, alignItems: "start" }}>
        <DeliverBlock p={p} o={o} />
        <section aria-labelledby="learn-h">
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}>
            <h2 id="learn-h" style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Learn</h2>
            <span style={{ fontSize: 12, color: "var(--text-3)" }}>proposed after acceptance, nothing saved yet</span>
          </div>
          {(o.pendingProposals ?? []).length ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {(o.pendingProposals ?? []).map((pr) => (
                <div key={pr.id} className="pn proposed" style={{ padding: 12, opacity: 0.85 }}>
                  <div className="lb" style={{ marginBottom: 6 }}>{pr.kind === "knowledge" ? "Project knowledge" : "Decision log"}</div>
                  <div>{pr.text}</div>
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>{pr.source} · you can accept it after the deliverable</div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ color: "var(--text-3)" }}>The knowledge updater proposes what to keep once you accept.</div>
          )}
        </section>
      </div>
    </div>
  );
}

export function Deliver({ p, o }: { p: Project; o: Objective }) {
  return (
    <div style={{ padding: "18px 28px 32px", maxWidth: 820 }}>
      <DeliverBlock p={p} o={o} big />
    </div>
  );
}

export function Learn({ p, o }: { p: Project; o: Objective }) {
  const { go } = useRouter();
  const pending = o.proposals.filter((x) => x.status === "proposed").length;
  return (
    <div style={{ padding: "18px 28px 32px", maxWidth: 820, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>What to keep</h2>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>{pending ? `${pending} proposals. Nothing is saved until you accept.` : "Nothing left to decide."}</span>
      </div>
      {o.proposals.map((pr) => (
        <ProposalCard key={pr.id} pr={pr} projectId={p.id} objectiveId={o.id} />
      ))}
      {o.proposals.length === 0 && <Empty icon="spark" title="No proposals">Accept the deliverables to get knowledge and decision proposals.</Empty>}
      {o.completed && (
        <div className="pn" style={{ padding: 16, display: "flex", gap: 12, alignItems: "center", borderColor: "var(--passed)" }} role="status">
          <Icon name="check" size={16} style={{ color: "var(--passed)" }} />
          <span style={{ flex: 1 }}>
            {o.code} is complete. Accepted knowledge now reaches agents&apos; context with its provenance.
          </span>
          <button type="button" className="btn" onClick={() => go(R.p(p.id, "artifacts", "knowledge"))}>Open knowledge</button>
        </div>
      )}
    </div>
  );
}
