"use client";
/* Express: the objective, its criteria, one question if scope is unclear, context and matching capabilities. */
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Menu, MenuItem } from "@/components/ui/overlay";
import { CapMark, SimNote } from "@/components/ui/primitives";
import { capById } from "@/data/capabilities";
import type { Objective, Project } from "@/data/types";
import { discover } from "@/lib/compose";
import { capSlug } from "@/lib/nav";
import { R, useRouter } from "@/lib/router";
import { capsInstalled, useStore } from "@/state/store";

export function NewObjective({ project: p }: { project: Project }) {
  const { dispatch } = useStore();
  const { go } = useRouter();
  const [text, setText] = useState("");
  const entries = p.capabilities.filter((c) => c.status === "active").flatMap((c) => capById(c.capId).entryPoints.slice(0, 2).map((e) => ({ e, capId: c.capId })));
  const start = (t: string) => {
    if (!t.trim()) return;
    const id = `o${Date.now() % 100000}`;
    dispatch({ type: "objective-create", projectId: p.id, text: t.trim(), id });
    go(R.wb(p.id, id, "express"));
  };
  return (
    <div className="scroll" style={{ flex: 1 }}>
      <div style={{ maxWidth: 760, padding: "40px 32px" }}>
        <div className="lb">New objective · {p.name}</div>
        <h1 className="se" style={{ fontSize: 26, lineHeight: "32px", margin: "8px 0 14px" }}>What outcome should this objective deliver?</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            start(text);
          }}
          className="pn"
          style={{ padding: "12px 14px" }}
        >
          <label htmlFor="no-text" className="sr-only">Describe the outcome</label>
          <textarea
            id="no-text"
            autoFocus
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && start(text)}
            placeholder="For example: let patients reschedule from the confirmation email"
            className="se"
            style={{ width: "100%", border: 0, outline: 0, resize: "none", background: "transparent", color: "var(--text)", fontSize: 17, lineHeight: "21px" }}
          />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn btn-quiet" onClick={() => go(R.wb(p.id))}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Draft objective</button>
          </div>
        </form>
        <div className="lb" style={{ margin: "24px 0 8px" }}>Starting points from this project&apos;s capabilities</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {entries.map(({ e, capId }) => (
            <button key={e} type="button" className="btn" onClick={() => setText(`${e}: `)}>
              <CapMark capId={capId} size={7} />
              {e}
            </button>
          ))}
        </div>
        <p style={{ color: "var(--text-3)", marginTop: 20, fontSize: 12.5 }}>The Workbench drafts the objective, success criteria and context from your sentence. Nothing is planned or run until you say so.</p>
      </div>
    </div>
  );
}

export function Express({ p, o }: { p: Project; o: Objective }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const installs = capsInstalled(state);
  const text = `${o.title} ${o.criteria.map((c) => c.text).join(" ")} ${o.conversation[0]?.text ?? ""}`;
  const matches = discover(text, p, installs);
  const active = matches.filter((m) => m.tier === "active");
  const installed = matches.filter((m) => m.tier === "installed");
  const catalog = matches.filter((m) => m.tier === "catalog");
  const included = o.context.filter((c) => c.included).length;
  const q = o.question;
  const notInContext = [
    ...p.artifacts.filter((a) => !o.context.some((c) => c.label === a.title)).map((a) => ({ label: a.title, meta: `v${a.version}`, capId: a.capId })),
    ...p.resources.filter((r) => !o.context.some((c) => c.label === r.name)).map((r) => ({ label: r.name, meta: r.kind.replace("-", " "), capId: undefined })),
    ...p.decisions.filter((d) => !o.context.some((c) => c.label.startsWith(d.id))).slice(0, 3).map((d) => ({ label: `${d.id} ${d.text}`, meta: "decision", capId: undefined })),
  ].slice(0, 10);
  const planned = o.reached !== "express";
  const requested = (c: string) => state.installRequests.some((r) => r.capId === c && r.status === "pending");

  return (
    <div style={{ padding: "20px 28px 32px", display: "flex", flexDirection: "column", gap: 24 }}>
      {q && (
        <section className="pn" style={{ padding: "16px 18px", background: "var(--surface-2)" }} aria-label="Question before planning">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="flag" size={15} style={{ color: "var(--running)" }} />
            <span style={{ fontWeight: 600, flex: 1 }}>{q.answer === undefined ? "One question before planning" : "Answered before planning"}</span>
            <span className="mo hide-sm" style={{ color: "var(--text-3)" }}>intent: new objective · scope {q.answer === undefined ? "unclear" : "set"}</span>
          </div>
          <div className="se" style={{ fontSize: 18, lineHeight: "22px", margin: "10px 0 12px" }}>{q.text}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="radiogroup" aria-label={q.text}>
            {q.options.map((op, i) => (
              <button
                key={op}
                type="button"
                role="radio"
                aria-checked={q.answer === i}
                className="btn"
                disabled={q.answer !== undefined && q.answer !== i}
                onClick={() => q.answer === undefined && dispatch({ type: "objective-answer", projectId: p.id, objectiveId: o.id, option: i })}
                style={{ borderColor: (q.answer === undefined && i === q.suggested) || q.answer === i ? "var(--signal-ink)" : undefined, opacity: q.answer !== undefined && q.answer !== i ? 0.45 : 1 }}
              >
                {q.answer === i && <Icon name="check" size={13} />}
                {op}
                {q.answer === undefined && i === q.suggested && <span className="chip" style={{ background: "var(--signal)", color: "var(--on-signal)", height: 18 }}>Suggested</span>}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 10 }}>{q.answer === undefined ? q.reason : "Recorded in the decision log. The planner uses it."}</div>
        </section>
      )}

      <div className="split-2" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 24 }}>
        <section aria-labelledby="ctx">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <h2 id="ctx" style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Context for planning</h2>
            <span className="mo" style={{ color: "var(--text-3)" }}>
              {included} of {o.context.length}
            </span>
            <span style={{ flex: 1 }} />
            <Menu
              label="Add context"
              align="right"
              width={300}
              trigger={(t) => (
                <button type="button" className="btn btn-quiet btn-sm" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">
                  <Icon name="plus" size={13} />
                  Add
                </button>
              )}
            >
              {(close) => (
                <>
                  {notInContext.length === 0 && <div style={{ padding: 8, color: "var(--text-3)" }}>Everything in the project is already listed.</div>}
                  {notInContext.map((x) => (
                    <MenuItem key={x.label} icon={x.capId ? "art" : "proj"} hint={x.meta} onSelect={() => (close(), dispatch({ type: "context-add", projectId: p.id, objectiveId: o.id, label: x.label, meta: x.meta, capId: x.capId }))}>
                      {x.label}
                    </MenuItem>
                  ))}
                </>
              )}
            </Menu>
          </div>
          <div className="pn" style={{ padding: "4px 0" }}>
            {o.context.map((c) => (
              <label key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", cursor: "pointer" }}>
                <input type="checkbox" checked={c.included} onChange={() => dispatch({ type: "context-toggle", projectId: p.id, objectiveId: o.id, itemId: c.id })} style={{ accentColor: "var(--signal)" }} />
                {c.capId && <CapMark capId={c.capId} size={7} />}
                <span style={{ flex: 1, textDecoration: c.included ? undefined : "line-through", color: c.included ? undefined : "var(--text-3)" }}>{c.label}</span>
                <span className="mo" style={{ color: "var(--text-3)", fontSize: 10.5 }}>{c.included ? c.meta : c.removedNote ?? "left out"}</span>
              </label>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 8 }}>The planner sees exactly this list. It is saved with the plan as its context receipt.</div>
        </section>

        <section aria-labelledby="caps">
          <h2 id="caps" style={{ margin: "0 0 8px", fontSize: 15, fontWeight: 600 }}>Capabilities that match</h2>
          <div className="lb" style={{ marginBottom: 6 }}>Active in this project · can plan now</div>
          <div className="pn" style={{ padding: "4px 0" }}>
            {active.length === 0 && <div style={{ padding: "8px 14px", color: "var(--text-3)" }}>Core Kit only: planning, tasks, documents and review.</div>}
            {active.map((m) => (
              <div key={m.cap.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 14px" }}>
                <CapMark capId={m.cap.id} />
                <span style={{ flex: 1 }}>
                  {m.cap.name} <span style={{ color: "var(--text-3)" }}>· {m.cap.entryPoints[0]}</span>
                </span>
                <Icon name="check" size={14} style={{ color: "var(--passed)" }} />
              </div>
            ))}
          </div>
          {installed.length > 0 && (
            <>
              <div className="lb" style={{ margin: "14px 0 6px" }}>Installed in the workspace · not active here</div>
              {installed.map((m) => (
                <div key={m.cap.id} className="pn proposed" style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                  <span style={{ flex: 1 }}>
                    <span style={{ display: "block" }}>
                      {m.cap.name} <span style={{ color: "var(--text-3)" }}>· {m.cap.entryPoints[0]}</span>
                    </span>
                    <span style={{ display: "block", fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>{m.reason}</span>
                  </span>
                  <button type="button" className="btn btn-sm" onClick={() => go(R.p(p.id, "activate", capSlug(m.cap.id)))}>Propose activation</button>
                </div>
              ))}
            </>
          )}
          {catalog.length > 0 && (
            <>
              <div className="lb" style={{ margin: "14px 0 6px" }}>In the catalog · not installed</div>
              {catalog.map((m) => (
                <div key={m.cap.id} className="pn proposed" style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                  <span style={{ flex: 1 }}>
                    <span style={{ display: "block" }}>
                      {m.cap.name} <span style={{ color: "var(--text-3)" }}>· {m.cap.kind.replace("-", " ")}</span>
                    </span>
                    <span style={{ display: "block", fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>{m.cap.summary}</span>
                  </span>
                  <button type="button" className="btn btn-sm" disabled={requested(m.cap.id)} onClick={() => dispatch({ type: "cap-request-install", projectId: p.id, capId: m.cap.id, reason: `Could help with ${o.code}: ${o.title}` })}>
                    {requested(m.cap.id) ? "Requested" : "Request install"}
                  </button>
                </div>
              ))}
            </>
          )}
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 8 }}>Nothing here installs, activates or grants access on its own.</div>
        </section>
      </div>

      {!planned ? (
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 8, border: "1px solid var(--line)", background: "var(--surface-1)", flexWrap: "wrap" }}>
          <span style={{ flex: 1, minWidth: 220, color: "var(--text-2)" }}>
            {q && q.answer === undefined ? "Answer the question, or plan with the suggested answer." : "Ready to plan."} The planner proposes steps, owners, evaluators, locations and cost. Nothing runs until you approve.
          </span>
          {q && q.answer === undefined && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                dispatch({ type: "objective-answer", projectId: p.id, objectiveId: o.id, option: q.suggested });
                dispatch({ type: "plan-generate", projectId: p.id, objectiveId: o.id });
                go(R.wb(p.id, o.id, "plan"));
              }}
            >
              Plan with the suggested answer
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={!!q && q.answer === undefined}
            onClick={() => {
              dispatch({ type: "plan-generate", projectId: p.id, objectiveId: o.id });
              go(R.wb(p.id, o.id, "plan"));
            }}
          >
            <Icon name="spark" />
            Draft the plan
          </button>
        </div>
      ) : (
        <div style={{ color: "var(--text-3)", fontSize: 12.5 }}>
          This objective is past Express. Changes to criteria or context apply to the next plan version.{" "}
          <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", fontSize: 12.5 }} onClick={() => go(R.wb(p.id, o.id, o.stage))}>
            Back to {o.stage}
          </button>
        </div>
      )}
      <SimNote>Simulated planner: plans come from capability templates, not a model call.</SimNote>
    </div>
  );
}
