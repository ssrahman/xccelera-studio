"use client";
/*
 * The Workbench control channel (UX-01): the objective's conversation, an approval dock for this
 * objective, and a composer that steers the work. It is a channel beside the work, not a chat page.
 */
import { useEffect, useRef, useState } from "react";
import { ApprovalCard } from "@/components/ui/cards";
import { Icon } from "@/components/ui/Icon";
import { Menu, MenuItem } from "@/components/ui/overlay";
import { Participant } from "@/components/ui/primitives";
import { personById } from "@/data/people";
import type { Objective, Project, Stage } from "@/data/types";
import { R, useRouter } from "@/lib/router";
import { agentName, useStore } from "@/state/store";

export function Channel({ project: p, o, composerRef }: { project: Project; o: Objective; composerRef: React.RefObject<HTMLTextAreaElement | null> }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const [text, setText] = useState("");
  const [loc, setLoc] = useState("Policy decides");
  const endRef = useRef<HTMLDivElement>(null);
  const dock = state.attention.filter((a) => a.projectId === p.id && a.objectiveId === o.id && a.status === "open" && a.card);
  const people = Array.from(new Set(o.conversation.filter((m) => m.from.kind === "person").map((m) => (m.from as { id: string }).id)));

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [o.conversation.length]);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    dispatch({ type: "message", projectId: p.id, objectiveId: o.id, text: t });
    setText("");
  };

  const openRef = (r: string) => {
    const stage: Stage | undefined = /plan|diff/i.test(r) ? "plan" : /F-\d+/.test(r) ? "review" : /context|draft objective/i.test(r) ? "express" : undefined;
    if (/decision/i.test(r)) go(R.p(p.id, "artifacts", "decisions"));
    else if (stage) go(R.wb(p.id, o.id, stage));
  };

  const suggestions =
    o.stage === "express"
      ? ["Make it cheaper", "Leave out the pricing notes"]
      : o.stage === "plan"
        ? ["Make it cheaper", "Run the next step on my laptop", "Why this order?"]
        : o.stage === "run"
          ? ["What is the status?", "Pause", "Resume"]
          : ["What is left before delivery?"];

  return (
    <aside aria-label="Conversation" style={{ width: 380, flex: "none", borderLeft: "1px solid var(--line)", background: "var(--surface-1)", display: "flex", flexDirection: "column", minHeight: 0, height: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 16px", borderBottom: "1px solid var(--line)" }}>
        <span style={{ fontWeight: 600 }}>Conversation</span>
        <span className="mo" style={{ color: "var(--text-3)" }}>{o.code}</span>
        <span style={{ flex: 1 }} />
        <span style={{ display: "flex", gap: -4 }}>
          {people.map((id) => (
            <Participant key={id} who={{ kind: "person", id }} size={22} />
          ))}
        </span>
      </div>
      <div className="scroll" style={{ flex: 1, padding: "6px 16px 12px" }} aria-live="polite" aria-label="Messages">
        {o.conversation.map((m) => {
          const name = m.from.kind === "workbench" ? "Workbench" : m.from.kind === "person" ? personById(m.from.id).name : agentName(state, m.from);
          return (
            <div key={m.id} className="fade-in" style={{ display: "flex", gap: 10, padding: "12px 0" }}>
              <span style={{ width: 22, display: "flex", justifyContent: "center", flex: "none" }}>
                {m.from.kind === "workbench" ? <Icon name="spark" size={16} style={{ color: "var(--signal-ink)", marginTop: 2 }} /> : <Participant who={m.from} size={22} />}
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                  <span style={{ fontWeight: 600 }}>{name}</span>
                  <span className="mo" style={{ color: "var(--text-3)" }}>{m.at}</span>
                </div>
                <div style={{ marginTop: 4, color: m.from.kind === "person" ? "var(--text)" : "var(--text-2)" }}>{m.text}</div>
                {m.meta && <div className="mo" style={{ color: "var(--text-3)", marginTop: 6, fontSize: 10.5 }}>{m.meta}</div>}
                {m.refs && (
                  <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                    {m.refs.map((r) => (
                      <button key={r} type="button" className="chip" onClick={() => openRef(r)} style={{ color: /^F-/.test(r) ? "var(--critical)" : undefined }}>
                        <Icon name={/plan|diff/i.test(r) ? "branch" : /decision/i.test(r) ? "flag" : /context/i.test(r) ? "art" : "ov"} size={11} />
                        {r}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      {dock.map((a) => (
        <div key={a.id} style={{ margin: "0 12px 10px", border: "1px solid var(--signal-ink)", borderRadius: 10, background: "var(--surface-1)", boxShadow: "0 0 0 3px var(--signal-soft)", maxHeight: "48vh", overflow: "auto" }} className="fade-in">
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderBottom: "1px solid var(--line)" }}>
            <Icon name="lock" size={15} style={{ color: "var(--waiting)" }} />
            <span style={{ fontWeight: 600, flex: 1 }}>Approval needed</span>
            <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{a.card?.expires}</span>
          </div>
          <div style={{ padding: 12 }}>
            <ApprovalCard item={a} compact />
          </div>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        style={{ padding: 12, borderTop: "1px solid var(--line)" }}
      >
        <div style={{ background: "var(--surface-2)", border: "1px solid var(--line-strong)", borderRadius: 8, padding: "10px 10px 8px" }}>
          <label className="lb" htmlFor={`msg-${o.id}`} style={{ display: "block", marginBottom: 4 }}>Message the Workbench</label>
          <textarea
            id={`msg-${o.id}`}
            ref={composerRef}
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Reply, steer the plan, or ask about this objective"
            style={{ width: "100%", border: 0, outline: 0, resize: "none", background: "transparent", color: "var(--text)", font: "13px/1.45 var(--font-sans)" }}
          />
          {!text && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
              {suggestions.map((s) => (
                <button key={s} type="button" className="chip" onClick={() => dispatch({ type: "message", projectId: p.id, objectiveId: o.id, text: s })}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
            {(["@", "#", "/"] as const).map((c) => (
              <button
                key={c}
                type="button"
                className="chip"
                title={c === "@" ? "Mention a person or agent" : c === "#" ? "Reference an object" : "Run a command"}
                onClick={() => {
                  setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}${c}`);
                  composerRef.current?.focus();
                }}
              >
                {c}
              </button>
            ))}
            <Menu
              label="Run location"
              placement="above"
              width={220}
              trigger={(t) => (
                <button type="button" className="chip" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">
                  <Icon name={loc.startsWith("Local") ? "laptop" : "cloud"} size={12} />
                  {loc}
                </button>
              )}
            >
              {(close) => (
                <>
                  {["Policy decides", "Cloud", "Local, my companion"].map((x) => (
                    <MenuItem key={x} icon={x.startsWith("Local") ? "laptop" : x === "Cloud" ? "cloud" : "shield"} onSelect={() => {
                        setLoc(x);
                        close();
                        if (x !== "Policy decides") dispatch({ type: "message", projectId: p.id, objectiveId: o.id, text: x === "Cloud" ? "Keep the next steps in the cloud." : "Run the next step on my laptop." });
                      }}>
                      {x}
                    </MenuItem>
                  ))}
                </>
              )}
            </Menu>
            <span style={{ flex: 1 }} />
            <button type="submit" className="btn btn-primary" aria-label="Send" style={{ width: 30, padding: 0 }} disabled={!text.trim()}>
              <Icon name="up" />
            </button>
          </div>
        </div>
      </form>
    </aside>
  );
}
