"use client";
/*
 * Universal work (Phase 3 Section 7.12): grouped by objective, one fixed set of core statuses,
 * capability substates under them, no sprints. List, Board and Timeline views, an inspector,
 * filters and quick creation.
 */
import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Dialog, Menu, MenuItem, MenuLabel } from "@/components/ui/overlay";
import { CapMark, Empty, Participant, Segmented } from "@/components/ui/primitives";
import { CAPABILITIES } from "@/data/capabilities";
import { PEOPLE, personById } from "@/data/people";
import type { CoreStatus, ParticipantRef, Project, WorkItem } from "@/data/types";
import { cx } from "@/lib/format";
import { R, useRouter } from "@/lib/router";
import { useNarrow } from "@/lib/useMedia";
import { agentName, coreStatusLabel, useStore } from "@/state/store";
import { useUI } from "@/state/ui";

const COLUMNS: CoreStatus[] = ["draft", "ready", "assigned", "in_progress", "waiting", "in_review", "done"];
const tone = (s: CoreStatus) =>
  s === "done" ? "var(--passed)" : s === "in_progress" ? "var(--running)" : s === "waiting" || s === "in_review" ? "var(--waiting)" : s === "failed" ? "var(--critical)" : "var(--text-3)";

function StatusChip({ w }: { w: WorkItem }) {
  return (
    <span className="chip" style={{ color: tone(w.status), background: `color-mix(in srgb, ${tone(w.status)} 13%, transparent)` }}>
      {coreStatusLabel[w.status]}
      {w.substate ? ` · ${w.substate}` : ""}
    </span>
  );
}

function StatusMark({ s }: { s: CoreStatus }) {
  if (s === "done") return <Icon name="check" size={13} style={{ color: "var(--passed)" }} />;
  if (s === "draft") return <span className="dot" style={{ border: "1.5px dashed var(--text-3)", width: 8, height: 8 }} />;
  if (s === "ready" || s === "assigned") return <span className="dot" style={{ border: "1.5px solid var(--text-3)", width: 8, height: 8 }} />;
  return <span className="dot" style={{ background: tone(s) }} />;
}

function Inspector({ p, w, onClose }: { p: Project; w: WorkItem; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const { go } = useRouter();
  const runs = state.runs.filter((r) => w.runIds.includes(r.id) || r.workItemId === w.id);
  const deps = p.workItems.filter((x) => w.dependsOn.includes(x.id));
  const blockedBy = deps.filter((d) => d.status !== "done");
  const finding = w.sourceRef ? p.objectives.flatMap((o) => o.findings).find((f) => f.id === w.sourceRef) : undefined;
  const set = (patch: Partial<WorkItem>) => dispatch({ type: "work-update", projectId: p.id, itemId: w.id, patch });
  return (
    <aside aria-label={`${w.code} details`} className="scroll" style={{ width: 360, flex: "none", borderLeft: "1px solid var(--line)", background: "var(--surface-1)", display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "16px 18px 14px", borderBottom: "1px solid var(--line)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="lb" style={{ flex: 1 }}>
            {w.code} · {w.type}
          </span>
          <StatusChip w={w} />
          <button type="button" className="ibtn ibtn-sm" aria-label="Close details" onClick={onClose}>
            <Icon name="x" size={12} />
          </button>
        </div>
        <h2 style={{ margin: "8px 0 4px", fontSize: 17, fontWeight: 600 }}>{w.title}</h2>
        <div style={{ fontSize: 12, color: "var(--text-3)" }}>{w.substate ? `Substate ${w.substate}, mapped to core status ${coreStatusLabel[w.status].toLowerCase()}` : `Core status ${coreStatusLabel[w.status].toLowerCase()}`}</div>
      </div>
      <div style={{ padding: "14px 18px", display: "flex", flexDirection: "column", gap: 18 }}>
        <section>
          <div className="lb" style={{ marginBottom: 8 }}>Acceptance criteria</div>
          {w.criteria.length === 0 && <div style={{ color: "var(--text-3)" }}>None yet.</div>}
          {w.criteria.map((c, i) => (
            <label key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "3px 0", cursor: "pointer" }}>
              <input type="checkbox" checked={c.met} onChange={() => set({ criteria: w.criteria.map((x, j) => (j === i ? { ...x, met: !x.met } : x)) })} style={{ accentColor: "var(--signal)", marginTop: 2 }} />
              <span style={{ color: c.met ? undefined : "var(--text-2)" }}>{c.text}</span>
            </label>
          ))}
        </section>
        <section>
          <div className="lb" style={{ marginBottom: 8 }}>From</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {finding && <span className="chip" style={{ color: "var(--critical)" }}>{finding.id} {finding.severity}</span>}
            <span>{finding ? `Finding by ${agentName(state, finding.evaluator)}` : w.source}</span>
          </div>
          {w.objectiveId && (
            <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, marginTop: 6, cursor: "pointer", fontSize: 12.5 }} onClick={() => go(R.wb(p.id, w.objectiveId))}>
              Open the objective in the Workbench
            </button>
          )}
        </section>
        {deps.length > 0 && (
          <section>
            <div className="lb" style={{ marginBottom: 8 }}>Depends on</div>
            {deps.map((d) => (
              <button key={d.id} type="button" onClick={() => go(R.p(p.id, "work", d.id))} className="card-row" style={{ width: "100%", display: "flex", gap: 8, alignItems: "center", padding: "4px 4px", border: 0, background: "transparent", cursor: "pointer", textAlign: "left", borderRadius: 4 }}>
                <StatusMark s={d.status} />
                <span style={{ flex: 1 }}>{d.title}</span>
                <span className="mo" style={{ color: "var(--text-3)" }}>{d.code}</span>
              </button>
            ))}
            {blockedBy.length > 0 && <div style={{ fontSize: 12, color: "var(--waiting)", marginTop: 4 }}>Blocked until {blockedBy.map((d) => d.code).join(", ")} {blockedBy.length === 1 ? "is" : "are"} done.</div>}
          </section>
        )}
        <section>
          <div className="lb" style={{ marginBottom: 8 }}>People and agents</div>
          {w.people.map((x, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
              <Participant who={x.ref} name />
              <span style={{ flex: 1 }} />
              <span style={{ fontSize: 12, color: "var(--text-3)" }}>{x.role}</span>
            </div>
          ))}
        </section>
        <section>
          <div className="lb" style={{ marginBottom: 8 }}>Runs</div>
          {runs.length === 0 && <div style={{ color: "var(--text-3)" }}>No runs yet.</div>}
          {runs.map((r) => (
            <button key={r.id} type="button" onClick={() => go(R.p(p.id, "activity", r.id))} className="pn card-row" style={{ width: "100%", display: "flex", gap: 8, alignItems: "center", padding: "8px 10px", marginBottom: 6, cursor: "pointer", textAlign: "left" }}>
              <Icon name={r.location.kind === "local" ? "laptop" : "cloud"} size={14} style={{ color: "var(--text-3)" }} />
              <span style={{ flex: 1 }}>
                Run {r.id} · {r.status}
              </span>
              <span className="mo" style={{ color: "var(--text-3)" }}>
                {r.minutes} min · ${r.cost.toFixed(2)}
              </span>
            </button>
          ))}
        </section>
        {w.produced.length > 0 && (
          <section>
            <div className="lb" style={{ marginBottom: 8 }}>Produced</div>
            {w.produced.map((id) => {
              const a = p.artifacts.find((x) => x.id === id);
              return a ? (
                <button key={id} type="button" onClick={() => go(R.p(p.id, "artifacts", id))} className="card-row" style={{ width: "100%", display: "flex", gap: 8, alignItems: "center", padding: "4px", border: 0, background: "transparent", cursor: "pointer", textAlign: "left", borderRadius: 4 }}>
                  <Icon name={a.body.kind === "diff" ? "branch" : "art"} size={14} style={{ color: "var(--cap-software)" }} />
                  <span style={{ flex: 1 }}>{a.title}</span>
                  <span className="mo" style={{ color: "var(--text-3)" }}>v{a.version}</span>
                </button>
              ) : null;
            })}
          </section>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {w.status === "in_review" && (
            <button type="button" className="btn btn-primary" onClick={() => set({ status: "done", substate: undefined })}>
              {w.type === "software.change" ? "Approve change" : "Accept"}
            </button>
          )}
          {w.status === "ready" && (
            <button type="button" className="btn btn-primary" onClick={() => set({ status: "assigned" })}>
              Assign
            </button>
          )}
          {w.status === "draft" && (
            <button type="button" className="btn btn-primary" onClick={() => set({ status: "ready" })}>
              Mark ready
            </button>
          )}
          <Menu
            label="Reassign"
            width={240}
            trigger={(t) => (
              <button type="button" className="btn" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">
                Reassign
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuLabel>People</MenuLabel>
                {PEOPLE.map((x) => (
                  <MenuItem key={x.id} icon="user" onSelect={() => (close(), set({ assignee: { kind: "person", id: x.id }, people: [{ ref: { kind: "person", id: x.id }, role: "assignee" }, ...w.people.filter((y) => y.role !== "assignee")] }))}>
                    {x.name}
                  </MenuItem>
                ))}
                <MenuLabel>Agents in this project</MenuLabel>
                {state.agents.filter((a) => p.agentIds.includes(a.id) && a.kind !== "critic" && a.status === "active").map((a) => (
                  <MenuItem key={a.id} icon="agent" onSelect={() => (close(), set({ assignee: { kind: "agent", id: a.id }, people: [{ ref: { kind: "agent", id: a.id }, role: "assignee" }, ...w.people.filter((y) => y.role !== "assignee")] }))}>
                    {a.name}
                  </MenuItem>
                ))}
              </>
            )}
          </Menu>
          {w.assignee?.kind === "agent" && w.status !== "done" && (
            <button type="button" className="btn btn-quiet" onClick={() => set({ assignee: { kind: "person", id: state.persona }, status: "in_progress", people: [{ ref: { kind: "person", id: state.persona }, role: "assignee" }, ...w.people] })}>
              Take over
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}

export function Work({ project: p }: { project: Project }) {
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const ui = useUI();
  const narrow = useNarrow();
  const [view, setView] = useState<"list" | "board" | "timeline">("list");
  const [assignee, setAssignee] = useState<string>("anyone");
  const [type, setType] = useState<string>("all");
  const [where, setWhere] = useState<string>("any");
  const [showClosed, setShowClosed] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ title: "", objectiveId: p.objectives.find((o) => !o.completed)?.id ?? "", assignee: "me" });
  const sel = route.name === "project" ? route.a : undefined;
  const selected = p.workItems.find((w) => w.id === sel);

  const types = Array.from(new Set(p.workItems.map((w) => w.type)));
  const items = useMemo(
    () =>
      p.workItems.filter(
        (w) =>
          (showClosed || (w.status !== "cancelled" && w.status !== "failed")) &&
          (assignee === "anyone" || (assignee === "me" ? w.assignee?.kind === "person" && w.assignee.id === state.persona : assignee === "agents" ? w.assignee?.kind === "agent" : w.assignee?.id === assignee)) &&
          (type === "all" || w.type === type) &&
          (where === "any" || w.location === where),
      ),
    [p.workItems, assignee, type, where, showClosed, state.persona],
  );
  const open = p.workItems.filter((w) => !["done", "cancelled", "failed"].includes(w.status)).length;
  const needYou = p.workItems.filter((w) => w.assignee?.kind === "person" && w.assignee.id === state.persona && !["done", "cancelled"].includes(w.status)).length;
  const groups = [
    ...p.objectives.map((o) => ({ id: o.id, title: o.title, code: o.code, meta: o.planVersions.length ? `plan v${o.planVersions.at(-1)!.version}` : o.stage === "express" ? "draft" : o.status, items: items.filter((w) => w.objectiveId === o.id), serif: true })),
    { id: "none", title: "Not linked to an objective", code: "", meta: "from workflows and people", items: items.filter((w) => !w.objectiveId), serif: false },
  ].filter((g) => g.items.length);
  const closedN = p.workItems.filter((w) => w.status === "cancelled" || w.status === "failed").length;
  const assigneeLabel = assignee === "anyone" ? "anyone" : assignee === "me" ? "me" : assignee === "agents" ? "agents" : personById(assignee).name;

  const create = () => {
    if (!draft.title.trim()) return;
    const n = 150 + p.workItems.length;
    const who: ParticipantRef | null = draft.assignee === "me" ? { kind: "person", id: state.persona } : draft.assignee === "none" ? null : { kind: "agent", id: draft.assignee };
    dispatch({
      type: "work-create",
      projectId: p.id,
      item: { id: `w${n}`, code: `W-${n}`, title: draft.title.trim(), objectiveId: draft.objectiveId || undefined, status: who ? "assigned" : "ready", assignee: who, type: "core.task", capId: "core", location: "none", cost: "n/a", criteria: [], source: personById(state.persona).name, dependsOn: [], runIds: [], produced: [], people: who ? [{ ref: who, role: "assignee" }] : [] },
    });
    setCreating(false);
    setDraft({ ...draft, title: "" });
    go(R.p(p.id, "work", `w${n}`));
  };

  const row = (w: WorkItem) => (
    <tr key={w.id} aria-selected={w.id === sel} onClick={() => go(R.p(p.id, "work", w.id))} style={{ cursor: "pointer", opacity: w.status === "draft" ? 0.75 : 1 }}>
      <td>
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <StatusMark s={w.status} />
          <span style={{ color: w.status === "draft" ? "var(--text-2)" : undefined }}>{w.title}</span>
        </span>
      </td>
      <td>
        <StatusChip w={w} />
      </td>
      <td>
        <Participant who={w.assignee} />
      </td>
      <td>
        <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
          <CapMark capId={w.capId} size={7} />
          {w.type}
        </span>
      </td>
      <td style={{ color: "var(--text-3)" }}>{w.location === "none" ? "none" : <Icon name={w.location === "local" ? "laptop" : "cloud"} size={14} />}</td>
      <td className="mo" style={{ textAlign: "right" }}>{w.cost}</td>
    </tr>
  );

  return (
    <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
      <div className="scroll" style={{ flex: 1, minWidth: 0 }}>
        <div style={{ padding: "20px 24px 12px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>Work</h1>
          <span className="mo" style={{ color: "var(--text-3)" }}>
            {open} open · {needYou} need you
          </span>
          <span style={{ flex: 1 }} />
          <Segmented label="View" value={view} onChange={setView} options={[{ id: "list", label: "List" }, { id: "board", label: "Board" }, { id: "timeline", label: "Timeline" }]} />
          <button type="button" className="btn" onClick={() => setCreating(true)}>
            <Icon name="plus" />
            Work item
          </button>
        </div>
        <div style={{ padding: "0 24px 8px", display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <span className="chip" style={{ background: "var(--text)", color: "var(--ground)" }}>
            <Icon name="filter" size={12} />
            Group by objective
          </span>
          <Menu
            label="Assignee"
            trigger={(t) => (
              <button type="button" className="chip" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" aria-pressed={assignee !== "anyone"}>
                Assignee: {assigneeLabel}
              </button>
            )}
          >
            {(close) => (
              <>
                {[["anyone", "Anyone"], ["me", "Me"], ["agents", "Agents"], ...PEOPLE.filter((x) => x.id !== state.persona).map((x) => [x.id, x.name])].map(([id, label]) => (
                  <MenuItem key={id} icon={assignee === id ? "check" : "dot"} onSelect={() => (setAssignee(id), close())}>{label}</MenuItem>
                ))}
              </>
            )}
          </Menu>
          <Menu
            label="Type"
            width={260}
            trigger={(t) => (
              <button type="button" className="chip" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" aria-pressed={type !== "all"}>
                Type: {type === "all" ? `all ${types.length}` : type}
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuItem icon={type === "all" ? "check" : "dot"} onSelect={() => (setType("all"), close())}>All types</MenuItem>
                {types.map((t) => (
                  <MenuItem key={t} icon={type === t ? "check" : "dot"} onSelect={() => (setType(t), close())}>{t}</MenuItem>
                ))}
              </>
            )}
          </Menu>
          <Menu
            label="Location"
            trigger={(t) => (
              <button type="button" className="chip" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" aria-pressed={where !== "any"}>
                Location: {where}
              </button>
            )}
          >
            {(close) => (
              <>
                {["any", "cloud", "local", "none"].map((x) => (
                  <MenuItem key={x} icon={where === x ? "check" : "dot"} onSelect={() => (setWhere(x), close())}>{x}</MenuItem>
                ))}
              </>
            )}
          </Menu>
          <button type="button" className="chip" aria-pressed={showClosed} onClick={() => setShowClosed(!showClosed)} style={{ border: "1px dashed var(--line-strong)", background: "transparent" }}>
            {showClosed ? "Hide" : "Show"} cancelled and failed ({closedN})
          </button>
          {(assignee !== "anyone" || type !== "all" || where !== "any") && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => (setAssignee("anyone"), setType("all"), setWhere("any"))}>
              Clear filters
            </button>
          )}
        </div>
        <div style={{ padding: "0 24px 8px", fontSize: 12, color: "var(--text-3)" }}>Statuses are the core set. Capabilities add substates under them.</div>

        <div style={{ padding: "4px 24px 32px" }}>
          {items.length === 0 && (
            <Empty icon="work" title="No work matches these filters" action={<button className="btn" onClick={() => (setAssignee("anyone"), setType("all"), setWhere("any"))}>Clear filters</button>} />
          )}
          {view === "list" &&
            groups.map((g) => (
              <section key={g.id} className="pn" style={{ marginBottom: 12, overflow: "hidden" }}>
                <button type="button" aria-expanded={!collapsed[g.id]} onClick={() => setCollapsed({ ...collapsed, [g.id]: !collapsed[g.id] })} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", border: 0, background: "var(--surface-1)", textAlign: "left", cursor: "pointer" }}>
                  <Icon name={collapsed[g.id] ? "right" : "chev"} size={13} style={{ color: "var(--text-3)" }} />
                  <span className={g.serif ? "se" : undefined} style={{ fontSize: g.serif ? 16 : 13.5 }}>{g.title}</span>
                  {g.code && <span className="mo" style={{ color: "var(--text-3)" }}>{g.code}</span>}
                  <span style={{ flex: 1 }} />
                  <span className="mo" style={{ color: "var(--text-3)" }}>
                    {g.items.length} items · {g.meta}
                  </span>
                </button>
                {!collapsed[g.id] && (
                  <div style={{ overflowX: "auto" }}>
                    <table className="tb">
                      <thead>
                        <tr>
                          <th>Work item</th>
                          <th>Status</th>
                          <th>Assignee</th>
                          <th>Type</th>
                          <th>Where</th>
                          <th style={{ textAlign: "right" }}>Cost</th>
                        </tr>
                      </thead>
                      <tbody>{g.items.map(row)}</tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}
          {view === "board" && (
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${COLUMNS.length}, minmax(170px, 1fr))`, gap: 10, overflowX: "auto" }}>
              {COLUMNS.map((c) => {
                const col = items.filter((w) => w.status === c);
                return (
                  <section
                    key={c}
                    aria-label={coreStatusLabel[c]}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const id = e.dataTransfer.getData("text/plain");
                      if (id) dispatch({ type: "work-update", projectId: p.id, itemId: id, patch: { status: c, substate: undefined } });
                    }}
                    style={{ background: "var(--surface-1)", border: "1px solid var(--line)", borderRadius: 8, padding: 8, minHeight: 200 }}
                  >
                    <div style={{ display: "flex", gap: 6, alignItems: "center", padding: "2px 4px 8px" }}>
                      <StatusMark s={c} />
                      <span style={{ fontWeight: 500 }}>{coreStatusLabel[c]}</span>
                      <span className="mo" style={{ color: "var(--text-3)" }}>{col.length}</span>
                    </div>
                    {col.map((w) => (
                      <div
                        key={w.id}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", w.id)}
                        onClick={() => go(R.p(p.id, "work", w.id))}
                        onKeyDown={(e) => e.key === "Enter" && go(R.p(p.id, "work", w.id))}
                        tabIndex={0}
                        role="button"
                        className={cx("pn card-row", w.status === "draft" && "proposed")}
                        style={{ padding: 10, marginBottom: 6, cursor: "grab", background: "var(--surface-2)", outline: w.id === sel ? "1.5px solid var(--signal)" : undefined }}
                      >
                        <div style={{ fontSize: 12.5 }}>{w.title}</div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
                          <CapMark capId={w.capId} size={7} />
                          <span className="mo" style={{ fontSize: 10, color: "var(--text-3)", flex: 1 }}>{w.code}</span>
                          {w.substate && <span style={{ fontSize: 10.5, color: tone(w.status) }}>{w.substate}</span>}
                          <Participant who={w.assignee} size={18} />
                        </div>
                      </div>
                    ))}
                  </section>
                );
              })}
            </div>
          )}
          {view === "board" && <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 10 }}>Board columns are the fixed core statuses. Drag a card to change its status. Cancelled and failed collapse into the filter above. No sprints and no story points.</div>}
          {view === "timeline" && (
            <section className="pn" style={{ padding: 14 }}>
              {groups.map((g) => (
                <div key={g.id} style={{ marginBottom: 14 }}>
                  <div className={g.serif ? "se" : undefined} style={{ fontSize: g.serif ? 15 : 13, marginBottom: 6 }}>{g.title}</div>
                  {g.items.map((w, i) => {
                    const start = Math.max(0, i * 6 + w.dependsOn.length * 8);
                    const len = w.status === "done" ? 18 : w.status === "draft" ? 14 : 24;
                    return (
                      <button key={w.id} type="button" onClick={() => go(R.p(p.id, "work", w.id))} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", border: 0, background: "transparent", padding: "3px 0", cursor: "pointer", textAlign: "left" }}>
                        <span className="truncate1" style={{ width: 220, fontSize: 12.5 }}>{w.title}</span>
                        <span style={{ flex: 1, position: "relative", height: 14 }}>
                          <span className={w.status === "draft" ? "proposed" : undefined} style={{ position: "absolute", left: `${start}%`, width: `${len}%`, top: 2, height: 10, borderRadius: 3, background: w.status === "draft" ? "transparent" : tone(w.status), opacity: 0.85 }} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
              <div style={{ fontSize: 12, color: "var(--text-3)" }}>Bars follow plan order and dependencies, not dates you have to maintain.</div>
            </section>
          )}
          {view === "list" && (
            <div className="pn" style={{ padding: "12px 14px", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span className="lb">Board columns are fixed</span>
              {COLUMNS.map((c) => (
                <span key={c} className="chip" style={{ color: tone(c) }}>{coreStatusLabel[c]}</span>
              ))}
              <span style={{ width: "100%", fontSize: 12, color: "var(--text-3)" }}>Cancelled and failed collapse into a filter. No sprints, no story points: work is grouped by objective and ordered by plan.</span>
            </div>
          )}
        </div>
      </div>
      {selected && !narrow && ui.inspector && <Inspector p={p} w={selected} onClose={() => go(R.p(p.id, "work"))} />}
      {selected && narrow && (
        <Dialog open onClose={() => go(R.p(p.id, "work"))} title={selected.title} eyebrow={selected.code} width={420}>
          <Inspector p={p} w={selected} onClose={() => go(R.p(p.id, "work"))} />
        </Dialog>
      )}
      <Dialog
        open={creating}
        onClose={() => setCreating(false)}
        title="New work item"
        eyebrow={p.name}
        footer={
          <>
            <button type="button" className="btn btn-quiet" onClick={() => setCreating(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={!draft.title.trim()} onClick={create}>Create</button>
          </>
        }
      >
        <form onSubmit={(e) => (e.preventDefault(), create())} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label>
            <span className="lb" style={{ display: "block", marginBottom: 6 }}>Title</span>
            <input className="ip" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="What needs doing" />
          </label>
          <label>
            <span className="lb" style={{ display: "block", marginBottom: 6 }}>Objective</span>
            <select className="ip" value={draft.objectiveId} onChange={(e) => setDraft({ ...draft, objectiveId: e.target.value })}>
              {p.objectives.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code} {o.title}
                </option>
              ))}
              <option value="">Not linked to an objective</option>
            </select>
          </label>
          <label>
            <span className="lb" style={{ display: "block", marginBottom: 6 }}>Assignee</span>
            <select className="ip" value={draft.assignee} onChange={(e) => setDraft({ ...draft, assignee: e.target.value })}>
              <option value="me">Me</option>
              <option value="none">Unassigned</option>
              {state.agents.filter((a) => p.agentIds.includes(a.id) && a.kind !== "critic").map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} (agent)
                </option>
              ))}
            </select>
          </label>
          <div style={{ fontSize: 12, color: "var(--text-3)" }}>Work types from {CAPABILITIES.filter((c) => p.capabilities.some((x) => x.capId === c.id && x.status === "active")).map((c) => c.short).join(", ")} are created by plans; this creates a core task.</div>
        </form>
      </Dialog>
    </div>
  );
}
