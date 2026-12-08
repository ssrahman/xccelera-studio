"use client";
/*
 * Plan: phases and steps with owner, evaluators, location, approvals and cost. Partial approval,
 * edit by conversation or per step, reject with a reason, version history (Phase 3 Section 8.3).
 */
import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Dialog, Menu, MenuItem, MenuSep } from "@/components/ui/overlay";
import { AgentShape, CapMark, LocationTag, Participant } from "@/components/ui/primitives";
import { personById } from "@/data/people";
import type { Objective, PlanStep, Project } from "@/data/types";
import { plural, range } from "@/lib/format";
import { R, useRouter } from "@/lib/router";
import { agentName, useStore } from "@/state/store";

export function StepStatusIcon({ s }: { s: PlanStep }) {
  if (s.status === "done") return <Icon name="check" size={14} style={{ color: "var(--passed)" }} />;
  if (s.status === "running") return <span className="dot ring-running" style={{ background: "var(--running)" }} title="Running" />;
  if (s.status === "waiting") return <Icon name="lock" size={14} style={{ color: "var(--waiting)" }} />;
  if (s.status === "paused") return <Icon name="pause" size={14} style={{ color: "var(--waiting)" }} />;
  if (s.status === "approved") return <Icon name="check" size={14} style={{ color: "var(--text-3)" }} />;
  if (s.status === "skipped" || s.status === "failed") return <Icon name="x" size={14} style={{ color: "var(--text-3)" }} />;
  return <span className="dot" style={{ border: "1.5px dashed var(--text-3)", width: 9, height: 9 }} />;
}

const STATUS_WORD: Record<PlanStep["status"], string> = {
  proposed: "proposed",
  approved: "approved, waits for its inputs",
  running: "running",
  waiting: "waiting for approval",
  done: "done",
  failed: "failed",
  paused: "paused",
  skipped: "cancelled",
};

function depsClosure(o: Objective, ids: Set<string>) {
  const out = new Set(ids);
  const added: string[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of Array.from(out)) {
      const st = o.steps.find((x) => x.id === id);
      for (const d of st?.dependsOn ?? []) {
        const dep = o.steps.find((x) => x.id === d);
        if (dep && dep.status === "proposed" && !out.has(d)) {
          out.add(d);
          added.push(d);
          changed = true;
        }
      }
    }
  }
  return { all: out, added };
}

export function Plan({ p, o, onEdit }: { p: Project; o: Objective; onEdit: (prefill?: string) => void }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const proposed = o.steps.filter((s) => s.status === "proposed");
  const anyApproved = o.steps.some((s) => s.status !== "proposed");
  const lastPhase = Math.max(0, ...o.steps.map((s) => s.phase));
  const [sel, setSel] = useState<Set<string>>(() => new Set(anyApproved ? [] : proposed.filter((s) => o.phases.length < 3 || s.phase < lastPhase).map((s) => s.id)));
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [diffV, setDiffV] = useState<number | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const version = o.planVersions.at(-1);

  const { all, added } = useMemo(() => depsClosure(o, sel), [o, sel]);
  const chosen = o.steps.filter((s) => all.has(s.id) && s.status === "proposed");
  const lo = o.steps.reduce((n, s) => n + s.estimate[0], 0);
  const hi = o.steps.reduce((n, s) => n + s.estimate[1], 0);
  const clo = chosen.reduce((n, s) => n + s.estimate[0], 0);
  const chi = chosen.reduce((n, s) => n + s.estimate[1], 0);
  const approvals = chosen.filter((s) => s.approval).length;

  if (!o.steps.length)
    return (
      <div style={{ padding: 28 }}>
        <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "plan-generate", projectId: p.id, objectiveId: o.id })}>
          <Icon name="spark" />
          Draft the plan
        </button>
      </div>
    );

  const toggle = (id: string) => {
    const n = new Set(sel);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setSel(n);
  };
  const togglePhase = (ph: number) => {
    const ids = proposed.filter((s) => s.phase === ph).map((s) => s.id);
    const allIn = ids.every((id) => all.has(id));
    const n = new Set(sel);
    ids.forEach((id) => (allIn ? n.delete(id) : n.add(id)));
    setSel(n);
  };

  const myDevice = state.companions.find((c) => c.owner === state.persona);

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ padding: "16px 28px 8px", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <Menu
          label="Plan versions"
          width={340}
          trigger={(t) => (
            <button type="button" className="btn btn-quiet btn-sm" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" style={{ fontWeight: 600 }}>
              Plan v{version?.version}
              <Icon name="chev" size={12} />
            </button>
          )}
        >
          {(close) => (
            <>
              {[...o.planVersions].reverse().map((v) => (
                <MenuItem key={v.version} icon="branch" hint={v.version === version?.version ? "current" : undefined} onSelect={() => (close(), setDiffV(v.version))}>
                  v{v.version}: {v.diffNote ?? v.summary}
                </MenuItem>
              ))}
            </>
          )}
        </Menu>
        <span style={{ color: "var(--text-2)" }}>
          {plural(o.steps.length, "step")} · {plural(o.phases.length, "phase")}
        </span>
        <span className="mo" style={{ color: "var(--text-2)" }}>est. {range(lo, hi)}</span>
        <span style={{ color: "var(--text-3)" }}>about {Math.max(1, Math.round(o.steps.length * 1.1))} working days</span>
        <span style={{ flex: 1 }} />
        {version?.diffNote && (
          <button type="button" className="chip" onClick={() => setDiffV(version.version)}>
            <Icon name="branch" size={12} />
            {version.diffNote}
          </button>
        )}
        {version?.criticNote && (
          <span className="chip" style={{ color: "var(--passed)" }}>
            <Icon name="check" size={12} />
            {version.criticNote}
          </span>
        )}
      </div>

      <div style={{ padding: "0 28px 20px", display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
        {o.phases.map((ph, i) => {
          const steps = o.steps.filter((s) => s.phase === i);
          if (!steps.length) return null;
          const phaseProposed = steps.filter((s) => s.status === "proposed");
          const left = phaseProposed.length > 0 && phaseProposed.every((s) => !all.has(s.id));
          const cap = steps.find((s) => s.capId !== "core")?.capId ?? "core";
          return (
            <section key={ph} aria-label={`Phase ${i + 1}`}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <CapMark capId={cap} />
                <span className="lb">
                  Phase {i + 1} · {ph}
                </span>
                {left && <span style={{ fontSize: 12, color: "var(--text-3)" }}>left for later: starts after you approve it</span>}
                <span style={{ flex: 1 }} />
                {phaseProposed.length > 0 && (
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => togglePhase(i)}>
                    {phaseProposed.every((s) => all.has(s.id)) ? "Clear phase" : "Select phase"}
                  </button>
                )}
              </div>
              <div className="pn" style={{ overflow: "hidden" }}>
                {steps.map((s, j) => {
                  const isNew = s.newInVersion && s.newInVersion === version?.version;
                  const checked = all.has(s.id);
                  const auto = added.includes(s.id);
                  return (
                    <div key={s.id} className={s.status === "proposed" && !checked ? "" : ""} style={{ display: "flex", gap: 12, padding: "12px 14px", borderTop: j ? "1px solid var(--line)" : 0, background: isNew ? "color-mix(in srgb, var(--signal) 9%, transparent)" : undefined }}>
                      <span style={{ width: 18, display: "flex", justifyContent: "center", paddingTop: 2 }}>
                        {s.status === "proposed" ? (
                          <input type="checkbox" aria-label={`Select step ${s.n}`} checked={checked} onChange={() => toggle(s.id)} style={{ accentColor: "var(--signal)" }} />
                        ) : (
                          <span title={STATUS_WORD[s.status]}>
                            <StepStatusIcon s={s} />
                          </span>
                        )}
                      </span>
                      <span className="mo" style={{ color: "var(--text-3)", width: 14, paddingTop: 2 }}>{s.n}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {renaming === s.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (newTitle.trim() && newTitle !== s.title) dispatch({ type: "plan-edit", projectId: p.id, objectiveId: o.id, stepId: s.id, patch: { title: newTitle.trim() }, note: `Step ${s.n} renamed` });
                              setRenaming(null);
                            }}
                          >
                            <input className="ip" autoFocus value={newTitle} onChange={(e) => setNewTitle(e.target.value)} onBlur={() => setRenaming(null)} aria-label="Step title" style={{ height: 28 }} />
                          </form>
                        ) : (
                          <div style={{ fontWeight: 500, display: "flex", gap: 8, alignItems: "center" }}>
                            {s.title}
                            {s.status !== "proposed" && <span style={{ fontSize: 11.5, color: "var(--text-3)", fontWeight: 400 }}>{STATUS_WORD[s.status]}</span>}
                            {auto && <span className="chip" title="A selected step depends on it">included as a dependency</span>}
                          </div>
                        )}
                        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6, fontSize: 12, color: "var(--text-2)" }}>
                          <span className="chip mo" style={{ fontSize: 10.5 }}>{s.workType}</span>
                          <Participant who={s.assignee} size={20} />
                          <span>{s.assigneeNote ?? (s.assignee.kind === "person" ? personById(s.assignee.id).name : agentName(state, s.assignee))}</span>
                          {s.evaluators.map((e) => (
                            <AgentShape key={e} agent={state.agents.find((a) => a.id === e)} size={20} />
                          ))}
                          {s.evaluatorNote && <span style={{ color: isNew ? "var(--signal-ink)" : undefined }}>{s.evaluatorNote}</span>}
                          {s.note && <span style={{ color: "var(--text-3)" }}>{s.note}</span>}
                          {s.risk && (
                            <span style={{ color: "var(--text-3)", display: "inline-flex", gap: 4, alignItems: "center" }}>
                              <Icon name="cloud" size={12} />
                              risk {s.risk}
                            </span>
                          )}
                          {(s.location.kind !== "cloud" || s.status !== "done") && <LocationTag loc={s.location} compact />}
                          {s.approval && (
                            <span className="chip" style={{ color: "var(--waiting)", border: "1px solid color-mix(in srgb, var(--waiting) 40%, transparent)", background: "transparent" }}>
                              <Icon name="lock" size={11} />
                              approval: {s.approval}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="mo" style={{ color: "var(--text-2)", whiteSpace: "nowrap" }}>{s.status === "done" ? `$${Math.round(s.spent)}` : range(s.estimate[0], s.estimate[1])}</span>
                      <Menu
                        label={`Step ${s.n} options`}
                        align="right"
                        width={250}
                        trigger={(t) => (
                          <button type="button" className="ibtn ibtn-sm" aria-label={`Step ${s.n} options`} onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">
                            <Icon name="more" size={14} />
                          </button>
                        )}
                      >
                        {(close) => (
                          <>
                            <MenuItem icon="edit" disabled={s.status === "done"} onSelect={() => (close(), setNewTitle(s.title), setRenaming(s.id))}>Rename step</MenuItem>
                            <MenuItem icon="user" disabled={s.status === "done" || (s.assignee.kind === "person" && s.assignee.id === state.persona)} onSelect={() => (close(), dispatch({ type: "plan-edit", projectId: p.id, objectiveId: o.id, stepId: s.id, patch: { assignee: { kind: "person", id: state.persona } }, note: `Step ${s.n} assigned to ${personById(state.persona).name}` }))}>
                              Do this step myself
                            </MenuItem>
                            <MenuSep />
                            <MenuItem icon="laptop" disabled={s.status !== "proposed" || !myDevice} onSelect={() => (close(), dispatch({ type: "plan-edit", projectId: p.id, objectiveId: o.id, stepId: s.id, patch: { location: { kind: "local", device: myDevice!.name } }, note: `Step ${s.n} runs on ${myDevice!.name}` }))}>
                              Run on {myDevice?.name ?? "your computer"}
                            </MenuItem>
                            <MenuItem icon="cloud" disabled={s.status !== "proposed"} onSelect={() => (close(), dispatch({ type: "plan-edit", projectId: p.id, objectiveId: o.id, stepId: s.id, patch: { location: { kind: "cloud", label: "eu-1" } }, note: `Step ${s.n} runs in the cloud` }))}>
                              Run in the cloud
                            </MenuItem>
                            <MenuItem icon="shield" disabled={s.status !== "proposed"} onSelect={() => (close(), dispatch({ type: "plan-edit", projectId: p.id, objectiveId: o.id, stepId: s.id, patch: { location: { kind: "policy" } }, note: `Step ${s.n} location left to policy` }))}>
                              Let policy decide
                            </MenuItem>
                            <MenuSep />
                            <MenuItem icon="ask" onSelect={() => (close(), onEdit(`Change step ${s.n}: `))}>Change it by conversation</MenuItem>
                            <MenuItem icon="x" danger disabled={s.status !== "proposed"} onSelect={() => (close(), dispatch({ type: "plan-remove-step", projectId: p.id, objectiveId: o.id, stepId: s.id }))}>
                              Remove from plan
                            </MenuItem>
                          </>
                        )}
                      </Menu>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {proposed.length > 0 ? (
        <div style={{ position: "sticky", bottom: 0, background: "var(--ground)", borderTop: "1px solid var(--line)", padding: "12px 28px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span style={{ flex: 1, minWidth: 240 }}>
            <strong style={{ fontWeight: 600 }}>
              {chosen.length} of {proposed.length} remaining steps selected
            </strong>{" "}
            <span className="mo" style={{ color: "var(--text-2)" }}>· {range(clo, chi)} now</span>
            {approvals > 0 && <span style={{ color: "var(--text-2)" }}> · {approvals} approval{approvals === 1 ? "" : "s"} will be asked at run time</span>}
            {added.length > 0 && <span style={{ display: "block", fontSize: 12, color: "var(--text-3)" }}>Steps {added.map((id) => o.steps.find((x) => x.id === id)?.n).join(", ")} included because selected steps need them.</span>}
          </span>
          <button type="button" className="btn btn-quiet" onClick={() => setRejecting(true)}>Reject with reason</button>
          <button type="button" className="btn" onClick={() => onEdit("Change the plan: ")}>Edit plan</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!chosen.length}
            onClick={() => {
              dispatch({ type: "plan-approve", projectId: p.id, objectiveId: o.id, stepIds: chosen.map((s) => s.id) });
              setSel(new Set());
              go(R.wb(p.id, o.id, "run"));
            }}
          >
            <Icon name="check" />
            Approve {chosen.length} step{chosen.length === 1 ? "" : "s"}
          </button>
        </div>
      ) : (
        <div style={{ padding: "12px 28px", color: "var(--text-3)", borderTop: "1px solid var(--line)" }}>Every step in this plan is approved. Changes create a new version for you to approve.</div>
      )}

      <Dialog
        open={rejecting}
        onClose={() => setRejecting(false)}
        title={`Reject plan v${version?.version}`}
        eyebrow={o.code}
        footer={
          <>
            <button type="button" className="btn btn-quiet" onClick={() => setRejecting(false)}>Cancel</button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={!reason.trim()}
              onClick={() => {
                dispatch({ type: "plan-reject", projectId: p.id, objectiveId: o.id, reason: reason.trim() });
                setRejecting(false);
                setReason("");
              }}
            >
              Reject and replan
            </button>
          </>
        }
      >
        <label className="lb" htmlFor="rej-reason" style={{ display: "block", marginBottom: 6 }}>Reason (the planner uses it)</label>
        <textarea id="rej-reason" className="ip" rows={3} style={{ height: "auto", padding: 8 }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: build the API before the prototype is accepted, to save a week" />
        <p style={{ color: "var(--text-3)", fontSize: 12.5 }}>The rejected version stays in history. Steps already approved or running are not touched.</p>
      </Dialog>

      <Dialog open={diffV !== null} onClose={() => setDiffV(null)} title={`Plan v${diffV}`} eyebrow="Version history" width={560}>
        {diffV !== null && (() => {
          const v = o.planVersions.find((x) => x.version === diffV)!;
          const prev = o.planVersions.find((x) => x.version === diffV - 1);
          const changed = o.steps.filter((s) => s.newInVersion === diffV);
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>{v.summary}</div>
              {prev && (
                <div className="pn" style={{ padding: 12, fontSize: 12.5 }}>
                  <div className="mo" style={{ color: "var(--critical)" }}>- v{prev.version}: {prev.summary}</div>
                  <div className="mo" style={{ color: "var(--passed)" }}>+ v{v.version}: {v.summary}</div>
                </div>
              )}
              {v.diffNote && <div style={{ color: "var(--text-2)" }}>{v.diffNote}</div>}
              {changed.length > 0 && (
                <div>
                  <div className="lb" style={{ marginBottom: 6 }}>Steps changed in this version</div>
                  {changed.map((s) => (
                    <div key={s.id} style={{ padding: "4px 0" }}>
                      Step {s.n}: {s.title} {s.evaluatorNote ? `(${s.evaluatorNote})` : ""}
                    </div>
                  ))}
                </div>
              )}
              {v.criticNote && <div style={{ color: "var(--passed)" }}>{v.criticNote}</div>}
            </div>
          );
        })()}
      </Dialog>
    </div>
  );
}
