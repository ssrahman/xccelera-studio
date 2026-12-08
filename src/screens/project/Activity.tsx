"use client";
/*
 * Activity and execution (Phase 3 Sections 7.16 and 8.4): runs grouped by where they execute,
 * the disclosure ladder for one run, controls, placement and the local companion.
 */
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Dialog, useConfirm } from "@/components/ui/overlay";
import { AgentShape, Dot, Empty, SimNote, Tabs, Toggle } from "@/components/ui/primitives";
import { personById } from "@/data/people";
import type { Project, Run } from "@/data/types";
import { locationLabel, money } from "@/lib/format";
import { R, useRouter } from "@/lib/router";
import { useStore } from "@/state/store";

type Level = "outcome" | "progress" | "summary" | "activity" | "trace";

export function CompanionCard({ id }: { id: string }) {
  const { state, dispatch } = useStore();
  const c = state.companions.find((x) => x.id === id);
  if (!c) return null;
  const mine = c.owner === state.persona;
  return (
    <div className="pn" style={{ padding: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Icon name="laptop" size={15} />
        <span style={{ fontWeight: 600, flex: 1 }}>{c.name}</span>
        <span className="chip" style={{ color: c.online ? "var(--passed)" : "var(--text-3)" }}>{c.online ? "Companion online" : "Offline"}</span>
      </div>
      <div style={{ fontSize: 12, color: "var(--text-3)", margin: "8px 0 4px" }}>Allowed folders</div>
      {c.folders.map((f) => (
        <div key={f} className="mo" style={{ fontSize: 11.5 }}>{f}</div>
      ))}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
        <Toggle on={c.online} disabled={!mine} label={`${c.name} online`} onChange={(v) => dispatch({ type: "companion", id: c.id, online: v })} />
        <span style={{ fontSize: 12, color: "var(--text-2)" }}>{mine ? "Accept runs on this computer" : `Owned by ${personById(c.owner).name}`}</span>
      </div>
    </div>
  );
}

function RunDetail({ p, r }: { p: Project; r: Run }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const [level, setLevel] = useState<Level>("activity");
  const [redirect, setRedirect] = useState(false);
  const [note, setNote] = useState("");
  const { confirm, node } = useConfirm();
  const agent = state.agents.find((a) => a.id === r.agentId);
  // Name the plan step the run serves, so the run and the Workbench count steps the same way.
  const obj = p.objectives.find((o) => o.id === r.objectiveId);
  const planStep = obj?.steps.find((x) => x.id === r.stepId);
  const where = planStep && obj ? `plan step ${planStep.n} of ${obj.steps.length}` : r.stepLabel;
  const o = p.objectives.find((x) => x.id === r.objectiveId);
  const st = o?.steps.find((x) => x.id === r.stepId);
  const wi = p.workItems.find((w) => w.id === r.workItemId);
  const live = r.status === "running" || r.status === "waiting" || r.status === "paused";
  const lines = r.activity.length ? r.activity : st?.activity ?? [];

  return (
    <div className="scroll" style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "18px 24px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="lb" style={{ flex: 1 }}>
            Run {r.id}
            {wi ? ` · work item ${wi.code}` : ""}
            {o ? ` · objective ${o.code}` : ""}
          </span>
          {r.status === "running" && (
            <button type="button" className="btn" onClick={() => dispatch({ type: "run-control", id: r.id, op: "pause" })}>
              <Icon name="pause" size={13} />
              Pause
            </button>
          )}
          {r.status === "paused" && (
            <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "run-control", id: r.id, op: "resume" })}>
              <Icon name="play" size={13} />
              Resume
            </button>
          )}
          {live && (
            <>
              <button type="button" className="btn" onClick={() => setRedirect(true)}>Redirect</button>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() =>
                  confirm({ title: `Cancel ${r.id}?`, body: "The agent stops after the current tool call. Artifacts, the trace and the money spent are kept.", confirm: "Cancel run", danger: true, run: () => dispatch({ type: "run-control", id: r.id, op: "cancel" }) })
                }
              >
                Cancel
              </button>
            </>
          )}
        </div>
        <h1 style={{ margin: "6px 0 10px", fontSize: 20, fontWeight: 600 }}>{r.title}</h1>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <span className="chip" style={{ color: r.status === "running" ? "var(--running)" : r.status === "completed" ? "var(--passed)" : r.status === "failed" ? "var(--critical)" : "var(--waiting)" }}>
            <Dot tone={r.status === "running" ? "run" : r.status === "completed" ? "ok" : r.status === "failed" ? "crit" : "wait"} pulse={r.status === "running"} />
            {r.status === "running" ? "Running" : r.status[0].toUpperCase() + r.status.slice(1)} · {where}
          </span>
          <span className="chip">
            <AgentShape agent={agent} size={16} />
            {agent?.name} {agent?.version}
          </span>
          <span className="chip">
            <Icon name={r.location.kind === "local" ? "laptop" : "cloud"} size={12} />
            {locationLabel(r.location)}
          </span>
          <span className="chip">
            <Icon name="coin" size={12} />
            {money(r.cost, 2)} of {money(r.budget)} budget
          </span>
          <span className="chip mo">{r.model}</span>
        </div>
      </div>
      <div style={{ padding: "12px 24px 0" }}>
        <Tabs
          label="Level of detail"
          value={level}
          onChange={setLevel}
          tabs={[
            { id: "outcome", label: "1 Outcome" },
            { id: "progress", label: "2 Plan progress" },
            { id: "summary", label: "3 Run summary" },
            { id: "activity", label: "4 Activity" },
            { id: "trace", label: "5 Trace" },
          ]}
        />
      </div>
      <div style={{ padding: "12px 24px 20px", flex: 1 }}>
        {level === "outcome" && <div style={{ fontSize: 15, lineHeight: "22px", maxWidth: 720 }}>{r.outcome}</div>}
        {level === "progress" &&
          (o ? (
            <div>
              <div style={{ marginBottom: 10 }}>
                {o.code} {o.title}: {o.steps.filter((x) => x.status === "done").length} of {o.steps.length} steps done.
              </div>
              <button type="button" className="btn" onClick={() => go(R.wb(p.id, o.id, "run"))}>Open the run in the Workbench</button>
            </div>
          ) : (
            <div style={{ color: "var(--text-3)" }}>This run is not part of a plan. It was started from {wi ? `work item ${wi.code}` : "a workflow"}.</div>
          ))}
        {level === "summary" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 720 }}>
            <div>{r.outcome}</div>
            <div style={{ color: "var(--text-2)" }}>
              {r.minutes} minutes, {lines.length} activity events, {money(r.cost, 2)} spent of a {money(r.budget)} budget.
            </div>
            {wi && (
              <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", textAlign: "left" }} onClick={() => go(R.p(p.id, "work", wi.id))}>
                Work item {wi.code}: {wi.title}
              </button>
            )}
          </div>
        )}
        {level === "activity" && (
          <table className="tb">
            <tbody>
              {lines.map((l, i) => (
                <tr key={i} style={{ background: l.kind === "now" ? "color-mix(in srgb, var(--signal) 9%, transparent)" : undefined }}>
                  <td className="mo" style={{ width: 54, color: "var(--text-3)" }}>{l.t}</td>
                  <td className="mo" style={{ width: 80, color: l.kind === "now" ? "var(--signal-ink)" : "var(--text-3)" }}>{l.kind}</td>
                  <td>
                    {l.text}
                    {l.policy && <span className="chip" style={{ marginLeft: 6 }}>allowed by policy {l.policy}</span>}
                    {l.kind === "context" && (
                      <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, marginLeft: 6, cursor: "pointer", color: "var(--signal-ink)" }} onClick={() => setLevel("trace")}>
                        Receipt
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {live && (
                <tr>
                  <td />
                  <td className="mo" style={{ color: "var(--text-3)" }}>next</td>
                  <td style={{ color: "var(--text-3)" }}>{st?.script[0]?.split("|")[1] ?? "Waiting for the next tool call"}</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        {level === "trace" && (
          <>
            <pre className="mo" style={{ margin: 0, whiteSpace: "pre-wrap", color: "var(--text-2)", fontSize: 11.5, lineHeight: 1.7 }}>
              {[...r.trace, ...lines.map((l) => `${l.t}:00 ${l.kind}.event ${l.text}`)].join("\n")}
            </pre>
            <SimNote>Simulated trace.</SimNote>
          </>
        )}
      </div>
      <div className="split-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, padding: "0 24px 24px" }}>
        <div className="pn" style={{ padding: 14 }}>
          <div className="lb" style={{ marginBottom: 6 }}>Where this runs</div>
          <div style={{ color: "var(--text-2)" }}>{r.placement}</div>
          {st && live && (
            <button type="button" className="btn btn-sm" style={{ marginTop: 10 }} onClick={() => dispatch({ type: "step-control", projectId: p.id, objectiveId: o!.id, stepId: st.id, op: r.location.kind === "local" ? "move-cloud" : "move-local" })}>
              <Icon name={r.location.kind === "local" ? "cloud" : "laptop"} size={13} />
              {r.location.kind === "local" ? "Move to the cloud" : "Move to my companion"}
            </button>
          )}
        </div>
        <div className="pn proposed" style={{ padding: 14 }}>
          <div className="lb" style={{ marginBottom: 6 }}>Self-hosted runners</div>
          <div style={{ color: "var(--text-3)" }}>Coming later. Cloud and your companion are supported now (Phase 2, Stage D).</div>
        </div>
      </div>
      <Dialog
        open={redirect}
        onClose={() => setRedirect(false)}
        title={`Redirect ${r.id}`}
        footer={
          <>
            <button type="button" className="btn btn-quiet" onClick={() => setRedirect(false)}>Cancel</button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!note.trim()}
              onClick={() => {
                dispatch({ type: "run-control", id: r.id, op: "redirect", note: note.trim() });
                setRedirect(false);
                setNote("");
              }}
            >
              Send to {agent?.name}
            </button>
          </>
        }
      >
        <label className="lb" htmlFor="rd" style={{ display: "block", marginBottom: 6 }}>New instruction</label>
        <textarea id="rd" className="ip" rows={3} style={{ height: "auto", padding: 8 }} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: skip the empty states, do the reschedule flow first" />
        <p style={{ fontSize: 12.5, color: "var(--text-3)" }}>The agent reads it at its next checkpoint. It does not widen what the agent may do.</p>
      </Dialog>
      {node}
    </div>
  );
}

export function Activity({ project: p }: { project: Project }) {
  const { state } = useStore();
  const { route, go } = useRouter();
  const [mode, setMode] = useState<"runs" | "events">("runs");
  const [showDone, setShowDone] = useState(false);
  const runs = state.runs.filter((r) => r.projectId === p.id);
  const liveN = runs.filter((r) => r.status === "running" || r.status === "waiting").length;
  // run ids carry a hyphen (R-419), so the router splits them into two segments
  const runId = route.name === "project" && route.a ? (route.b ? `${route.a}-${route.b}` : route.a) : "";
  const visible = runs.filter((r) => showDone || r.status !== "completed" || r.id === runId);
  const sel = runs.find((r) => r.id === runId) ?? visible[0];
  const cloud = visible.filter((r) => r.location.kind !== "local");
  const local = visible.filter((r) => r.location.kind === "local");
  const events = state.audit.filter((a) => a.projectId === p.id || !a.projectId);
  const myCompanion = state.companions.find((c) => c.owner === state.persona);

  const item = (r: Run) => (
    <button key={r.id} type="button" onClick={() => go(R.p(p.id, "activity", r.id))} className="ni" style={{ alignItems: "flex-start", padding: "8px 10px", minHeight: 0, background: sel?.id === r.id ? "var(--surface-3)" : undefined }} aria-current={sel?.id === r.id ? "true" : undefined}>
      <span style={{ marginTop: 5 }}>
        <Dot tone={r.status === "running" ? "run" : r.status === "completed" ? "ok" : r.status === "failed" ? "crit" : "wait"} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", color: "var(--text)" }}>
          {r.id} {r.title}
        </span>
        <span style={{ display: "block", fontSize: 11.5, color: "var(--text-3)" }}>
          {state.agents.find((a) => a.id === r.agentId)?.name} · {r.status === "completed" ? "completed" : `${r.minutes} min`} · {money(r.cost, 2)}
        </span>
      </span>
    </button>
  );

  return (
    <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
      <section aria-label="Runs" style={{ width: 330, flex: "none", borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "16px 16px 8px" }}>
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Activity</h1>
          <span className="mo" style={{ color: "var(--text-3)" }}>{liveN} running</span>
          <span style={{ flex: 1 }} />
          <span className="seg">
            <button type="button" aria-pressed={mode === "runs"} onClick={() => setMode("runs")}>Runs</button>
            <button type="button" aria-pressed={mode === "events"} onClick={() => setMode("events")}>Events</button>
          </span>
        </div>
        {mode === "runs" ? (
          <div className="scroll" style={{ flex: 1, padding: "0 8px" }}>
            <div className="lb" style={{ display: "flex", gap: 6, alignItems: "center", padding: "8px 8px 4px" }}>
              <Icon name="cloud" size={13} />
              Cloud sandboxes
            </div>
            {cloud.map(item)}
            {cloud.length === 0 && <div style={{ padding: "4px 10px", color: "var(--text-3)", fontSize: 12 }}>None right now.</div>}
            <div className="lb" style={{ display: "flex", gap: 6, alignItems: "center", padding: "14px 8px 4px" }}>
              <Icon name="laptop" size={13} />
              Your computer
            </div>
            {local.map(item)}
            {local.length === 0 && <div style={{ padding: "4px 10px", color: "var(--text-3)", fontSize: 12 }}>None right now.</div>}
            <button type="button" className="btn btn-quiet btn-sm" style={{ margin: "10px 8px" }} onClick={() => setShowDone(!showDone)}>
              {showDone ? "Hide completed" : `Show completed (${runs.filter((r) => r.status === "completed").length})`}
            </button>
          </div>
        ) : (
          <div className="scroll" style={{ flex: 1, padding: "0 16px" }}>
            {events.map((e, i) => (
              <div key={i} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                <div style={{ display: "flex", gap: 8 }}>
                  <span className="mo" style={{ color: "var(--text-3)" }}>{e.t}</span>
                  <span className="mo">{e.event}</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-2)" }}>
                  {e.detail} · {e.actor}
                </div>
              </div>
            ))}
          </div>
        )}
        {myCompanion && (
          <div style={{ padding: 12 }}>
            <CompanionCard id={myCompanion.id} />
          </div>
        )}
      </section>
      {sel ? <RunDetail key={sel.id} p={p} r={sel} /> : <Empty icon="act" title="Nothing has run in this project yet">Approve a plan in the Workbench and runs appear here, grouped by where they execute.</Empty>}
    </div>
  );
}
