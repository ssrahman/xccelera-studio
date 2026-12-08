"use client";
/*
 * My Attention: the only ranked queue (UX-09). Consequence first, then blocked work, then age.
 * Ranked list on the left, the open item on the right. J and K move; A, E, R, S act on the card.
 */
import { useEffect, useMemo, useState } from "react";
import { ApprovalCard, FindingCard } from "@/components/ui/cards";
import { Icon } from "@/components/ui/Icon";
import { Empty, Kbd, Participant, SimNote } from "@/components/ui/primitives";
import { capById } from "@/data/capabilities";
import { personById } from "@/data/people";
import type { AttentionItem } from "@/data/types";
import { R, useRouter } from "@/lib/router";
import { useNarrow } from "@/lib/useMedia";
import { Drawer } from "@/components/ui/overlay";
import { agentName, openAttention, useStore, workspaceProjects } from "@/state/store";
import { attentionIcon } from "./Home";

type Filter = "all" | "approve" | "answer" | "review" | "notify";
const kindOf = (a: AttentionItem): Filter => (a.kind === "approval" || a.kind === "install" || a.kind === "budget" ? "approve" : a.kind === "question" ? "answer" : "review");

function rankReason(a: AttentionItem) {
  const c = a.reversible === "no" ? "cannot be undone" : a.external ? "external" : a.reversible === "with effort" ? "undoable with effort" : "reversible";
  return `Ranked by consequence (${c}), then ${a.blocks} blocked step${a.blocks === 1 ? "" : "s"}, then age ${a.age}`;
}

function Detail({ item }: { item: AttentionItem }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const p = state.projects.find((x) => x.id === item.projectId)!;
  const o = p.objectives.find((x) => x.id === item.objectiveId);
  const ic = attentionIcon(item);
  const requester = item.requestedBy.kind === "agent" ? state.agents.find((x) => x.id === item.requestedBy.id) : undefined;
  const sponsor = requester ? personById(requester.sponsorId) : undefined;

  return (
    <div className="fade-in" key={item.id} style={{ padding: "22px 30px 40px", display: "flex", flexDirection: "column", gap: 16, maxWidth: 640 }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <Icon name={ic.icon} size={15} style={{ color: ic.color, marginTop: 1 }} />
        <div className="lb" style={{ flex: 1 }}>
          {item.kind} · {p.name}
          {o ? ` · objective ${o.code}` : ""}
          {item.stepId && o ? ` · plan step ${o.steps.find((s) => s.id === item.stepId)?.n ?? ""}` : ""}
        </div>
        {item.card && <span style={{ fontSize: 12, color: "var(--text-3)", maxWidth: 200, textAlign: "right" }}>{item.card.expires}</span>}
      </div>
      <h2 style={{ margin: 0, fontSize: 22, lineHeight: "28px", fontWeight: 600 }}>{item.title}</h2>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-2)", flexWrap: "wrap" }}>
        <Participant who={item.requestedBy} size={20} />
        {item.requestedBy.kind === "agent" ? `${agentName(state, item.requestedBy)} asks, on its own principal` : `${personById(item.requestedBy.id).name} asks`}
        {sponsor && (
          <>
            {" "}· sponsor <Participant who={{ kind: "person", id: sponsor.id }} size={20} /> {sponsor.name}
          </>
        )}
      </div>

      {item.card && <ApprovalCard item={item} />}

      {item.kind === "question" && (
        <QuestionBlock item={item} />
      )}

      {item.kind === "finding" && o && (() => {
        const f = o.findings.find((x) => x.id === item.findingId);
        return f ? (
          <>
            <FindingCard f={f} projectId={p.id} objectiveId={o.id} />
            <button type="button" className="btn btn-quiet" style={{ alignSelf: "flex-start" }} onClick={() => go(R.wb(p.id, o.id, "review"))}>
              Open the review in the Workbench
            </button>
          </>
        ) : null;
      })()}

      {item.kind === "review" && item.options && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {item.title.startsWith("Dispute") && (
            <div className="split-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="pn" style={{ padding: 12, borderLeft: "3px solid var(--critical)" }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                  <Participant who={{ kind: "agent", id: "sc" }} name size={20} />
                </div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Refresh tokens are stored in localStorage in ledger-client. Any injected script can read them. Move them to an httpOnly cookie.</div>
              </div>
              <div className="pn" style={{ padding: 12, borderLeft: "3px solid var(--cap-software)" }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                  <Participant who={{ kind: "agent", id: "dv" }} name size={20} />
                </div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>The client runs in a sandboxed iframe with a strict CSP and no third-party scripts. A cookie breaks the partner embed. The risk is low.</div>
              </div>
            </div>
          )}
          <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Your decision is recorded and labels the critic&apos;s finding, which calibrates it over time (Q11).</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {item.options.map((op, i) => (
              <button key={op} type="button" className={i === 0 ? "btn btn-primary" : "btn"} onClick={() => dispatch({ type: "review-decide", id: item.id, option: i })} disabled={item.status !== "open"}>
                {op}
              </button>
            ))}
          </div>
          {item.status !== "open" && <div role="status" style={{ color: "var(--passed)" }}>Decided: {item.outcome}</div>}
        </div>
      )}

      {item.kind === "install" && <InstallBlock item={item} />}
    </div>
  );
}

function QuestionBlock({ item }: { item: AttentionItem }) {
  const { dispatch } = useStore();
  const [pick, setPick] = useState(1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Two of the six analyst sources are from 2022. The answer changes which sources the scouts keep, and it is recorded as a decision.</div>
      <div role="radiogroup" aria-label="Options" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {item.options?.map((op, i) => (
          <label key={op} className="pn" style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 12px", cursor: "pointer", borderColor: pick === i ? "var(--signal-ink)" : undefined }}>
            <input type="radio" name={`q-${item.id}`} checked={pick === i} onChange={() => setPick(i)} style={{ accentColor: "var(--signal)" }} />
            <span style={{ flex: 1 }}>{op}</span>
            {i === 1 && <span className="chip">Suggested</span>}
          </label>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" className="btn btn-primary" disabled={item.status !== "open"} onClick={() => dispatch({ type: "answer", id: item.id, option: pick })}>
          Answer
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: "approval", id: item.id, decision: "snooze" })}>Snooze</button>
      </div>
      {item.status !== "open" && <div role="status" style={{ color: "var(--passed)" }}>Answered: {item.outcome}</div>}
    </div>
  );
}

function InstallBlock({ item }: { item: AttentionItem }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const req = state.installRequests.find((r) => r.id === item.requestId);
  const admin = state.persona === "tr";
  if (!req) return null;
  const cap = capById(req.capId);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="pn" style={{ padding: 14 }}>
        <div style={{ fontWeight: 600, marginBottom: 4 }}>{cap.name} {cap.latest}</div>
        <div style={{ fontSize: 12.5, color: "var(--text-2)", marginBottom: 10 }}>{cap.summary}</div>
        <div className="lb" style={{ marginBottom: 6 }}>It asks for</div>
        <ul style={{ listStyle: "disc", margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
          {cap.permissions.map((x) => (
            <li key={x.id} style={{ color: x.consequential ? "var(--waiting)" : undefined }}>
              {x.plain} <span className="mo" style={{ color: "var(--text-3)" }}>{x.scope}</span>
            </li>
          ))}
          {cap.egress.map((e) => (
            <li key={e}>
              Network egress to <span className="mo">{e}</span>
            </li>
          ))}
        </ul>
        {req && <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--text-2)" }}>Reason given: “{req.reason}”</div>}
      </div>
      {item.status !== "open" ? (
        <div role="status" style={{ color: "var(--passed)" }}>{item.outcome}</div>
      ) : admin ? (
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "cap-install", capId: cap.id, requestId: req?.id })}>Consent and install</button>
          <button type="button" className="btn" onClick={() => dispatch({ type: "cap-decline", requestId: req?.id ?? "" })}>Decline</button>
          <button type="button" className="btn btn-quiet" onClick={() => go(R.library("catalog", cap.id))}>Open in catalog</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ color: "var(--text-2)" }}>Waiting for Tomás Reyes, workspace admin. Installing consents to these permissions for the whole workspace.</div>
          <SimNote>To try the admin side, switch to Tomás in the account menu under Prototype controls.</SimNote>
        </div>
      )}
    </div>
  );
}

export function Attention() {
  const { state } = useStore();
  const { route, go } = useRouter();
  const { dispatch } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const [showNotify, setShowNotify] = useState(false);
  const all = openAttention(state);
  // keep items decided in this session visible until you move on
  const recent = state.attention.filter((a) => a.status !== "open" && route.name === "attention" && route.itemId === a.id);
  const items = useMemo(() => [...all, ...recent].filter((a) => filter === "all" || kindOf(a) === filter), [all, recent, filter]);
  const selId = route.name === "attention" ? route.itemId : undefined;
  const selected = items.find((a) => a.id === selId) ?? items[0];
  const projectsN = new Set(all.map((a) => a.projectId)).size;
  const lowRisk = all.filter((a) => a.lowRisk);
  const narrow = useNarrow();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || e.metaKey || e.ctrlKey || document.querySelector("[aria-modal=true]")) return;
      const i = items.findIndex((a) => a.id === selected?.id);
      if (e.key === "j" && items[i + 1]) go(R.attention(items[i + 1].id));
      if (e.key === "k" && items[i - 1]) go(R.attention(items[i - 1].id));
      if (e.key === "d" && selected) document.querySelector<HTMLButtonElement>("[aria-haspopup=menu][data-delegate]")?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, selected, go]);

  const count = (f: Filter) => all.filter((a) => kindOf(a) === f).length;
  const notifs = state.notifications.filter((n) => !n.projectId || workspaceProjects(state).some((p) => p.id === n.projectId));

  return (
    <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
      <section aria-label="Queue" style={{ width: 548, maxWidth: "100%", flex: "none", borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", minHeight: 0 }} className="att-list">
        <div style={{ padding: "22px 20px 10px" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>My Attention</h1>
            <span className="mo" style={{ color: "var(--text-3)" }}>
              {all.length} items · {projectsN} projects
            </span>
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap" }} role="group" aria-label="Filter by kind">
            {(
              [
                ["all", `All ${all.length}`, undefined],
                ["approve", `Approve ${count("approve")}`, "lock"],
                ["answer", `Answer ${count("answer")}`, "flag"],
                ["review", `Review ${count("review")}`, "eye"],
              ] as const
            ).map(([f, label, icon]) => (
              <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)} style={{ height: 22, border: "1px solid var(--line)" }}>
                {icon && <Icon name={icon} size={12} />}
                {label}
              </button>
            ))}
            <button type="button" className="chip" aria-pressed={showNotify} onClick={() => setShowNotify(!showNotify)} style={{ height: 22, border: "1px solid var(--line)" }}>
              Notify {notifs.length}
            </button>
          </div>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 10 }}>Ranked by consequence, then by blocked work, then by age.</div>
        </div>
        <div className="scroll" style={{ flex: 1 }} role="listbox" aria-label="Items">
          {items.length === 0 && (
            <Empty icon="check" title="Nothing needs you.">
              The next checkpoint is Thursday 09:00, when the O-2 usability sessions start.
            </Empty>
          )}
          {items.map((a) => {
            const ic = attentionIcon(a);
            const sel = a.id === selected?.id;
            const p = state.projects.find((x) => x.id === a.projectId)!;
            return (
              <div
                key={a.id}
                role="option"
                aria-selected={sel}
                tabIndex={0}
                title={rankReason(a)}
                onClick={() => go(R.attention(a.id))}
                onKeyDown={(e) => e.key === "Enter" && go(R.attention(a.id))}
                style={{ display: "flex", gap: 12, padding: "13px 20px 12px", borderTop: "1px solid var(--line)", background: sel ? "var(--surface-2)" : undefined, boxShadow: sel ? "inset 3px 0 0 var(--signal)" : undefined, cursor: "pointer", opacity: a.status !== "open" ? 0.6 : 1 }}
              >
                <Icon name={ic.icon} size={15} style={{ color: ic.color, marginTop: 2 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>{a.title}</div>
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>{a.status !== "open" ? `${a.outcome ?? a.status}` : a.sub.replace(p.name, p.name)}</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                  {a.lowRisk && a.status === "open" ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch({ type: "approval-batch", ids: [a.id] });
                      }}
                      title="Batch approval: reversible, internal, low-cost items only (UQ-06)"
                    >
                      Approve all {a.batchCount}
                    </button>
                  ) : a.blocks > 0 ? (
                    <span className="chip" style={{ color: "var(--waiting)", background: "color-mix(in srgb, var(--waiting) 14%, transparent)" }}>Blocks {a.blocks} step{a.blocks === 1 ? "" : "s"}</span>
                  ) : null}
                  <span className="mo" style={{ color: "var(--text-3)" }}>{a.age}</span>
                </div>
              </div>
            );
          })}
          {lowRisk.length > 1 && (
            <div style={{ padding: "10px 20px" }}>
              <button type="button" className="btn btn-sm" onClick={() => dispatch({ type: "approval-batch", ids: lowRisk.map((x) => x.id) })}>
                Approve all {lowRisk.length} low-risk batches
              </button>
            </div>
          )}
          <div style={{ borderTop: "1px solid var(--line)" }}>
            <button type="button" onClick={() => setShowNotify(!showNotify)} aria-expanded={showNotify} style={{ display: "flex", gap: 8, alignItems: "center", padding: "12px 20px", width: "100%", border: 0, background: "transparent", color: "var(--text-3)", cursor: "pointer", textAlign: "left", fontSize: 12.5 }}>
              <Icon name={showNotify ? "chev" : "right"} size={13} />
              {notifs.length} notifications: {notifs.slice(0, 2).map((n) => n.text.split(".")[0]).join(", ")}
              {notifs.length > 2 ? `, ${notifs.length - 2} more` : ""}
            </button>
            {showNotify && (
              <ul style={{ listStyle: "disc", margin: 0, padding: "0 20px 14px 42px", display: "flex", flexDirection: "column", gap: 8, fontSize: 12.5, color: "var(--text-2)" }}>
                {notifs.map((n) => (
                  <li key={n.id}>
                    {n.text} <span className="mo" style={{ color: "var(--text-3)" }}>{n.at}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div style={{ borderTop: "1px solid var(--line)", padding: "10px 20px", display: "flex", gap: 14, fontSize: 12, color: "var(--text-3)", flexWrap: "wrap" }}>
          <span><Kbd>J</Kbd> <Kbd>K</Kbd> move</span>
          <span><Kbd>A</Kbd> approve</span>
          <span><Kbd>E</Kbd> with edits</span>
          <span><Kbd>R</Kbd> reject</span>
          <span><Kbd>S</Kbd> snooze</span>
        </div>
      </section>
      <section aria-label="Selected item" className="scroll hide-md" style={{ flex: 1 }}>
        {selected ? <Detail item={selected} /> : <Empty icon="check" title="Nothing needs you." />}
      </section>
      <Drawer open={narrow && !!selId && !!selected} onClose={() => go(R.attention())} title={selected?.title ?? ""} width={560}>
        {selected && <Detail item={selected} />}
      </Drawer>
    </div>
  );
}
