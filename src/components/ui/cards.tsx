"use client";
/*
 * Decision cards. One approval card is used everywhere (Phase 3 Section 8.2): action, target,
 * consequence, reversibility, cost, policy, rationale and evidence, with four options.
 * Finding cards carry Fix, Accept risk, Rebut, Dismiss and Escalate (Section 8.5).
 */
import { useEffect, useState } from "react";
import { capById } from "@/data/capabilities";
import { PEOPLE, personById } from "@/data/people";
import type { AttentionItem, Finding, Proposal } from "@/data/types";
import { cx } from "@/lib/format";
import { markerVar } from "@/lib/nav";
import { R, useRouter } from "@/lib/router";
import { agentName, canDelegateToAgent, useStore } from "@/state/store";
import { Icon } from "./Icon";
import { Menu, MenuItem, MenuLabel } from "./overlay";
import { KV, Participant, Severity, SimNote } from "./primitives";

const reversibleText = (r: AttentionItem["reversible"]) => (r === "yes" ? "Yes" : r === "no" ? "No" : "With effort");

export function ApprovalCard({ item, compact, onDone }: { item: AttentionItem; compact?: boolean; onDone?: () => void }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const [chosen, setChosen] = useState(item.card?.editable?.chosen ?? 0);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [armed, setArmed] = useState(false);
  const guarded = item.reversible === "no" || item.external;
  const p = state.projects.find((x) => x.id === item.projectId);
  const o = p?.objectives.find((x) => x.id === item.objectiveId);
  const step = o?.steps.find((x) => x.id === item.stepId);

  useEffect(() => {
    setArmed(!guarded);
    setChosen(item.card?.editable?.chosen ?? 0);
    setRejecting(false);
    setReason("");
    if (!guarded) return;
    const t = window.setTimeout(() => setArmed(true), 2000);
    return () => window.clearTimeout(t);
  }, [item.id, guarded, item.card?.editable?.chosen]);

  // keyboard: A, E, R, D (only when this card is the focused attention item)
  useEffect(() => {
    if (compact) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || e.metaKey || e.ctrlKey || document.querySelector("[aria-modal=true]")) return;
      if (item.status !== "open") return;
      if (e.key === "a" && armed) approve(item.card?.editable ? "edits" : "approve");
      if (e.key === "e" && item.card?.editable) setChosen((c) => (c + 1) % item.card!.editable!.options.length);
      if (e.key === "r") {
        e.preventDefault();
        setRejecting(true);
      }
      if (e.key === "s") dispatch({ type: "approval", id: item.id, decision: "snooze" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const approve = (decision: "approve" | "edits") => {
    dispatch({ type: "approval", id: item.id, decision, option: chosen });
    onDone?.();
  };

  if (!item.card) return null;
  const c = item.card;
  const ed = c.editable;
  const done = item.status !== "open";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="pn" style={{ padding: compact ? 14 : "16px 18px" }}>
        <KV
          rows={[
            ["Action", c.action],
            ["Target", c.target],
            ...(ed
              ? ([
                  [
                    ed.label,
                    <span key="ed" role="radiogroup" aria-label={ed.label} style={{ display: "inline-flex", gap: 4, flexWrap: "wrap" }}>
                      {ed.options.map((op, i) => (
                        <button
                          key={op}
                          type="button"
                          role="radio"
                          aria-checked={chosen === i}
                          disabled={done}
                          className="chip"
                          onClick={() => setChosen(i)}
                          style={{ background: chosen === i ? "var(--text)" : undefined, color: chosen === i ? "var(--ground)" : undefined, textDecoration: i === ed.requested && chosen !== i ? "line-through" : undefined }}
                        >
                          {op}
                          {i === ed.requested ? ", requested" : ""}
                        </button>
                      ))}
                    </span>,
                  ],
                ] as [React.ReactNode, React.ReactNode][])
              : []),
            ["Consequence", c.consequence],
            [
              "Reversible",
              <span key="rv" style={{ color: item.reversible === "no" ? "var(--critical)" : item.reversible === "with effort" ? "var(--waiting)" : "var(--passed)", fontWeight: item.reversible === "no" ? 600 : 400 }}>
                {reversibleText(item.reversible)}
                {c.undo && item.reversible !== "no" ? `: ${c.undo.replace(/^Undoable with effort: /, "")}` : item.external ? ", external message" : ""}
              </span>,
            ],
            ["Cost", <span key="c" className="mo">{c.cost}</span>],
            ["Policy", c.policy],
            ["Rationale", c.rationale],
          ]}
        />
      </div>
      {!compact && (
        <div>
          <div className="lb" style={{ marginBottom: 8 }}>Evidence</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {c.evidence.map((e) => (
              <div key={e.label} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 6, background: "var(--surface-1)", border: "1px solid var(--line)" }}>
                <Icon name={e.ok ? "check" : "tri"} size={14} style={{ color: e.ok ? "var(--passed)" : "var(--waiting)" }} />
                <span style={{ flex: 1 }}>{e.label}</span>
                {e.type && <span className="chip mo" style={{ fontSize: 10.5 }}>{e.type}</span>}
                {e.by && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{e.by}</span>}
              </div>
            ))}
          </div>
        </div>
      )}
      {done ? (
        <div style={{ padding: "10px 12px", borderRadius: 6, background: "var(--surface-2)", display: "flex", gap: 8, alignItems: "center" }} role="status">
          <Icon name="check" size={14} style={{ color: "var(--passed)" }} />
          {item.outcome ?? item.status}. Recorded in audit.
        </div>
      ) : rejecting ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reason.trim()) return;
            dispatch({ type: "approval", id: item.id, decision: "reject", reason: reason.trim() });
            onDone?.();
          }}
          style={{ display: "flex", flexDirection: "column", gap: 8 }}
        >
          <label className="lb" htmlFor={`rj-${item.id}`}>Reason (required, the requester sees it)</label>
          <textarea id={`rj-${item.id}`} className="ip" autoFocus rows={2} style={{ height: "auto", padding: 8 }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: wait for the clinic's legal review first" />
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="btn btn-danger" disabled={!reason.trim()}>Reject with reason</button>
            <button type="button" className="btn btn-quiet" onClick={() => setRejecting(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {ed ? (
            <>
              <button type="button" className="btn btn-primary" disabled={!armed} onClick={() => approve(chosen === ed.requested ? "approve" : "edits")}>
                {chosen === ed.requested ? "Approve as requested" : `Approve with edits: ${ed.options[chosen]}`}
              </button>
              {chosen !== ed.requested && (
                <button type="button" className="btn" disabled={!armed} onClick={() => (setChosen(ed.requested), dispatch({ type: "approval", id: item.id, decision: "approve", option: ed.requested }), onDone?.())}>
                  Approve as requested
                </button>
              )}
            </>
          ) : (
            <button type="button" className="btn btn-primary" disabled={!armed} onClick={() => approve("approve")} title={!armed ? "Read the card first: Approve unlocks after two seconds for actions that cannot be undone" : undefined}>
              {armed ? "Approve" : "Read first…"}
            </button>
          )}
          <button type="button" className="btn" onClick={() => setRejecting(true)}>Reject with reason</button>
          <Menu
            label="Delegate to"
            width={240}
            trigger={(t) => (
              <button type="button" className="btn btn-quiet" data-delegate onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">
                Delegate
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuLabel>People with the needed role</MenuLabel>
                {PEOPLE.filter((x) => x.id !== state.persona).map((x) => (
                  <MenuItem key={x.id} icon="user" onSelect={() => (close(), dispatch({ type: "approval", id: item.id, decision: "delegate", to: x.id }), onDone?.())}>
                    {x.name}
                  </MenuItem>
                ))}
                {canDelegateToAgent(item) ? (
                  <>
                    <MenuLabel>Agents, under P-05</MenuLabel>
                    {state.agents
                      .filter((x) => x.status === "active" && x.kind !== "team" && state.projects.find((pp) => pp.id === item.projectId)?.agentIds.includes(x.id) && !(item.requestedBy.kind === "agent" && item.requestedBy.id === x.id))
                      .slice(0, 4)
                      .map((x) => (
                        <MenuItem key={x.id} icon="spark" onSelect={() => (close(), dispatch({ type: "approval", id: item.id, decision: "delegate", toAgent: x.id }), onDone?.())}>
                          {x.name}
                        </MenuItem>
                      ))}
                  </>
                ) : (
                  <div style={{ padding: "6px 8px", fontSize: 11.5, color: "var(--text-3)" }}>External or irreversible approvals stay with people (UQ-05).</div>
                )}
              </>
            )}
          </Menu>
          {!compact && step && p && (
            <button type="button" className="btn btn-quiet" onClick={() => go(R.wb(p.id, o!.id, "run"))}>
              Open in Workbench
            </button>
          )}
        </div>
      )}
      {!done && <div style={{ fontSize: 12, color: "var(--text-3)" }}>This approval covers exactly this action, target{ed ? ` and ${ed.label.toLowerCase()}` : ""}. Any changed parameter needs a new approval. It {c.expires.replace(/^expires/, "expires")}.</div>}
      {!compact && <SimNote>Simulated: approving resumes the scripted agent; nothing is deployed or sent.</SimNote>}
    </div>
  );
}

const FINDING_STATUS: Record<Finding["status"], string> = {
  open: "Open",
  fixing: "Fix in progress",
  rechecking: "Re-checking",
  resolved: "Resolved",
  "accepted-risk": "Risk accepted",
  dismissed: "Dismissed",
  escalated: "Escalated",
  rebutted: "Rebutted, with the accountable person",
};

export function FindingCard({ f, projectId, objectiveId, compact }: { f: Finding; projectId: string; objectiveId: string; compact?: boolean }) {
  const { state, dispatch } = useStore();
  const [mode, setMode] = useState<null | "accepted-risk" | "rebutted" | "dismissed" | "escalated">(null);
  const [reason, setReason] = useState("");
  const art = state.projects.find((p) => p.id === projectId)?.artifacts.find((a) => a.id === f.artifactId);
  const active = f.status === "open" || f.status === "rebutted";
  const tone = f.status === "resolved" ? "var(--passed)" : f.status === "fixing" || f.status === "rechecking" ? "var(--running)" : active ? (f.severity === "high" || f.severity === "critical" ? "var(--critical)" : "var(--waiting)") : "var(--text-3)";
  return (
    <article className="pn fade-in" style={{ padding: compact ? 12 : 14, borderLeft: `3px solid ${tone}`, display: "flex", flexDirection: "column", gap: 8 }} aria-label={`Finding ${f.id}`}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span className="mo" style={{ color: "var(--text-3)" }}>{f.id}</span>
        <Severity s={f.severity} />
        {f.blocking && active && <span className="chip" style={{ color: "var(--critical)" }}>Blocks delivery</span>}
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: tone, display: "inline-flex", alignItems: "center", gap: 5 }}>
          {(f.status === "fixing" || f.status === "rechecking") && <span className="dot ring-running" style={{ background: "var(--running)" }} />}
          {FINDING_STATUS[f.status]}
        </span>
      </div>
      <div style={{ fontWeight: 600 }}>{f.title}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "var(--text-2)" }}>
        <Participant who={f.evaluator} size={18} />
        <span>
          {f.evaluator.kind === "agent" ? agentName(state, f.evaluator) : personById(f.evaluator.id).name} · {f.independence}
        </span>
      </div>
      {!compact && (
        <KV
          rows={[
            ["Where", <span key="w">{art ? `${art.title} v${art.version}, ` : ""}{f.where}</span>],
            ["Evidence", f.evidence],
            ["Suggested fix", f.remediation],
            ...(f.note ? ([["Note", f.note]] as [string, string][]) : []),
          ]}
        />
      )}
      {active && !mode && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => dispatch({ type: "finding", projectId, objectiveId, findingId: f.id, op: "fix" })}>Fix</button>
          <button type="button" className="btn btn-sm" onClick={() => setMode("accepted-risk")}>Accept risk</button>
          <button type="button" className="btn btn-sm" onClick={() => setMode("rebutted")} disabled={f.status === "rebutted"}>Rebut</button>
          <button type="button" className="btn btn-sm btn-quiet" onClick={() => setMode("dismissed")}>Dismiss</button>
          <button type="button" className="btn btn-sm btn-quiet" onClick={() => setMode("escalated")}>Escalate</button>
        </div>
      )}
      {mode && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reason.trim()) return;
            dispatch({ type: "finding", projectId, objectiveId, findingId: f.id, op: mode, reason: reason.trim() });
            setMode(null);
            setReason("");
          }}
          style={{ display: "flex", flexDirection: "column", gap: 6 }}
        >
          <label className="lb" htmlFor={`fr-${f.id}`}>
            {mode === "accepted-risk" ? "Why accept the risk (recorded as a decision)" : mode === "rebutted" ? "Your argument (the critic answers it)" : mode === "dismissed" ? "Why dismiss (labels calibrate the critic)" : "Escalate to whom, and why"}
          </label>
          <input id={`fr-${f.id}`} className="ip" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
          <div style={{ display: "flex", gap: 6 }}>
            <button type="submit" className={cx("btn btn-sm", mode === "dismissed" ? "btn-danger" : "btn-primary")} disabled={!reason.trim()}>
              {mode === "accepted-risk" ? "Accept risk" : mode === "rebutted" ? "Send rebuttal" : mode === "dismissed" ? "Dismiss" : "Escalate"}
            </button>
            <button type="button" className="btn btn-sm btn-quiet" onClick={() => setMode(null)}>Cancel</button>
          </div>
        </form>
      )}
    </article>
  );
}

export function ProposalCard({ pr, projectId, objectiveId }: { pr: Proposal; projectId: string; objectiveId: string }) {
  const { dispatch } = useStore();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(pr.text);
  const done = pr.status !== "proposed";
  return (
    <div className={cx("pn", !done && "proposed")} style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8, opacity: pr.status === "dismissed" ? 0.55 : 1 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span className="chip">{pr.kind === "knowledge" ? "Knowledge" : "Decision log"}</span>
        <span style={{ fontSize: 12, color: "var(--text-3)", flex: 1 }}>{pr.source}</span>
        {done && <span style={{ fontSize: 12, color: pr.status === "accepted" ? "var(--passed)" : "var(--text-3)" }}>{pr.status === "accepted" ? "Accepted" : "Dismissed"}</span>}
      </div>
      {editing ? (
        <textarea className="ip" rows={2} style={{ height: "auto", padding: 8 }} value={text} onChange={(e) => setText(e.target.value)} aria-label="Edit before accepting" />
      ) : (
        <div style={{ textDecoration: pr.status === "dismissed" ? "line-through" : undefined }}>{pr.text}</div>
      )}
      {!done && (
        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => dispatch({ type: "proposal", projectId, objectiveId, proposalId: pr.id, accept: true, text: editing ? text : undefined })}>
            {editing ? "Save and accept" : "Accept"}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setEditing(!editing)}>{editing ? "Cancel edit" : "Edit"}</button>
          <button type="button" className="btn btn-sm btn-quiet" onClick={() => dispatch({ type: "proposal", projectId, objectiveId, proposalId: pr.id, accept: false })}>Dismiss</button>
        </div>
      )}
    </div>
  );
}

export function CapBadge({ capId }: { capId: string }) {
  const cap = capById(capId);
  return (
    <span className="chip">
      <span style={{ width: 7, height: 7, borderRadius: 2, background: markerVar(cap.marker), display: cap.marker === "core" ? "none" : "inline-block" }} />
      {cap.name}
    </span>
  );
}
