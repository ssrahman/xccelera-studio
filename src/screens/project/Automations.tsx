"use client";
/*
 * Automations (Phase 3 Section 7.11): triggered workflows with their step track, definition and
 * recent runs. Playbooks live in planning, not here (Q1).
 */
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Dialog, useConfirm } from "@/components/ui/overlay";
import { CapMark, Empty, Participant, SimNote } from "@/components/ui/primitives";
import { capById } from "@/data/capabilities";
import type { Project, Workflow, WorkflowStep } from "@/data/types";
import { R, useRouter } from "@/lib/router";
import { useStore } from "@/state/store";

const triggerIcon = (k: Workflow["triggerKind"]) => (k === "schedule" ? "history" : k === "webhook" ? "link" : k === "manual" ? "hand" : "spark");

function StepNode({ st }: { st: WorkflowStep }) {
  const color = st.state === "done" ? "var(--passed)" : st.state === "running" ? "var(--running)" : st.state === "waiting" ? "var(--waiting)" : st.state === "failed" ? "var(--critical)" : "var(--text-3)";
  return (
    <span aria-hidden style={{ width: 22, height: 22, borderRadius: "50%", flex: "none", display: "grid", placeItems: "center", border: `1.5px ${st.state === "pending" || st.state === "skipped" ? "dashed" : "solid"} ${color}`, background: "var(--ground)", color }}>
      {st.state === "done" && <Icon name="check" size={12} />}
      {st.state === "waiting" && <span className="dot" style={{ background: color }} />}
      {st.state === "running" && <span className="dot ring-running" style={{ background: color }} />}
      {st.state === "skipped" && <Icon name="dash" size={12} />}
    </span>
  );
}

function WorkflowDetail({ p, w }: { p: Project; w: Workflow }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState(w.definition);
  const { confirm, node } = useConfirm();
  const waitingStep = w.steps.find((x) => x.state === "waiting");
  const cur = w.runs[0];
  const canApprove = waitingStep?.kind === "approval" && waitingStep.who?.kind === "person" && waitingStep.who.id === state.persona;
  return (
    <div className="scroll" style={{ flex: 1, minWidth: 0, padding: "18px 24px 32px" }}>
      <header style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <div className="lb">
            Workflow · {p.name} · v{w.version} · from {capById(w.capId).name}
          </div>
          <h1 className="se" style={{ margin: "6px 0 8px", fontSize: 22, lineHeight: "28px" }}>{w.name}</h1>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span className="chip"><Icon name={triggerIcon(w.triggerKind)} size={11} />{w.trigger}</span>
            <span className="chip"><Icon name="dollar" size={11} />{w.budget}</span>
            <span className="chip"><Icon name="shield" size={11} />{w.principal}</span>
            {w.status === "paused" && <span className="chip" style={{ color: "var(--waiting)" }}>paused</span>}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn" onClick={() => setEdit(true)}>Edit definition</button>
          <button type="button" className="btn" disabled={w.status === "paused" || w.status === "running"} title={w.status === "paused" ? "Resume it first" : w.status === "running" ? "A run is in progress" : undefined} onClick={() => dispatch({ type: "workflow", projectId: p.id, workflowId: w.id, op: "run" })}>
            Run now
          </button>
          {w.status === "paused" ? (
            <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: "workflow", projectId: p.id, workflowId: w.id, op: "resume" })}>Resume</button>
          ) : (
            <button type="button" className="btn btn-quiet" onClick={() => confirm({ title: `Pause ${w.name}?`, body: "Triggers are ignored until you resume. A run in progress finishes its current step and waits.", confirm: "Pause", run: () => dispatch({ type: "workflow", projectId: p.id, workflowId: w.id, op: "pause" }) })}>
              Pause
            </button>
          )}
        </div>
      </header>

      <div className="split-2" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr)", gap: 16, marginTop: 20 }}>
        <section>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 10 }}>
            <span className="lb" style={{ flex: 1 }}>{cur ? `Run ${cur.id}` : "No runs yet"}</span>
            {w.status === "waiting" && <span className="chip" style={{ color: "var(--waiting)" }}>Waiting on approval</span>}
            {w.status === "running" && <span className="chip" style={{ color: "var(--running)" }}>Running</span>}
          </div>
          <ol style={{ listStyle: "none", margin: 0, padding: 0, position: "relative" }}>
            {w.steps.map((st, i) => (
              <li key={st.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", paddingBottom: 10, position: "relative" }}>
                {i < w.steps.length - 1 && <span aria-hidden style={{ position: "absolute", left: 10.5, top: 24, bottom: 0, width: 1, background: "var(--line-strong)" }} />}
                <span style={{ paddingTop: 10 }}><StepNode st={st} /></span>
                <div
                  className={st.state === "pending" ? "pn proposed" : "pn"}
                  style={{ flex: 1, padding: "10px 12px", borderColor: st.state === "waiting" ? "var(--waiting)" : undefined, display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}
                >
                  <span className="mo" style={{ width: 92, flex: "none", fontSize: 11.5, color: "var(--text-3)", paddingTop: 2 }}>{st.kind}</span>
                  <span style={{ flex: 1, minWidth: 180, display: "flex", gap: 8, alignItems: "flex-start" }}>
                    {st.who && <Participant who={st.who} size={20} />}
                    <span>
                      {st.text}
                      {st.state === "waiting" && st.kind === "approval" && (
                        <span style={{ display: "block", marginTop: 10 }}>
                          {canApprove ? (
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => dispatch({ type: "workflow", projectId: p.id, workflowId: w.id, op: "approve" })}>Approve</button>
                          ) : (
                            <span style={{ color: "var(--text-3)" }}>Waiting for {st.who?.kind === "person" ? "the owner" : "an approver"}</span>
                          )}
                          <span style={{ display: "block", fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>Expires in 46 h. Expiry does nothing; the run keeps waiting.</span>
                        </span>
                      )}
                    </span>
                  </span>
                  {st.meta && <span className="mo" style={{ fontSize: 11.5, color: st.state === "waiting" ? "var(--waiting)" : "var(--text-3)" }}>{st.meta}</span>}
                </div>
              </li>
            ))}
          </ol>
        </section>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <section className="pn" style={{ padding: 14 }}>
            <div className="lb" style={{ marginBottom: 8 }}>Definition</div>
            <pre className="mo" style={{ margin: 0, fontSize: 11.5, lineHeight: 1.6, whiteSpace: "pre-wrap", color: "var(--text-2)" }}>{w.definition}</pre>
          </section>
          <section className="pn" style={{ padding: 14 }}>
            <div className="lb" style={{ marginBottom: 8 }}>Recent runs</div>
            {w.runs.length === 0 && <div style={{ color: "var(--text-3)" }}>No runs yet. Run it now or wait for its trigger.</div>}
            {w.runs.map((r) => (
              <div key={r.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "4px 0" }}>
                <span className="dot" style={{ background: r.state === "completed" ? "var(--passed)" : r.state === "running" ? "var(--running)" : r.state === "waiting" ? "var(--waiting)" : "var(--critical)" }} />
                <span className="mo">{r.id}</span>
                <span style={{ flex: 1, color: "var(--text-2)" }}>{r.note}</span>
                <span className="mo" style={{ color: "var(--text-3)" }}>{r.cost}</span>
              </div>
            ))}
          </section>
          <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", textAlign: "left" }} onClick={() => go(R.p(p.id, "team", "audit"))}>
            See its audit entries
          </button>
        </div>
      </div>

      <Dialog
        open={edit}
        onClose={() => setEdit(false)}
        eyebrow={`${w.name} · v${w.version}`}
        title="Edit definition"
        width={620}
        footer={
          <>
            <button type="button" className="btn btn-quiet" onClick={() => setEdit(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={() => (dispatch({ type: "toast", toast: { text: `Saved as a draft v${w.version + 1}. It needs the owner's approval before it replaces v${w.version} (simulated).`, tone: "info" } }), setEdit(false))}>
              Save as draft v{w.version + 1}
            </button>
          </>
        }
      >
        <textarea className="ip mo" rows={14} style={{ width: "100%", fontSize: 12 }} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Workflow definition" />
        <div style={{ marginTop: 8 }}>
          <SimNote>Definitions are validated against the workflow schema in the product. The prototype does not run them.</SimNote>
        </div>
      </Dialog>
      {node}
    </div>
  );
}

function NewWorkflowDialog({ p, onClose }: { p: Project; onClose: () => void }) {
  const { dispatch } = useStore();
  const { go } = useRouter();
  const [text, setText] = useState("");
  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={p.name}
      title="New automation"
      width={520}
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!text.trim()}
            onClick={() => {
              const id = `wfnew${Date.now() % 100000}`;
              dispatch({ type: "objective-create", projectId: p.id, text: `Set up an automation: ${text.trim()}`, id });
              onClose();
              go(R.wb(p.id, id, "express"));
            }}
          >
            Draft it in the Workbench
          </button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ color: "var(--text-2)" }}>Say when it should run and what it should do. The Workbench drafts the definition as a plan you approve; nothing triggers until then.</div>
        <textarea className="ip" rows={3} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="When a usability study is accepted, open design work items for each high finding" aria-label="Describe the automation" />
      </div>
    </Dialog>
  );
}

export function Automations({ project: p }: { project: Project }) {
  const { route, go } = useRouter();
  const [creating, setCreating] = useState(false);
  const a = route.name === "project" ? route.a : undefined;
  const w = p.workflows.find((x) => x.id === a) ?? p.workflows[0];
  return (
    <div className="stack-sm" style={{ flex: 1, display: "flex", minHeight: 0 }}>
      <section aria-label="Automations" className="hide-sm" style={{ width: 280, flex: "none", borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ padding: "18px 16px 8px", display: "flex", alignItems: "center", gap: 8 }}>
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 600, flex: 1 }}>Automations</h1>
          <button type="button" className="btn btn-sm" onClick={() => setCreating(true)}><Icon name="plus" size={13} />New</button>
        </div>
        <div style={{ padding: "0 16px 10px", fontSize: 12.5, color: "var(--text-3)" }}>Triggered workflows. Playbooks live in planning, not here.</div>
        <div className="scroll" role="listbox" aria-label="Workflows" style={{ flex: 1, padding: "0 8px" }}>
          {p.workflows.map((x) => (
            <button key={x.id} type="button" role="option" aria-selected={w?.id === x.id} className="ni" onClick={() => go(R.p(p.id, "automations", x.id))} style={{ alignItems: "flex-start", padding: "8px 10px", minHeight: 0, background: w?.id === x.id ? "var(--surface-3)" : undefined }}>
              <span style={{ marginTop: 5 }}><CapMark capId={x.capId} size={7} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", color: "var(--text)" }}>{x.name}</span>
                <span style={{ display: "flex", gap: 5, alignItems: "center", fontSize: 11.5, color: "var(--text-3)" }}>
                  {(x.status === "running" || x.status === "waiting") && <span className="dot" style={{ background: x.status === "running" ? "var(--running)" : "var(--waiting)" }} />}
                  {x.triggerKind} · {x.status === "paused" ? "paused by owner" : x.status === "idle" ? x.trigger.replace(/^Schedule |^Webhook from /, "") : x.status}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>
      <div className="show-sm" style={{ padding: "10px 16px", borderBottom: "1px solid var(--line)" }}>
        <select className="ip" style={{ width: "100%" }} aria-label="Choose a workflow" value={w?.id ?? ""} onChange={(e) => go(R.p(p.id, "automations", e.target.value))}>
          {p.workflows.map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </select>
      </div>
      {w ? (
        <WorkflowDetail key={w.id} p={p} w={w} />
      ) : (
        <Empty icon="auto" title="No automations yet" action={<button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>New automation</button>}>
          Automations run on an event, a schedule or a webhook. Capabilities you activate can bring their own.
        </Empty>
      )}
      {creating && <NewWorkflowDialog p={p} onClose={() => setCreating(false)} />}
    </div>
  );
}
