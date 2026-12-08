"use client";
/*
 * Ask or jump (UX-05, Phase 3 Section 8.3). One field: type to jump, start an objective, run a
 * command, or ask a question. Prefixes narrow it: > commands, @ people and agents, # objects,
 * / go to, ? ask. The scope chip limits results to the current project.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { capById } from "@/data/capabilities";
import { PEOPLE } from "@/data/people";
import { setPendingObjective } from "@/lib/handoff";
import { capSlug, resolveNav } from "@/lib/nav";
import { R, useRouter, type Route } from "@/lib/router";
import { openAttention, useStore, workspaceProjects } from "@/state/store";
import { useUI } from "@/state/ui";
import { Icon, type IconName } from "../ui/Icon";
import { AgentShape, CapMark, Kbd, PersonAvatar } from "../ui/primitives";

type Group = "Start an objective" | "Ask" | "Go to" | "Do" | "People and agents" | "Objects" | "Recent";
interface Item {
  id: string;
  group: Group;
  label: string;
  sub?: string;
  icon?: IconName;
  lead?: React.ReactNode;
  keywords?: string;
  run: () => void;
}

const ORDER: Group[] = ["Start an objective", "Ask", "Recent", "Go to", "Objects", "People and agents", "Do"];

export function CommandPalette() {
  const ui = useUI();
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const projectId = route.name === "project" ? route.projectId : undefined;
  const [scoped, setScoped] = useState(true);
  const [answer, setAnswer] = useState<null | { q: string; lines: { text: string; to?: Route }[] }>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ui.palette) {
      setQ(ui.paletteSeed);
      setSel(0);
      setAnswer(null);
      setScoped(true);
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [ui.palette, ui.paletteSeed]);

  const project = projectId ? state.projects.find((p) => p.id === projectId) : undefined;
  const inScope = project && scoped ? [project] : workspaceProjects(state);

  const prefix = q[0] && ">@#/?".includes(q[0]) ? q[0] : "";
  const text = (prefix ? q.slice(1) : q).trim();

  const close = () => ui.closePalette();
  const nav = (r: Route | string, label?: string) => {
    close();
    go(r);
    if (label) dispatch({ type: "recent", label, route: typeof r === "string" ? r : "" });
  };

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const ws = workspaceProjects(state);
    // Go to
    const goto: [string, Route, IconName, string?][] = [
      ["Home", R.home(), "home"],
      ["My Attention", R.attention(), "attn", `${openAttention(state).length} waiting`],
      ["All projects", R.projects(), "proj"],
      ["New project", R.newProject(), "plus"],
      ["Capability catalog", R.library("catalog"), "cap"],
      ["Agent library", R.library("agents"), "agent"],
      ["Settings: Profile and preferences", R.settings("profile"), "user"],
      ["Settings: Execution environments", R.settings("execution"), "cloud"],
      ["Settings: Notifications", R.settings("notifications"), "bell"],
    ];
    goto.forEach(([label, r, icon, sub]) => out.push({ id: `g-${label}`, group: "Go to", label, icon, sub, run: () => nav(r) }));
    for (const p of ws) out.push({ id: `p-${p.id}`, group: "Go to", label: p.name, sub: "Project", icon: "proj", run: () => nav(R.p(p.id), p.name) });
    for (const p of inScope) {
      const surfaces: [string, Route, IconName][] = [
        ["Workbench", R.wb(p.id), "wb"],
        ["Work", R.p(p.id, "work"), "work"],
        ["Artifacts", R.p(p.id, "artifacts"), "art"],
        ["Activity", R.p(p.id, "activity"), "act"],
        ["Agents", R.p(p.id, "agents"), "agent"],
        ["Automations", R.p(p.id, "automations"), "auto"],
        ["Integrations", R.p(p.id, "integrations"), "plug"],
        ["Capabilities", R.p(p.id, "capabilities"), "cap"],
        ["Team and budget", R.p(p.id, "team"), "team"],
      ];
      surfaces.forEach(([label, r, icon]) => out.push({ id: `s-${p.id}-${label}`, group: "Go to", label, sub: p.name, icon, run: () => nav(r) }));
      for (const g of resolveNav(p)) {
        for (const e of [...g.entries, ...g.overflow]) out.push({ id: `v-${p.id}-${g.capId}-${e.id}`, group: "Go to", label: e.label, sub: `${g.name} · ${p.name}`, lead: <CapMark capId={g.capId} />, run: () => nav(R.view(p.id, capSlug(g.capId), e.id), e.label) });
        for (const h of g.hidden.filter((x) => x.reason === "you hid it")) out.push({ id: `vh-${p.id}-${h.id}`, group: "Go to", label: h.label, sub: `${g.name} · hidden from your menu`, lead: <CapMark capId={g.capId} />, run: () => nav(R.view(p.id, capSlug(g.capId), h.id)) });
      }
      // objects
      for (const o of p.objectives) out.push({ id: `o-${p.id}-${o.id}`, group: "Objects", label: `${o.code} ${o.title}`, sub: `Objective · ${o.status} · ${p.name}`, icon: "flag", keywords: "objective", run: () => nav(R.wb(p.id, o.id), o.title) });
      for (const w of p.workItems) out.push({ id: `w-${p.id}-${w.id}`, group: "Objects", label: `${w.code} ${w.title}`, sub: `Work item · ${p.name}`, icon: "work", keywords: "work", run: () => nav(R.p(p.id, "work", w.id), w.title) });
      for (const a of p.artifacts) out.push({ id: `a-${p.id}-${a.id}`, group: "Objects", label: a.title, sub: `${a.type} v${a.version} · ${p.name}`, lead: <CapMark capId={a.capId} />, keywords: "artifact", run: () => nav(R.p(p.id, "artifacts", a.id), a.title) });
      for (const d of p.decisions) out.push({ id: `d-${p.id}-${d.id}`, group: "Objects", label: `${d.id} ${d.text}`, sub: `Decision · ${p.name}`, icon: "check", keywords: "decision", run: () => nav(R.p(p.id, "artifacts", "decisions")) });
    }
    // people and agents
    for (const person of PEOPLE) out.push({ id: `pp-${person.id}`, group: "People and agents", label: person.name, sub: person.role, lead: <PersonAvatar id={person.id} size={18} />, run: () => nav(project ? R.p(project.id, "team") : R.settings("workspace")) });
    for (const a of state.agents.filter((x) => !project || !scoped || project.agentIds.includes(x.id) || x.capId === "workspace")) out.push({ id: `ag-${a.id}`, group: "People and agents", label: a.name, sub: `${a.kind === "critic" ? "Critic" : a.kind === "team" ? "Agent team" : "Agent"} · ${a.capId === "workspace" ? "workspace" : capById(a.capId).short}`, lead: <AgentShape agent={a} size={18} />, run: () => nav(project && project.agentIds.includes(a.id) ? R.p(project.id, "agents", a.id) : R.library("agents", a.id)) });
    // commands
    const cmds: [string, IconName, () => void, string?][] = [
      [`Switch to ${state.theme === "dark" ? "light" : "dark"} theme`, state.theme === "dark" ? "sun" : "moon", () => (dispatch({ type: "theme", theme: state.theme === "dark" ? "light" : "dark" }), close())],
      ["Show keyboard shortcuts", "kbd", () => (close(), ui.setShortcuts(true)), "?"],
      ["Triage My Attention", "attn", () => nav(R.attention())],
      ["Create an agent from a description", "agent", () => nav(project ? R.p(project.id, "agents", "new") : R.library("agents", "new"))],
      [project ? "Add a capability to this project" : "Browse capabilities", "cap", () => nav(project ? R.p(project.id, "capabilities", "catalog") : R.library("catalog"))],
      ["Connect or bind a resource", "plug", () => nav(project ? R.p(project.id, "integrations") : R.settings("workspace"))],
      [state.simSpeed === 0 ? "Resume simulated agents" : "Pause simulated agents", "pause", () => (dispatch({ type: "sim-speed", speed: state.simSpeed === 0 ? 1 : 0 }), close())],
      [`Switch to ${state.workspaceId === "product" ? "Strategy" : "Product"} workspace`, "building", () => (dispatch({ type: "workspace", id: state.workspaceId === "product" ? "strategy" : "product" }), nav(R.home()))],
      ["Reset sample data", "refresh", () => (dispatch({ type: "reset" }), nav(R.home()))],
    ];
    cmds.forEach(([label, icon, run, hint]) => out.push({ id: `c-${label}`, group: "Do", label, icon, run, sub: hint }));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, project?.id, scoped]);

  const results = useMemo(() => {
    const toks = text.toLowerCase().split(/\s+/).filter(Boolean);
    const allowed: Group[] | null = prefix === ">" ? ["Do"] : prefix === "@" ? ["People and agents"] : prefix === "#" ? ["Objects"] : prefix === "/" ? ["Go to"] : null;
    let list: Item[] = [];
    if (prefix === "?") {
      list.push({ id: "ask", group: "Ask", label: text ? `Ask: ${text}` : "Type a question about your work", icon: "ask", run: () => text && setAnswer(ask(text)) });
    } else if (!toks.length) {
      list = [
        ...state.recent.slice(0, 4).map((r, i) => ({ id: `r${i}`, group: "Recent" as Group, label: r.label, icon: "history" as IconName, run: () => nav(r.route) })),
        ...items.filter((x) => x.group === "Go to").slice(0, 6),
        ...items.filter((x) => x.group === "Do").slice(0, 4),
      ];
    } else {
      list = items.filter((x) => (!allowed || allowed.includes(x.group)) && toks.every((t) => `${x.label} ${x.sub ?? ""} ${x.keywords ?? ""}`.toLowerCase().includes(t)));
      list = list.slice(0, 40);
      if (!prefix && toks.length >= 3) {
        list.unshift({
          id: "start",
          group: "Start an objective",
          label: `Start an objective: “${text}”`,
          sub: project ? `in ${project.name}` : "in a new project",
          icon: "spark",
          run: () => {
            if (project) {
              const id = `o${Date.now() % 100000}`;
              dispatch({ type: "objective-create", projectId: project.id, text, id });
              nav(R.wb(project.id, id, "express"));
            } else {
              setPendingObjective(text);
              nav(R.newProject());
            }
          },
        });
      }
      if (!prefix && /^(what|why|how|who|when|which|is|are|do|does)\b|\?$/.test(text.toLowerCase())) list.splice(list[0]?.id === "start" ? 1 : 0, 0, { id: "ask", group: "Ask", label: `Ask: ${text}`, icon: "ask", run: () => setAnswer(ask(text)) });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, text, prefix, state.recent]);

  function ask(question: string): { q: string; lines: { text: string; to?: Route }[] } {
    const att = openAttention(state).filter((a) => !project || !scoped || a.projectId === project.id);
    const lines: { text: string; to?: Route }[] = [];
    const ql = question.toLowerCase();
    if (/block|wait|attention|approve|need/.test(ql)) {
      lines.push({ text: `${att.length} item${att.length === 1 ? "" : "s"} wait for you${project && scoped ? ` in ${project.name}` : ""}, ${att.filter((a) => a.blocks > 0).length} of them block work.` });
      att.slice(0, 3).forEach((a) => lines.push({ text: `${a.title} (${a.sub})`, to: R.attention(a.id) }));
    } else if (/cost|spend|budget|money/.test(ql)) {
      for (const p of inScope) lines.push({ text: `${p.name}: $${p.budget.spent.toLocaleString()} spent and $${p.budget.reserved} reserved of $${p.budget.limit.toLocaleString()}.`, to: R.p(p.id, "team", "budgets") });
    } else if (/run|running|agent|doing/.test(ql)) {
      const runs = state.runs.filter((r) => (r.status === "running" || r.status === "waiting") && inScope.some((p) => p.id === r.projectId));
      lines.push({ text: `${runs.length} runs are live.` });
      runs.slice(0, 4).forEach((r) => lines.push({ text: `${r.title}: ${r.stepLabel}`, to: R.p(r.projectId, "activity", r.id) }));
    } else {
      for (const p of inScope.slice(0, 3)) {
        const o = p.objectives.find((x) => !x.completed);
        if (o) lines.push({ text: `${p.name}: ${o.code} ${o.title}, ${o.status}.`, to: R.wb(p.id, o.id) });
      }
    }
    return { q: question, lines };
  }

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  if (!ui.palette) return null;

  const grouped = ORDER.map((g) => ({ g, list: results.filter((r) => r.group === g) })).filter((x) => x.list.length);
  const flat = grouped.flatMap((x) => x.list);

  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--scrim)", zIndex: 95, display: "flex", justifyContent: "center", alignItems: "flex-start", paddingTop: "12vh" }} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ask or jump"
        className="fade-in"
        style={{ width: "min(640px, calc(100vw - 24px))", background: "var(--surface-1)", border: "1px solid var(--line-strong)", borderRadius: 12, boxShadow: "var(--shadow)", overflow: "hidden", display: "flex", flexDirection: "column", maxHeight: "70vh" }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            if (answer) setAnswer(null);
            else close();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setSel((s) => Math.min(flat.length - 1, s + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSel((s) => Math.max(0, s - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            flat[sel]?.run();
          } else if (e.key === "Tab" && project) {
            e.preventDefault();
            setScoped((v) => !v);
          }
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderBottom: "1px solid var(--line)" }}>
          <Icon name="search" style={{ color: "var(--text-3)" }} />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
              setAnswer(null);
            }}
            placeholder="Ask, jump, or describe an objective"
            aria-label="Ask or jump"
            aria-controls="palette-list"
            aria-activedescendant={flat[sel] ? `pi-${flat[sel].id}` : undefined}
            role="combobox"
            aria-expanded="true"
            style={{ flex: 1, background: "transparent", border: 0, outline: 0, color: "var(--text)", font: "15px var(--font-sans)" }}
          />
          {project && (
            <button type="button" className="chip" aria-pressed={scoped} onClick={() => setScoped(!scoped)} title="Tab switches scope">
              {scoped ? `In ${project.name}` : "Whole workspace"}
            </button>
          )}
        </div>
        {answer ? (
          <div style={{ padding: 16 }} aria-live="polite">
            <div className="lb">Answer</div>
            <div className="se" style={{ fontSize: 16, margin: "4px 0 10px" }}>{answer.q}</div>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
              {answer.lines.map((l, i) => (
                <li key={i}>
                  {l.to ? (
                    <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer", textAlign: "left" }} onClick={() => nav(l.to!)}>
                      {l.text}
                    </button>
                  ) : (
                    l.text
                  )}
                </li>
              ))}
            </ul>
            <div className="mo" style={{ marginTop: 14, color: "var(--text-3)", fontSize: 10.5 }}>Simulated: answered from the prototype&apos;s sample data, no model call. Esc to go back.</div>
          </div>
        ) : (
          <div id="palette-list" ref={listRef} role="listbox" aria-label="Results" className="scroll" style={{ padding: 6 }}>
            {grouped.map(({ g, list }) => (
              <div key={g} role="group" aria-label={g}>
                <div className="lb" style={{ padding: "8px 8px 4px" }}>{g}</div>
                {list.map((it) => {
                  const idx = flat.indexOf(it);
                  return (
                    <div
                      key={it.id}
                      id={`pi-${it.id}`}
                      role="option"
                      aria-selected={idx === sel}
                      data-idx={idx}
                      onMouseMove={() => setSel(idx)}
                      onClick={() => it.run()}
                      className="ni"
                      style={{ minHeight: 34, background: idx === sel ? "var(--surface-3)" : undefined, color: idx === sel ? "var(--text)" : undefined }}
                    >
                      {it.lead ?? (it.icon ? <Icon name={it.icon} /> : null)}
                      <span className="truncate1" style={{ flex: 1 }}>{it.label}</span>
                      {it.sub && <span className="truncate1" style={{ fontSize: 11.5, color: "var(--text-3)", maxWidth: 220 }}>{it.sub}</span>}
                    </div>
                  );
                })}
              </div>
            ))}
            {!flat.length && <div style={{ padding: 20, color: "var(--text-3)", textAlign: "center" }}>Nothing matches. Type three or more words to start an objective, or ? to ask.</div>}
          </div>
        )}
        <div style={{ display: "flex", gap: 14, padding: "8px 14px", borderTop: "1px solid var(--line)", color: "var(--text-3)", fontSize: 11.5, flexWrap: "wrap" }}>
          <span><Kbd>&gt;</Kbd> commands</span>
          <span><Kbd>@</Kbd> people and agents</span>
          <span><Kbd>#</Kbd> objects</span>
          <span><Kbd>/</Kbd> go to</span>
          <span><Kbd>?</Kbd> ask</span>
          <span style={{ marginLeft: "auto" }}><Kbd>Enter</Kbd> open · <Kbd>Esc</Kbd> close</span>
        </div>
      </div>
    </div>
  );
}
