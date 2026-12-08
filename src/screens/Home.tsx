"use client";
/* Home: a briefing, not a queue (Phase 3 Section 7.5). */
import { useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Menu, MenuItem } from "@/components/ui/overlay";
import { AgentShape, CapMark, Dot, Kbd, Participant, Progress } from "@/components/ui/primitives";
import { WORKSPACES } from "@/data/people";
import type { AttentionItem, Objective, Project } from "@/data/types";
import { setPendingObjective } from "@/lib/handoff";
import { money } from "@/lib/format";
import { R, useRouter } from "@/lib/router";
import { liveRuns, openAttention, useStore, workspaceProjects } from "@/state/store";
import { useUI } from "@/state/ui";

export const attentionIcon = (a: AttentionItem): { icon: IconName; color: string } =>
  a.kind === "approval" || a.kind === "install"
    ? { icon: "lock", color: "var(--waiting)" }
    : a.kind === "question"
      ? { icon: "flag", color: "var(--running)" }
      : a.kind === "budget"
        ? { icon: "coin", color: "var(--waiting)" }
        : { icon: "tri", color: "var(--critical)" };

const stageTone = (o: Objective) => (o.stage === "run" ? "var(--running)" : o.stage === "review" || o.stage === "plan" ? "var(--waiting)" : o.stage === "deliver" ? "var(--signal-ink)" : "var(--text-3)");

function placeObjective(text: string, projects: Project[]): Project | undefined {
  const words = text.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
  let best: Project | undefined;
  let bestScore = 0;
  for (const p of projects) {
    const hay = `${p.name} ${p.purpose} ${p.objectives.map((o) => o.title).join(" ")}`.toLowerCase();
    const score = words.filter((w) => hay.includes(w)).length;
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return bestScore >= 2 ? best : undefined;
}

export function Home() {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const ui = useUI();
  const [text, setText] = useState("");
  const [target, setTarget] = useState<string>("auto");
  const [loc, setLoc] = useState("Policy decides");
  const [autonomy, setAutonomy] = useState("Collaborator");
  const projects = workspaceProjects(state);
  const ws = WORKSPACES.find((w) => w.id === state.workspaceId)!;
  const att = openAttention(state);
  const runs = liveRuns(state);
  const objectives = projects.flatMap((p) => p.objectives.filter((o) => !o.completed && o.stage !== "express").map((o) => ({ p, o })));
  const delivered = projects.flatMap((p) => p.artifacts.filter((a) => a.status === "accepted").map((a) => ({ p, a }))).slice(0, 4);
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  const start = () => {
    const t = text.trim();
    if (!t) return;
    if (/\?$/.test(t) || /^(what|why|how|who|when|which)\b/i.test(t)) {
      ui.openPalette(`?${t}`);
      return;
    }
    const p = target === "auto" ? placeObjective(t, projects) : target === "new" ? undefined : projects.find((x) => x.id === target);
    if (p) {
      const id = `o${Date.now() % 100000}`;
      dispatch({ type: "objective-create", projectId: p.id, text: t, id });
      dispatch({ type: "toast", toast: { text: target === "auto" ? `Placed in ${p.name}: it matches the project's purpose. Move it from the objective header if that is wrong.` : `Drafted in ${p.name}`, tone: "info" } });
      go(R.wb(p.id, id, "express"));
    } else {
      setPendingObjective(t);
      go(R.newProject());
    }
  };

  const targetLabel = target === "auto" ? "decide for me" : target === "new" ? "new project" : projects.find((p) => p.id === target)?.name;

  return (
    <div className="scroll" style={{ flex: 1 }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "32px 40px 48px" }}>
        <div className="lb">
          {today} · {ws.name} · {projects.length} projects
        </div>
        <h1 className="se" style={{ fontSize: 30, lineHeight: "38px", margin: "10px 0 16px" }}>What outcome are you after?</h1>
        <div className="pn" style={{ padding: "14px 16px 12px", background: "var(--surface-1)" }}>
          <label htmlFor="home-ask" className="sr-only">Describe an outcome, ask about a project, or jump to anything</label>
          <textarea
            id="home-ask"
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                start();
              }
            }}
            placeholder="Describe an outcome, ask about a project, or jump to anything"
            className="se"
            style={{ width: "100%", border: 0, outline: 0, resize: "none", background: "transparent", color: "var(--text)", fontSize: 17, lineHeight: "22px" }}
          />
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
            <Menu
              label="Project"
              trigger={(t) => (
                <button type="button" className="chip" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" style={{ border: "1px solid var(--line)", background: "transparent", height: 24 }}>
                  <Icon name="proj" size={12} />
                  Project: {targetLabel}
                </button>
              )}
            >
              {(close) => (
                <>
                  <MenuItem icon="spark" onSelect={() => (setTarget("auto"), close())}>Decide for me</MenuItem>
                  {projects.map((p) => (
                    <MenuItem key={p.id} icon="proj" onSelect={() => (setTarget(p.id), close())}>{p.name}</MenuItem>
                  ))}
                  <MenuItem icon="plus" onSelect={() => (setTarget("new"), close())}>A new project</MenuItem>
                </>
              )}
            </Menu>
            <Menu
              label="Location"
              trigger={(t) => (
                <button type="button" className="chip" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" style={{ border: "1px solid var(--line)", background: "transparent", height: 24 }}>
                  <Icon name={loc.startsWith("Local") ? "laptop" : "cloud"} size={12} />
                  Location: {loc.toLowerCase()}
                </button>
              )}
            >
              {(close) => (
                <>
                  {["Policy decides", "Cloud sandbox", "Local, on my companion"].map((x) => (
                    <MenuItem key={x} icon={x.startsWith("Local") ? "laptop" : x.startsWith("Cloud") ? "cloud" : "shield"} onSelect={() => (setLoc(x), close())}>{x}</MenuItem>
                  ))}
                </>
              )}
            </Menu>
            <Menu
              label="Autonomy"
              trigger={(t) => (
                <button type="button" className="chip" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" style={{ border: "1px solid var(--line)", background: "transparent", height: 24 }}>
                  <Icon name="shield" size={12} />
                  Autonomy: {autonomy.toLowerCase()}
                </button>
              )}
            >
              {(close) => (
                <>
                  {[
                    ["Ask first", "Every step waits for you"],
                    ["Collaborator", "Agents act; anything external, costly or irreversible asks first"],
                    ["Delegate within policy", "Reversible, internal, low-cost steps proceed"],
                  ].map(([x, d]) => (
                    <MenuItem key={x} icon={autonomy === x ? "check" : "dot"} hint={undefined} title={d} onSelect={() => (setAutonomy(x), close())}>
                      {x}
                    </MenuItem>
                  ))}
                </>
              )}
            </Menu>
            <span style={{ flex: 1 }} />
            <Kbd>Cmd Enter</Kbd>
            <button type="button" className="btn btn-primary" onClick={start} disabled={!text.trim()}>Start</button>
          </div>
        </div>
        <div style={{ marginTop: 10, color: "var(--text-3)", fontSize: 12.5, display: "flex", gap: 8, flexWrap: "wrap" }}>
          Try:
          {["Prepare the pilot launch plan for Northside clinic", "Why did ledger p95 rise last week?", "Write a competitor teardown for ambient scribes"].map((t, i) => (
            <span key={t} style={{ display: "inline-flex", gap: 8 }}>
              {i > 0 && <span>·</span>}
              <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", fontSize: 12.5 }} onClick={() => setText(t)}>
                {t}
              </button>
            </span>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.65fr) minmax(0, 1fr)", gap: 28, marginTop: 36 }} className="stack-sm home-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: 32, minWidth: 0 }}>
            <section aria-labelledby="needs">
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}>
                <h2 id="needs" style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Needs you</h2>
                <span className="mo" style={{ color: "var(--text-3)" }}>{att.length}</span>
                <span style={{ flex: 1 }} />
                <button type="button" className="link" style={{ background: "none", border: 0, cursor: "pointer", color: "var(--text-2)" }} onClick={() => go(R.attention())}>
                  Open My Attention
                </button>
              </div>
              {att.length === 0 ? (
                <div className="pn" style={{ padding: 18, color: "var(--text-2)" }}>Nothing needs you. The next checkpoint is Thursday 09:00 (O-2 usability sessions).</div>
              ) : (
                <div className="pn" style={{ overflow: "hidden" }}>
                  {att.slice(0, 4).map((a, i) => {
                    const ic = attentionIcon(a);
                    return (
                      <button key={a.id} type="button" onClick={() => go(R.attention(a.id))} className="card-row" style={{ width: "100%", display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 16px", border: 0, borderTop: i ? "1px solid var(--line)" : 0, background: "transparent", textAlign: "left", cursor: "pointer" }}>
                        <Icon name={ic.icon} size={15} style={{ color: ic.color, marginTop: 2 }} />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: "block", fontWeight: 500 }}>{a.title}</span>
                          <span style={{ display: "block", fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>
                            {a.kind === "approval" ? "Approve" : a.kind === "question" ? "Answer" : a.kind === "install" ? "Install" : "Review"} · {a.sub}
                          </span>
                        </span>
                        {a.blocks > 0 && <span className="chip" style={{ color: "var(--waiting)", background: "color-mix(in srgb, var(--waiting) 14%, transparent)" }}>Blocks {a.blocks} step{a.blocks === 1 ? "" : "s"}</span>}
                        <span className="mo" style={{ color: "var(--text-3)" }}>{a.age}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section aria-labelledby="active">
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}>
                <h2 id="active" style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Active objectives</h2>
                <span className="mo" style={{ color: "var(--text-3)" }}>{objectives.length}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {objectives.map(({ p, o }) => {
                  const done = o.steps.filter((s) => s.status === "done").length;
                  const met = o.criteria.filter((c) => c.state === "met").length;
                  const spent = o.steps.reduce((n, s) => n + s.spent, 0);
                  return (
                    <button key={`${p.id}-${o.id}`} type="button" onClick={() => go(R.wb(p.id, o.id))} className="pn card-row" style={{ padding: "14px 16px 12px", textAlign: "left", cursor: "pointer", display: "flex", flexDirection: "column", gap: 10 }}>
                      <span className="se" style={{ fontSize: 17, lineHeight: "22px" }}>{o.title}</span>
                      <span style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 12.5, color: "var(--text-2)" }}>
                        <span style={{ display: "inline-flex", gap: 3 }}>
                          {p.capabilities.filter((c) => c.status === "active" && c.capId !== "core").map((c) => (
                            <CapMark key={c.capId} capId={c.capId} />
                          ))}
                        </span>
                        {p.name}
                        <span className="chip" style={{ color: stageTone(o) }}>
                          <Dot tone={o.stage === "run" ? "run" : o.stage === "review" || o.stage === "plan" ? "wait" : "signal"} />
                          {o.status}
                        </span>
                        {met} of {o.criteria.filter((c) => c.state !== "removed").length} criteria met
                        <span style={{ flex: 1 }} />
                        <span className="mo" style={{ color: "var(--text-3)" }}>
                          {money(Math.round(spent))} of {money(o.budget)}
                        </span>
                        <Participant who={{ kind: "person", id: o.accountableId }} size={22} />
                      </span>
                      {o.steps.length > 0 && <Progress value={(done / o.steps.length) * 100} tone={o.stage === "run" ? "run" : "idle"} />}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 32, minWidth: 0 }}>
            <section aria-labelledby="live">
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}>
                <h2 id="live" style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Live now</h2>
                <span className="mo" style={{ color: "var(--text-3)" }}>{runs.length} runs</span>
                <span style={{ flex: 1 }} />
                <button type="button" className="link" style={{ background: "none", border: 0, cursor: "pointer", color: "var(--text-2)" }} onClick={() => go(R.settings("execution"))}>
                  All runs
                </button>
              </div>
              <div className="pn" style={{ padding: "6px 14px 10px" }}>
                {runs.length === 0 && <div style={{ padding: "10px 0", color: "var(--text-3)" }}>Nothing is running. Approved steps start here.</div>}
                {projects.filter((p) => runs.some((r) => r.projectId === p.id)).map((p) => (
                  <div key={p.id}>
                    <div className="lb" style={{ margin: "10px 0 6px" }}>{p.name}</div>
                    {runs.filter((r) => r.projectId === p.id).map((r) => {
                      const ag = state.agents.find((x) => x.id === r.agentId);
                      return (
                        <button key={r.id} type="button" onClick={() => go(R.p(p.id, "activity", r.id))} className="card-row" style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "6px 4px", border: 0, background: "transparent", textAlign: "left", cursor: "pointer", borderRadius: 6 }}>
                          <AgentShape agent={ag} />
                          <span className="truncate1" style={{ flex: 1 }}>
                            {ag?.name} · {r.title}
                          </span>
                          {r.status === "waiting" && <span className="chip" style={{ color: "var(--waiting)" }}>waiting</span>}
                          {r.location.kind === "local" && <span className="chip">{r.location.device}</span>}
                          <Icon name={r.location.kind === "local" ? "laptop" : "cloud"} size={14} style={{ color: "var(--text-3)" }} />
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </section>
            <section aria-labelledby="delivered">
              <h2 id="delivered" style={{ margin: "0 0 10px", fontSize: 15, fontWeight: 600 }}>Delivered recently</h2>
              {delivered.map(({ p, a }) => (
                <button key={a.id} type="button" onClick={() => go(R.p(p.id, "artifacts", a.id))} className="card-row" style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "8px 4px", border: 0, background: "transparent", textAlign: "left", cursor: "pointer", borderRadius: 6 }}>
                  <Icon name="art" size={15} style={{ color: "var(--text-3)" }} />
                  <span className="truncate1" style={{ flex: 1 }}>{a.title}</span>
                  <span className="chip mo" style={{ fontSize: 10.5 }}>{a.type}</span>
                  <CapMark capId={a.capId} />
                </button>
              ))}
            </section>
            <section aria-labelledby="changes">
              <h2 id="changes" style={{ margin: "0 0 10px", fontSize: 15, fontWeight: 600 }}>Changes</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {state.notifications.slice(0, 4).map((n) => (
                  <div key={n.id} style={{ display: "flex", gap: 10, fontSize: 12.5, color: "var(--text-2)" }}>
                    <Icon name={n.text.includes("available") ? "up" : n.text.includes("budget") ? "coin" : n.text.includes("sign in") ? "tri" : "spark"} size={15} style={{ color: n.text.includes("activated") || n.text.includes("installed") ? "var(--signal-ink)" : "var(--waiting)", marginTop: 1 }} />
                    <span>
                      {n.text}{" "}
                      {n.text.includes("2.4 is available") && (
                        <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", fontSize: 12.5 }} onClick={() => go(R.library("catalog", "research"))}>
                          Review
                        </button>
                      )}
                      {n.text.includes("sign in again") && (
                        <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", fontSize: 12.5 }} onClick={() => go(R.p("ledger", "integrations", "linear"))}>
                          Sign in
                        </button>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
