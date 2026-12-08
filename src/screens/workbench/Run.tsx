"use client";
/*
 * Run: the disclosure ladder (UX-08) from outcome to trace, phase progress, the run summary of one
 * step and its controls: pause, resume, take over, redirect, move between cloud and local, cancel.
 */
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useConfirm } from "@/components/ui/overlay";
import { AgentShape, CapMark, Dot, LocationTag, Meter, Participant, Progress, SimNote } from "@/components/ui/primitives";
import { personById } from "@/data/people";
import type { ActivityLine, Objective, PlanStep, Project } from "@/data/types";
import { money, range } from "@/lib/format";
import { R, useRouter } from "@/lib/router";
import { agentName, useStore } from "@/state/store";
import { StepStatusIcon } from "./Plan";

type Level = "outcome" | "progress" | "summary" | "activity" | "trace";
const LEVELS: { id: Level; label: string }[] = [
  { id: "outcome", label: "Outcome" },
  { id: "progress", label: "Plan progress" },
  { id: "summary", label: "Run summary" },
  { id: "activity", label: "Activity" },
  { id: "trace", label: "Trace" },
];

const kindColor: Record<ActivityLine["kind"], string> = {
  context: "var(--text-3)",
  sandbox: "var(--text-3)",
  read: "var(--text-2)",
  tool: "var(--text-2)",
  artifact: "var(--signal-ink)",
  critic: "var(--critical)",
  note: "var(--text-2)",
  move: "var(--running)",
  approval: "var(--waiting)",
  now: "var(--text)",
};

export function ActivityList({ lines, max }: { lines: ActivityLine[]; max?: number }) {
  const shown = max ? lines.slice(-max) : lines;
  return (
    <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }} aria-label="Activity">
      {shown.map((l, i) => (
        <li key={i} className="mo fade-in" style={{ display: "flex", gap: 10, fontSize: 11.5 }}>
          <span style={{ color: "var(--text-3)", flex: "none" }}>{l.t}</span>
          <span style={{ color: kindColor[l.kind], flex: "none", width: 62 }}>{l.kind}</span>
          <span style={{ color: l.kind === "now" ? "var(--text)" : "var(--text-2)" }}>
            {l.text}
            {l.policy && <span style={{ color: "var(--text-3)" }}> · allowed by {l.policy}</span>}
            {i === shown.length - 1 && l.kind === "now" && <span className="caret" />}
          </span>
        </li>
      ))}
      {!shown.length && <li style={{ color: "var(--text-3)" }}>No activity yet.</li>}
    </ol>
  );
}

export function Run({ p, o, onRedirect }: { p: Project; o: Objective; onRedirect: (prefill?: string) => void }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const [level, setLevel] = useState<Level>("progress");
  const live = o.steps.filter((s) => ["running", "waiting", "paused"].includes(s.status));
  const [focusId, setFocusId] = useState<string | undefined>(live[0]?.id);
  const focus = o.steps.find((s) => s.id === focusId) ?? live[0] ?? [...o.steps].reverse().find((s) => s.status === "done") ?? o.steps[0];
  const { confirm, node } = useConfirm();
  const spent = o.steps.reduce((n, s) => n + s.spent, 0);
  const done = o.steps.filter((s) => s.status === "done").length;
  const run = state.runs.find((r) => r.projectId === p.id && r.objectiveId === o.id && r.stepId === focus?.id);
  const dev = state.companions.find((c) => c.owner === state.persona);

  if (!o.steps.length) return <div style={{ padding: 28, color: "var(--text-3)" }}>Nothing has run yet. Approve a plan first.</div>;

  const phases = o.phases.map((name, i) => ({ name, i, steps: o.steps.filter((s) => s.phase === i) })).filter((x) => x.steps.length);
  const allActivity = o.steps.flatMap((s) => s.activity.map((l) => ({ ...l, step: s.n }))).sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
  const findingsOpen = o.findings.filter((f) => ["open", "fixing", "rechecking"].includes(f.status));
  const art = focus?.produces ? p.artifacts.find((a) => a.id === focus.produces) : undefined;
  const statusChip = (s: PlanStep) =>
    s.status === "running" ? (
      <span className="chip" style={{ color: "var(--running)" }}>
        <Dot tone="run" pulse />
        Running {run ? `${run.minutes + 16} min` : ""}
      </span>
    ) : s.status === "waiting" ? (
      <span className="chip" style={{ color: "var(--waiting)" }}>
        <Icon name="lock" size={11} />
        Waiting for approval
      </span>
    ) : s.status === "paused" ? (
      <span className="chip" style={{ color: "var(--waiting)" }}>Paused</span>
    ) : (
      <span className="chip">{s.status}</span>
    );

  return (
    <div style={{ padding: "0 28px 28px", display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "12px 0 0", flexWrap: "wrap" }}>
        <span className="lb" style={{ marginRight: 8 }}>Detail</span>
        <nav aria-label="Level of detail" style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
          {LEVELS.map((l, i) => (
            <span key={l.id} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              {i > 0 && <Icon name="right" size={12} style={{ color: "var(--text-3)" }} />}
              <button type="button" className="chip" aria-pressed={level === l.id} onClick={() => setLevel(l.id)} style={{ background: level === l.id ? "var(--surface-3)" : "transparent", color: level === l.id ? "var(--text)" : "var(--text-2)", height: 24, padding: "0 8px" }}>
                {l.label}
              </button>
            </span>
          ))}
        </nav>
        <div style={{ width: 200, marginLeft: "auto" }}>
          <Meter spent={Math.round(spent)} reserved={0} limit={o.budget || 1} label="Objective budget" />
        </div>
      </div>

      {level === "outcome" && (
        <section className="pn" style={{ padding: "18px 20px" }}>
          <div className="se" style={{ fontSize: 22, lineHeight: "28px" }}>
            {done} of {o.steps.length} steps are done. {live.length ? `${live.map((s) => `${agentName(state, s.assignee)} is on step ${s.n}`).join("; ")}.` : "Nothing is running right now."}
          </div>
          <ul style={{ margin: "14px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
            {o.criteria.filter((c) => c.state !== "removed").map((c) => (
              <li key={c.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {c.state === "met" ? <Icon name="check" size={13} style={{ color: "var(--passed)" }} /> : <Dot hollow />}
                {c.text}
                <span style={{ color: "var(--text-3)", fontSize: 12 }}>{c.state === "met" ? "met" : "not yet measured"}</span>
              </li>
            ))}
          </ul>
          <div style={{ marginTop: 12, color: "var(--text-2)" }}>
            Spent {money(Math.round(spent))} of {money(o.budget)}. {o.steps.filter((s) => s.status === "waiting").length ? `${o.steps.filter((s) => s.status === "waiting").length} step waits for you.` : ""}
          </div>
        </section>
      )}

      {level === "progress" && (
        <div className="split-2" style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(3, phases.length)}, minmax(0, 1fr))`, gap: 12 }}>
          {phases.map((ph) => {
            const notApproved = ph.steps.every((s) => s.status === "proposed");
            const d = ph.steps.filter((s) => s.status === "done").length;
            const cap = ph.steps.find((s) => s.capId !== "core")?.capId ?? "core";
            return (
              <section key={ph.i} className={notApproved ? "pn proposed" : "pn"} style={{ padding: 14 }} aria-label={ph.name}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <CapMark capId={cap} />
                  <span className="lb" style={{ flex: 1 }}>{ph.name}</span>
                  <span className="mo" style={{ color: notApproved ? "var(--text-3)" : "var(--running)" }}>{notApproved ? "not approved" : `${d} of ${ph.steps.length}`}</span>
                </div>
                <div style={{ margin: "10px 0" }}>
                  <Progress value={(d / ph.steps.length) * 100} tone={d === ph.steps.length ? "ok" : "run"} />
                </div>
                {notApproved ? (
                  <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>
                    {ph.steps.length} steps wait for your approval.{" "}
                    <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", fontSize: 12.5 }} onClick={() => go(R.wb(p.id, o.id, "plan"))}>
                      Review in Plan
                    </button>
                  </div>
                ) : (
                  <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                    {ph.steps.map((s) => (
                      <li key={s.id}>
                        <button type="button" onClick={() => (setFocusId(s.id), setLevel("summary"))} className="card-row" style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "4px 4px", border: 0, background: focus?.id === s.id ? "var(--surface-2)" : "transparent", textAlign: "left", cursor: "pointer", borderRadius: 4, color: s.status === "waiting" ? "var(--waiting)" : undefined }}>
                          <StepStatusIcon s={s} />
                          <span className="truncate1" style={{ flex: 1 }}>{s.status === "waiting" ? `${s.title} waits on you` : s.title}</span>
                          <span className="mo" style={{ color: "var(--text-3)" }}>{s.spent ? `$${Math.round(s.spent)}` : ""}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {(level === "progress" || level === "summary") && focus && (
        <section className="pn" aria-label="Run summary" style={{ overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderBottom: "1px solid var(--line)", flexWrap: "wrap" }}>
            <span className="lb">Run summary · step {focus.n}</span>
            <Participant who={focus.assignee} size={22} />
            <span style={{ fontWeight: 600 }}>{agentName(state, focus.assignee)}</span>
            {statusChip(focus)}
            <LocationTag loc={focus.location} />
            <span style={{ flex: 1 }} />
            {live.length > 1 && (
              <select className="ip" style={{ width: "auto", height: 26, fontSize: 12 }} value={focus.id} onChange={(e) => setFocusId(e.target.value)} aria-label="Show step">
                {o.steps.filter((s) => s.status !== "proposed").map((s) => (
                  <option key={s.id} value={s.id}>
                    Step {s.n}: {s.title}
                  </option>
                ))}
              </select>
            )}
            <span className="mo" style={{ color: "var(--text-2)" }}>
              ${Math.round(focus.spent)} of {range(focus.estimate[0], focus.estimate[1])}
            </span>
          </div>
          <div className="split-2" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}>
            <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10, borderRight: "1px solid var(--line)" }}>
              <div>{run?.outcome ?? `${focus.title}. ${focus.status === "done" ? "Finished and evaluated." : focus.status === "waiting" ? "Paused at a checkpoint until you approve." : "In progress."}`}</div>
              {art && (
                <button type="button" onClick={() => go(R.p(p.id, "artifacts", art.id))} className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", display: "flex", gap: 8, alignItems: "center", textAlign: "left" }}>
                  <Icon name="art" size={14} />
                  {art.title} <span className="mo" style={{ color: "var(--text-3)" }}>v{art.version}{focus.status === "running" ? `, v${art.version + 1} in progress` : ""}</span>
                </button>
              )}
              {focus.produces === "a5" && findingsOpen.length > 0 && (
                <button type="button" onClick={() => go(R.wb(p.id, o.id, o.reached === "run" ? "run" : "review"))} style={{ background: "none", border: 0, padding: 0, display: "flex", gap: 8, alignItems: "center", color: "var(--critical)", cursor: "pointer", textAlign: "left" }}>
                  <Icon name="tri" size={14} />
                  {findingsOpen.map((f) => `1 ${f.severity}`).join(", ")} finding{findingsOpen.length === 1 ? "" : "s"} <span style={{ color: "var(--text-3)" }}>accessibility critic</span>
                </button>
              )}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: "auto", paddingTop: 8 }}>
                {focus.status === "running" && (
                  <button type="button" className="btn btn-sm" onClick={() => dispatch({ type: "step-control", projectId: p.id, objectiveId: o.id, stepId: focus.id, op: "pause" })}>
                    <Icon name="pause" size={13} />
                    Pause
                  </button>
                )}
                {focus.status === "paused" && (
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => dispatch({ type: "step-control", projectId: p.id, objectiveId: o.id, stepId: focus.id, op: "resume" })}>
                    <Icon name="play" size={13} />
                    Resume
                  </button>
                )}
                {(focus.status === "running" || focus.status === "paused") && (
                  <>
                    <button type="button" className="btn btn-sm" onClick={() => onRedirect(`Step ${focus.n}: `)}>
                      <Icon name="ask" size={13} />
                      Redirect
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => dispatch({ type: "step-control", projectId: p.id, objectiveId: o.id, stepId: focus.id, op: "takeover" })}>
                      <Icon name="hand" size={13} />
                      Take over
                    </button>
                    {focus.location.kind === "local" ? (
                      <button type="button" className="btn btn-sm" onClick={() => dispatch({ type: "step-control", projectId: p.id, objectiveId: o.id, stepId: focus.id, op: "move-cloud" })}>
                        <Icon name="cloud" size={13} />
                        Move to cloud
                      </button>
                    ) : (
                      <button type="button" className="btn btn-sm" disabled={!dev?.online} title={dev?.online ? undefined : "Your companion is offline"} onClick={() => dispatch({ type: "step-control", projectId: p.id, objectiveId: o.id, stepId: focus.id, op: "move-local" })}>
                        <Icon name="laptop" size={13} />
                        Move to {dev?.name ?? "local"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-quiet"
                      onClick={() =>
                        confirm({
                          title: `Cancel step ${focus.n}?`,
                          body: `${agentName(state, focus.assignee)} stops after the current tool call. The draft so far stays on the work item and the money spent is kept in the ledger.`,
                          confirm: "Cancel the step",
                          danger: true,
                          run: () => dispatch({ type: "step-control", projectId: p.id, objectiveId: o.id, stepId: focus.id, op: "cancel" }),
                        })
                      }
                    >
                      Cancel
                    </button>
                  </>
                )}
                {focus.status === "waiting" && (
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => go(R.attention(state.attention.find((a) => a.stepId === focus.id && a.objectiveId === o.id && a.status === "open")?.id))}>
                    Open the approval
                  </button>
                )}
              </div>
            </div>
            <div style={{ padding: 16 }}>
              <div className="lb" style={{ marginBottom: 8 }}>Activity</div>
              <ActivityList lines={focus.activity} max={6} />
              <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", marginTop: 12, display: "inline-flex", gap: 4, alignItems: "center" }} onClick={() => setLevel("trace")}>
                Open the full trace
                <Icon name="right" size={12} />
              </button>
            </div>
          </div>
          {focus.assignee.kind === "person" && <div style={{ padding: "8px 16px", borderTop: "1px solid var(--line)", fontSize: 12, color: "var(--text-3)" }}>{personById(focus.assignee.id).name} owns this step now.</div>}
        </section>
      )}

      {level === "activity" && (
        <section className="pn" style={{ padding: 16 }}>
          <div className="lb" style={{ marginBottom: 10 }}>All activity in {o.code}</div>
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            {allActivity.map((l, i) => (
              <li key={i} className="mo" style={{ display: "flex", gap: 10, fontSize: 11.5 }}>
                <span style={{ color: "var(--text-3)" }}>{l.t}</span>
                <span style={{ color: "var(--text-3)", width: 46 }}>step {l.step}</span>
                <span style={{ color: kindColor[l.kind], width: 62 }}>{l.kind}</span>
                <span style={{ color: "var(--text-2)" }}>{l.text}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {level === "trace" && (
        <section className="pn" style={{ padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <span className="lb" style={{ flex: 1 }}>Trace · step {focus?.n} {run ? `· run ${run.id}` : ""}</span>
            {focus?.assignee.kind === "agent" && <AgentShape agent={state.agents.find((a) => a.id === focus.assignee.id)} />}
            <span className="mo" style={{ color: "var(--text-3)" }}>{run?.model ?? "A-large"}</span>
          </div>
          <pre className="mo" style={{ margin: 0, whiteSpace: "pre-wrap", color: "var(--text-2)", fontSize: 11.5, lineHeight: 1.7 }}>
            {(run?.trace.length ? run.trace : focus?.activity.map((l) => `${l.t}:00 ${l.kind}.event ${l.text}`) ?? []).join("\n") || "No trace events yet."}
            {"\n"}
            {focus?.activity.map((l) => `${l.t}:00 span tool_gateway policy=${l.policy ?? "default"} egress=allowlist result=ok`).slice(-3).join("\n")}
          </pre>
          <div style={{ marginTop: 10 }}>
            <SimNote>Simulated trace: event names follow the Phase 2 telemetry model; no real spans are recorded.</SimNote>
          </div>
        </section>
      )}

      {o.reached !== "run" && o.stage !== "run" && (
        <div style={{ color: "var(--text-3)" }}>
          The run is finished.{" "}
          <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => go(R.wb(p.id, o.id, o.stage))}>
            Go to {o.stage}
          </button>
        </div>
      )}
      {node}
    </div>
  );
}
