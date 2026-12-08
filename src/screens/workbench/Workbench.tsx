"use client";
/*
 * The AI Workbench (UX-01): an objective space with six stages and a docked control channel.
 * Stages: Express, Plan, Run, Review, Deliver, Learn. Earlier stages stay viewable; later ones
 * open when the objective reaches them.
 */
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Drawer, Menu, MenuItem, MenuSep } from "@/components/ui/overlay";
import { Dot, Empty, Participant } from "@/components/ui/primitives";
import { STAGES, type Objective, type Project, type Stage } from "@/data/types";
import { R, useRouter } from "@/lib/router";
import { useNarrow } from "@/lib/useMedia";
import { useStore } from "@/state/store";
import { useUI } from "@/state/ui";
import { Channel } from "./Channel";
import { Express, NewObjective } from "./Express";
import { Plan } from "./Plan";
import { Run } from "./Run";
import { Deliver, Learn, Review } from "./Review";

const LABEL: Record<Stage, string> = { express: "Express", plan: "Plan", run: "Run", review: "Review", deliver: "Deliver", learn: "Learn" };

function StageTrack({ p, o, view }: { p: Project; o: Objective; view: Stage }) {
  const { go } = useRouter();
  const reachedIdx = STAGES.indexOf(o.reached);
  const viewIdx = STAGES.indexOf(view);
  const count: Partial<Record<Stage, string>> = {
    plan: o.planVersions.length ? `v${o.planVersions.at(-1)!.version}` : "",
    run: o.steps.length ? `${o.steps.filter((s) => s.status === "done").length} of ${o.steps.length}` : "",
    review: o.findings.length ? `${o.findings.filter((f) => ["open", "fixing", "rechecking", "rebutted"].includes(f.status)).length} findings` : "",
    learn: o.proposals.length ? `${o.proposals.filter((x) => x.status === "proposed").length} proposals` : "",
  };
  return (
    <nav aria-label="Stages" style={{ display: "flex", alignItems: "stretch", gap: 4, padding: "0 28px", borderBottom: "1px solid var(--line)", overflowX: "auto" }}>
      {STAGES.map((st, i) => {
        const reached = i <= reachedIdx;
        const current = i === viewIdx;
        const done = i < STAGES.indexOf(o.stage) || (o.completed && i <= reachedIdx);
        return (
          <span key={st} style={{ display: "flex", alignItems: "center" }}>
            <button
              type="button"
              aria-current={current ? "step" : undefined}
              aria-disabled={!reached || undefined}
              title={reached ? `${LABEL[st]} (${i + 1})` : `Opens when the objective reaches ${LABEL[st]}`}
              onClick={() => reached && go(R.wb(p.id, o.id, st))}
              style={{ display: "flex", alignItems: "center", gap: 7, padding: "11px 10px 10px", color: current ? "var(--text)" : reached ? "var(--text-2)" : "var(--text-3)", fontWeight: current ? 500 : 400, border: 0, borderBottom: `2px solid ${current ? "var(--signal)" : "transparent"}`, marginBottom: -1, background: "transparent", cursor: reached ? "pointer" : "default", whiteSpace: "nowrap" }}
            >
              {done && !current ? <Icon name="check" size={13} style={{ color: "var(--text-3)" }} /> : i === STAGES.indexOf(o.stage) ? <span className="dot" style={{ background: "var(--signal)", boxShadow: "0 0 0 3px var(--signal-soft)" }} /> : <span className="dot" style={{ border: "1.5px solid var(--text-3)", width: 8, height: 8 }} />}
              {LABEL[st]}
              {count[st] && <span className="mo" style={{ color: "var(--text-3)", fontSize: 10.5 }}>{count[st]}</span>}
            </button>
            {i < STAGES.length - 1 && <span aria-hidden style={{ width: 14, height: 1, background: "var(--line-strong)" }} />}
          </span>
        );
      })}
    </nav>
  );
}

function Header({ p, o }: { p: Project; o: Objective }) {
  const { dispatch } = useStore();
  const { go } = useRouter();
  const others = p.objectives.filter((x) => x.id !== o.id);
  const [adding, setAdding] = useState(false);
  const [crit, setCrit] = useState("");
  return (
    <header style={{ padding: "18px 28px 14px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span className="lb">
          Objective {o.code} · {o.completed ? "complete" : o.stage === "express" ? "draft" : o.status.toLowerCase()}
        </span>
        <span style={{ flex: 1 }} />
        <Menu
          label="Objectives"
          align="right"
          width={320}
          trigger={(t) => (
            <button type="button" className="btn btn-quiet" style={{ height: 26, fontSize: 12 }} onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">
              {others.length ? `${others.length} more objective${others.length === 1 ? "" : "s"}` : "Objectives"}
              <Icon name="chev" size={13} />
            </button>
          )}
        >
          {(close) => (
            <>
              {p.objectives.map((x) => (
                <MenuItem key={x.id} icon={x.completed ? "check" : x.id === o.id ? "dot" : "flag"} hint={x.completed ? "done" : x.stage} onSelect={() => (close(), go(R.wb(p.id, x.id)))}>
                  {x.code} {x.title}
                </MenuItem>
              ))}
              <MenuSep />
              <MenuItem icon="plus" onSelect={() => (close(), go(R.wb(p.id, "new")))}>New objective</MenuItem>
            </>
          )}
        </Menu>
      </div>
      <h1 className="se" style={{ margin: "6px 0 0", fontSize: 24, lineHeight: "30px" }}>{o.title}</h1>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 12, fontSize: 12 }}>
        {o.criteria.filter((c) => c.state !== "removed").map((c) =>
          c.state === "proposed" ? (
            <button
              key={c.id}
              type="button"
              className="chip proposed"
              style={{ height: 22, color: "var(--text-2)" }}
              title="Proposed criterion: click to accept"
              onClick={() => dispatch({ type: "criterion", projectId: p.id, objectiveId: o.id, criterionId: c.id, op: "accept" })}
            >
              <Icon name="plus" size={12} style={{ color: "var(--text-3)" }} />
              {c.text}
            </button>
          ) : (
            // Accepted criteria are read-only here; the tooltip says how each is judged.
            <span key={c.id} className="chip" style={{ height: 22, color: "var(--text-2)" }} title={`${c.state === "met" ? "Met. " : ""}${c.kind}${c.measure ? `: ${c.measure}` : ""}${c.judge ? `, judged by ${c.judge}` : ""}`}>
              {c.state === "met" ? <Icon name="check" size={12} style={{ color: "var(--passed)" }} /> : <Dot hollow />}
              {c.text}
            </span>
          ),
        )}
        {adding ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (crit.trim()) dispatch({ type: "criterion-add", projectId: p.id, objectiveId: o.id, text: crit.trim() });
              setCrit("");
              setAdding(false);
            }}
          >
            <input className="ip" autoFocus value={crit} onChange={(e) => setCrit(e.target.value)} onBlur={() => !crit && setAdding(false)} placeholder="New criterion" style={{ height: 24, width: 240, fontSize: 12 }} aria-label="New criterion" />
          </form>
        ) : (
          !o.completed && (
            <button type="button" className="chip" style={{ height: 22, background: "transparent", border: "1px dashed var(--line-strong)" }} onClick={() => setAdding(true)}>
              <Icon name="plus" size={12} />
              Criterion
            </button>
          )
        )}
        <span style={{ flex: 1 }} />
        <span title="Accountable">
          <Participant who={{ kind: "person", id: o.accountableId }} size={24} />
        </span>
      </div>
    </header>
  );
}

export function Workbench({ project: p }: { project: Project }) {
  const { route, go } = useRouter();
  const ui = useUI();
  const narrow = useNarrow();
  const [chat, setChat] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const r = route.name === "project" ? route : undefined;
  const isNew = r?.a === "new";
  const o = p.objectives.find((x) => x.id === r?.a) ?? (isNew ? undefined : p.objectives.find((x) => !x.completed) ?? p.objectives[0]);
  const reqStage = (STAGES as string[]).includes(r?.b ?? "") ? (r!.b as Stage) : undefined;
  const view: Stage = o ? (reqStage && STAGES.indexOf(reqStage) <= STAGES.indexOf(o.reached) ? reqStage : o.stage) : "express";

  // 1 to 6 switch stages
  useEffect(() => {
    if (!o) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || e.metaKey || e.ctrlKey || document.querySelector("[aria-modal=true]")) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 6 && STAGES.indexOf(STAGES[n - 1]) <= STAGES.indexOf(o.reached)) go(R.wb(p.id, o.id, STAGES[n - 1]));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [o, p.id, go]);

  if (isNew) return <NewObjective project={p} />;
  if (!o)
    return (
      <Empty icon="wb" title="No objectives yet" action={<button className="btn btn-primary" onClick={() => go(R.wb(p.id, "new"))}>New objective</button>}>
        Describe an outcome and the Workbench drafts the objective, its criteria and a plan for you to approve.
      </Empty>
    );

  const focusComposer = (prefill?: string) => {
    if (narrow) setChat(true);
    window.setTimeout(() => {
      const el = composerRef.current;
      if (!el) return;
      if (prefill) {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
        setter?.call(el, prefill);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
      el.focus();
    }, 30);
  };

  const content =
    view === "express" ? (
      <Express p={p} o={o} />
    ) : view === "plan" ? (
      <Plan p={p} o={o} onEdit={focusComposer} />
    ) : view === "run" ? (
      <Run p={p} o={o} onRedirect={focusComposer} />
    ) : view === "review" ? (
      <Review p={p} o={o} />
    ) : view === "deliver" ? (
      <Deliver p={p} o={o} />
    ) : (
      <Learn p={p} o={o} />
    );

  const channel = <Channel project={p} o={o} composerRef={composerRef} />;

  return (
    <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div className="scroll" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
          <Header p={p} o={o} />
          <StageTrack p={p} o={o} view={view} />
          <div key={`${o.id}-${view}`} className="fade-in" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            {content}
          </div>
        </div>
        {(narrow || !ui.inspector) && (
          <button type="button" className="btn" onClick={() => (narrow ? setChat(true) : ui.setInspector(true))} style={{ position: "absolute", right: 16, bottom: 16, zIndex: 10, boxShadow: "var(--shadow)" }}>
            <Icon name="ask" />
            Conversation
          </button>
        )}
      </div>
      {!narrow && ui.inspector && channel}
      <Drawer open={narrow && chat} onClose={() => setChat(false)} title={`Conversation ${o.code}`} width={400}>
        <div style={{ height: "100%" }}>{channel}</div>
      </Drawer>
    </div>
  );
}
