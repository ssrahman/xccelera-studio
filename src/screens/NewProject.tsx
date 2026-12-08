"use client";
/*
 * Conversational project creation (UQ-07): describe the outcome, the composition engine proposes a
 * draft, the person shapes it, nothing is created until they confirm. Templates pre-fill the same
 * draft. Proposed parts are dashed (UX-07).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Menu, MenuItem } from "@/components/ui/overlay";
import { AgentShape, CapMark, Chip, PersonAvatar, Segmented, SimNote } from "@/components/ui/primitives";
import { AGENTS, TEMPLATE_AGENTS } from "@/data/agents";
import { CAPABILITIES, capById } from "@/data/capabilities";
import { personById, WORKSPACES } from "@/data/people";
import type { CapId, Project, Resource } from "@/data/types";
import { AVAILABLE_RESOURCES } from "@/data/workspace";
import { codeFrom, discover, projectNameFrom, titleFrom } from "@/lib/compose";
import { cx, money } from "@/lib/format";
import { takePendingObjective } from "@/lib/handoff";
import { resourceKindLabel } from "@/lib/nav";
import { R, useRouter } from "@/lib/router";
import { capsInstalled, useStore, workspaceProjects } from "@/state/store";

interface Msg {
  from: "me" | "wb";
  text: string;
  meta?: string;
  actions?: { label: string; run: () => void; primary?: boolean; quiet?: boolean }[];
}
interface Crit {
  text: string;
  kind: "measurable" | "qualitative";
  removed?: boolean;
}

const TEMPLATES: { id: string; label: string; text: string; sub: string }[] = [
  { id: "research", label: "Market or user research", text: "Size the market for AI meeting-notes tools in mid-size healthcare and find three entry wedges.", sub: "Research Factory" },
  { id: "software", label: "Ship a software change", text: "Add idempotent writes to the payments API and ship it to production safely.", sub: "Software Factory" },
  { id: "launch", label: "Launch a product feature", text: "Research, design and ship a self-service rescheduling flow for clinic patients.", sub: "Research, Design and Software" },
  { id: "core", label: "Something else", text: "Prepare the Q1 board pack with the numbers and the narrative.", sub: "Core Kit only" },
];

const CRIT_BY_CAP: Record<string, Crit[]> = {
  research: [
    { text: "Every claim cites at least one independent source", kind: "measurable" },
    { text: "A short list of open risks and unknowns", kind: "qualitative" },
  ],
  design: [{ text: "People finish the main task in a usability test", kind: "measurable" }],
  software: [
    { text: "All existing tests still pass", kind: "measurable" },
    { text: "No open high security findings", kind: "measurable" },
  ],
  data: [{ text: "Every number states its method and sample size", kind: "measurable" }],
  legal: [{ text: "Counsel signs off the conclusion", kind: "qualitative" }],
};

const clock = () => new Date().toTimeString().slice(0, 5);

export function NewProject() {
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const installs = capsInstalled(state);
  const me = personById(state.persona);
  const ws = WORKSPACES.find((w) => w.id === state.workspaceId)!;

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [objective, setObjective] = useState("");
  const [name, setName] = useState("");
  const [crit, setCrit] = useState<Crit[]>([]);
  const [proposed, setProposed] = useState<CapId[]>([]);
  const [accepted, setAccepted] = useState<Record<string, "on" | "off" | "request">>({});
  const [binds, setBinds] = useState<Resource[]>([]);
  const [budget, setBudget] = useState(400);
  const [preset, setPreset] = useState("Collaborator");
  const [location, setLocation] = useState<"policy" | "cloud" | "local">("policy");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const started = msgs.some((m) => m.from === "me");

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs.length, busy]);

  const wb = (m: Omit<Msg, "from">) => setMsgs((x) => [...x, { from: "wb", ...m }]);

  function compose(text: string) {
    const matches = discover(text, undefined, installs);
    const caps = matches.filter((m) => m.score > 0).slice(0, 3).map((m) => m.cap.id);
    setObjective(titleFrom(text));
    setName(projectNameFrom(text));
    setProposed(caps);
    const acc: Record<string, "on" | "off" | "request"> = {};
    caps.forEach((c) => (acc[c] = installs.some((i) => i.capId === c) ? "on" : "off"));
    setAccepted(acc);
    const cs: Crit[] = [];
    caps.forEach((c) => cs.push(...(CRIT_BY_CAP[c] ?? []).map((x) => ({ ...x }))));
    cs.push({ text: `The outcome is accepted by ${me.name}`, kind: "qualitative" });
    setCrit(cs);
    const sb = caps.reduce((n, c) => n + (capById(c).suggestedBudget ?? 0), 0);
    setBudget(sb || 200);

    const fits = workspaceProjects(state).find((p) => {
      const words = text.toLowerCase().split(/\W+/).filter((w) => w.length > 4);
      const hay = `${p.name} ${p.purpose}`.toLowerCase();
      return words.filter((w) => hay.includes(w)).length >= 2;
    });
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      if (fits) {
        wb({
          text: `${fits.name} already works toward something close: “${fits.purpose}”. You can add this as an objective there, or keep going with a new project.`,
          actions: [
            {
              label: `Add to ${fits.name}`,
              primary: true,
              run: () => {
                const id = `o${Date.now() % 100000}`;
                dispatch({ type: "objective-create", projectId: fits.id, text, id });
                go(R.wb(fits.id, id, "express"));
              },
            },
            { label: "Keep a new project", run: () => wb({ text: "Fine. The draft on the right stays a new project." }) },
          ],
        });
      }
      const inst = caps.filter((c) => installs.some((i) => i.capId === c));
      const notInst = caps.filter((c) => !installs.some((i) => i.capId === c));
      wb({
        text: `${fits ? "" : "None of your projects fits this, so I drafted a new one. "}Is this the outcome you want? The preview on the right updates as we talk; nothing is created until you confirm.${
          inst.length ? ` ${inst.map((c) => capById(c).name).join(" and ")} ${inst.length === 1 ? "is" : "are"} installed here and ${inst.length === 1 ? "matches" : "match"} this.` : caps.length ? "" : " No factory matches, so the Core Kit covers it: planning, tasks, documents and review."
        }${notInst.length ? ` ${notInst.map((c) => capById(c).name).join(" and ")} would also help but ${notInst.length === 1 ? "is" : "are"} not installed in this workspace; you can ask Tomás Reyes to install ${notInst.length === 1 ? "it" : "them"}.` : ""}`,
      });
      const needs = inst.flatMap((c) => capById(c).requires.map((r) => ({ cap: c, kind: r.kind })));
      const first = needs[0];
      if (first) {
        const opts = AVAILABLE_RESOURCES.filter((r) => r.kind === first.kind);
        wb({
          text: `${capById(first.cap).name} needs ${resourceKindLabel(first.kind)}. You have ${opts.length} available through your connectors; ${opts[0]?.name ?? "none"} looks right.`,
          actions: [
            ...(opts[0] ? [{ label: `Use ${opts[0].name}`, primary: false, run: () => bind(opts[0]) }] : []),
            ...(opts[1] ? [{ label: `Use ${opts[1].name}`, run: () => bind(opts[1]) }] : []),
            { label: `Skip ${first.kind === "source-collection" ? "sources" : "this"} for now`, quiet: true, run: () => wb({ text: `Skipped. Views that need ${resourceKindLabel(first.kind)} stay out of the menu until you bind one.` }) },
          ],
        });
      }
    }, 650);
  }

  function bind(r: Resource) {
    setBinds((b) => (b.some((x) => x.id === r.id) ? b : [...b, r]));
    wb({ text: `${r.name} will be bound ${r.access} through ${r.via}.`, meta: "resource proposed" });
  }

  function refine(text: string) {
    const t = text.toLowerCase();
    const drop = t.match(/(?:drop|remove|no|without)\s+(?:the\s+)?(.+)/);
    if (drop) {
      const key = drop[1].split(/[ .,]/).filter((w) => w.length > 3)[0] ?? drop[1];
      const hit = crit.findIndex((c) => !c.removed && c.text.toLowerCase().includes(key));
      if (hit >= 0) {
        setCrit(crit.map((c, i) => (i === hit ? { ...c, removed: true } : c)));
        wb({ text: `Done. “${crit[hit].text}” is struck from the criteria.`, meta: "refine objective · criterion removed" });
        return;
      }
      const capHit = proposed.find((c) => t.includes(capById(c).short.toLowerCase()) || t.includes(c));
      if (capHit) {
        setAccepted({ ...accepted, [capHit]: "off" });
        wb({ text: `${capById(capHit).name} is set to Not now. You can add it from the project later.`, meta: "composition" });
        return;
      }
    }
    const nm = text.match(/(?:call it|name it|rename(?: it)? to)\s+(.+)/i);
    if (nm) {
      setName(nm[1].replace(/[.?!]$/, ""));
      wb({ text: `Renamed the project to ${nm[1].replace(/[.?!]$/, "")}.` });
      return;
    }
    const bud = t.match(/budget\D*(\d[\d,]*)/);
    if (bud) {
      setBudget(Number(bud[1].replace(/,/g, "")));
      wb({ text: `Budget set to ${money(Number(bud[1].replace(/,/g, "")))} from the ${ws.name.split(" ")[0]} envelope.` });
      return;
    }
    if (/must|should|at least|under|within|criterion|criteria/.test(t)) {
      setCrit([...crit, { text: titleFrom(text.replace(/^(add )?(a )?criteri(on|a):?\s*/i, "")), kind: /\d/.test(text) ? "measurable" : "qualitative" }]);
      wb({ text: "Added that as a success criterion.", meta: "refine objective · criterion added" });
      return;
    }
    wb({ text: "Noted in the project instructions. Edit anything in the preview directly if I misread it." });
  }

  const send = (text: string) => {
    const t = text.trim();
    if (!t) return;
    setMsgs((x) => [...x, { from: "me", text: t, meta: started ? undefined : "new project" }]);
    setInput("");
    if (!started) compose(t);
    else refine(t);
  };

  // templates and hand-offs pre-fill the same draft
  useEffect(() => {
    const handed = takePendingObjective();
    const tpl = TEMPLATES.find((x) => x.id === (route.name === "new-project" ? route.template : undefined));
    const seed = handed || tpl?.text;
    if (seed) send(seed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeCaps = proposed.filter((c) => accepted[c] === "on");
  const agents = useMemo(() => {
    const ids = new Set<string>(["pc", "ku"]);
    const list = [...AGENTS.filter((a) => a.capId === "core")];
    for (const c of activeCaps) for (const a of [...AGENTS.filter((x) => x.capId === c), ...(TEMPLATE_AGENTS[c] ?? [])]) if (!ids.has(a.id)) (ids.add(a.id), list.push(a));
    return list;
  }, [activeCaps]);
  const step = !started ? 0 : !proposed.length && !crit.length ? 1 : binds.length || !activeCaps.some((c) => capById(c).requires.length) ? 3 : 2;

  const create = () => {
    const base = name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) || "project";
    let id = base;
    let n = 2;
    while (state.projects.some((p) => p.id === id)) id = `${base}${n++}`;
    const code = codeFrom(name);
    const p: Project = {
      id,
      code,
      name: name || "New project",
      workspaceId: state.workspaceId,
      ownerId: state.persona,
      purpose: objective,
      since: "today",
      budget: { spent: 0, reserved: 0, limit: budget, envelope: `${ws.name.split(" ")[0]} envelope` },
      composition: 1,
      history: [{ version: 1, text: "Project created with the Core Kit", by: me.name, when: "just now" }],
      capabilities: [{ capId: "core", status: "active", version: "1.6.0", activatedAt: "today", granted: [] }],
      resources: binds.map((b, i) => ({ ...b, id: `nr${i}` })),
      memberIds: [state.persona],
      agentIds: ["pc", "ku"],
      objectives: [],
      workItems: [],
      artifacts: [],
      decisions: [],
      knowledge: [],
      workflows: [],
      pinned: [],
      suggested: [],
      defaultLocation: location === "local" ? "Local companion" : location === "cloud" ? "Cloud" : "Policy decides",
      policyPreset: preset,
      connectorIds: Array.from(new Set(binds.map((b) => (b.via.includes("Drive") ? "drive" : b.via.includes("GitHub") ? "github" : "")).filter(Boolean))),
      views: {},
      hiddenViews: [],
    };
    const text = [objective, ...crit.filter((c) => !c.removed).map((c) => c.text)].join(". ");
    dispatch({ type: "project-create", project: p, objectiveText: text, activate: activeCaps });
    for (const c of proposed.filter((x) => accepted[x] === "request")) dispatch({ type: "cap-request-install", projectId: id, capId: c, reason: `Needed for ${objective}` });
    go(R.wb(id, "o1", "express"));
  };

  const steps = ["Describe", "Shape", "Compose", "Connect", "Confirm"];

  return (
    <div style={{ flex: 1, display: "flex", minHeight: 0 }} className="np">
      <section aria-label="Conversation" style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
        <nav aria-label="Progress" style={{ display: "flex", alignItems: "center", gap: 8, padding: "18px 28px 10px", fontSize: 12.5, flexWrap: "wrap" }}>
          {steps.map((s, i) => (
            <span key={s} style={{ display: "inline-flex", alignItems: "center", gap: 8, color: i === step ? "var(--text)" : i < step ? "var(--text-2)" : "var(--text-3)", fontWeight: i === step ? 500 : 400 }}>
              {i > 0 && <span style={{ width: 14, height: 1, background: "var(--line-strong)" }} />}
              {i < step ? <Icon name="check" size={12} /> : i === step ? <span className="dot" style={{ background: "var(--signal)" }} /> : null}
              {s}
            </span>
          ))}
        </nav>
        <div className="scroll" style={{ flex: 1, padding: "8px 28px 20px" }} aria-live="polite">
          {!started && (
            <div style={{ maxWidth: 640, paddingTop: 20 }}>
              <h1 className="se" style={{ fontSize: 26, lineHeight: "32px", margin: 0 }}>What should this project achieve?</h1>
              <p style={{ color: "var(--text-2)", marginTop: 10 }}>Describe the outcome in a sentence. I draft the project around it: objective, success criteria, the capabilities that fit, resources and a budget. Nothing is created until you confirm.</p>
              <div className="lb" style={{ marginTop: 24, marginBottom: 8 }}>Or start from a template</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }}>
                {TEMPLATES.map((t) => (
                  <button key={t.id} type="button" className="pn card-row" style={{ padding: 12, textAlign: "left", cursor: "pointer" }} onClick={() => send(t.text)}>
                    <div style={{ fontWeight: 500 }}>{t.label}</div>
                    <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>{t.sub}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className="fade-in" style={{ display: "flex", gap: 10, padding: "12px 0", maxWidth: 680 }}>
              {m.from === "me" ? <PersonAvatar id={me.id} size={22} /> : <Icon name="spark" size={18} style={{ color: "var(--signal-ink)", margin: "2px 2px 0" }} />}
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                  <span style={{ fontWeight: 600 }}>{m.from === "me" ? me.name : "Workbench"}</span>
                  <span className="mo" style={{ color: "var(--text-3)" }}>{clock()}</span>
                </div>
                <div style={{ marginTop: 4, color: m.from === "me" ? "var(--text)" : "var(--text-2)", fontSize: m.from === "me" ? 14 : 13 }}>{m.text}</div>
                {m.meta && <div className="mo" style={{ color: "var(--text-3)", marginTop: 6 }}>{m.meta}</div>}
                {m.actions && (
                  <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    {m.actions.map((a) => (
                      <button key={a.label} type="button" className={cx("btn", a.primary && "btn-primary", a.quiet && "btn-quiet")} onClick={a.run}>
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {busy && (
            <div style={{ display: "flex", gap: 10, padding: "12px 0", color: "var(--text-3)" }}>
              <Icon name="spark" size={18} style={{ color: "var(--signal-ink)" }} />
              Composing a draft<span className="caret" />
            </div>
          )}
          <div ref={endRef} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          style={{ padding: "12px 28px 20px" }}
        >
          <div style={{ display: "flex", gap: 8, alignItems: "center", background: "var(--surface-2)", border: "1px solid var(--line-strong)", borderRadius: 8, padding: "8px 8px 8px 14px" }}>
            <label htmlFor="np-input" className="sr-only">Message</label>
            <input id="np-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder={started ? "Reply, or edit anything in the preview directly" : "Describe the outcome you want"} style={{ flex: 1, border: 0, outline: 0, background: "transparent", color: "var(--text)", font: "13.5px var(--font-sans)" }} autoFocus />
            <button type="submit" className="btn btn-primary" aria-label="Send" style={{ width: 30, padding: 0 }} disabled={!input.trim()}>
              <Icon name="up" />
            </button>
          </div>
          {started && <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 6 }}>Try “drop the pricing benchmark”, “call it Scribe market scan”, “budget 600” or “must cover at least 25 vendors”.</div>}
        </form>
      </section>

      <aside aria-label="Composition preview" className="scroll hide-md" style={{ width: 480, flex: "none", borderLeft: "1px solid var(--line)", background: "var(--surface-1)", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "18px 22px", flex: 1, display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <span className="lb" style={{ flex: 1 }}>Composition preview</span>
            <span className="chip">draft · not created</span>
          </div>
          {!started ? (
            <div style={{ color: "var(--text-3)", border: "1px dashed var(--line-strong)", borderRadius: 8, padding: 18 }}>The draft project appears here as you describe it.</div>
          ) : (
            <>
              <div>
                <label className="lb" htmlFor="np-name" style={{ display: "block", marginBottom: 6 }}>Project</label>
                <input id="np-name" className="ip" value={name} onChange={(e) => setName(e.target.value)} style={{ fontWeight: 600 }} />
              </div>
              <div>
                <label className="lb" htmlFor="np-obj" style={{ display: "block", marginBottom: 6 }}>Objective</label>
                <textarea id="np-obj" className="se" rows={2} value={objective} onChange={(e) => setObjective(e.target.value)} style={{ width: "100%", background: "transparent", border: "1px solid transparent", borderRadius: 6, color: "var(--text)", fontSize: 17, lineHeight: "24px", resize: "vertical", padding: 0 }} />
              </div>
              <div>
                <div className="lb" style={{ marginBottom: 6 }}>Success criteria</div>
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                  {crit.map((c, i) => (
                    <li key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <Chip style={{ textDecoration: c.removed ? "line-through" : undefined }}>{c.kind}</Chip>
                      <span style={{ flex: 1, textDecoration: c.removed ? "line-through" : undefined, color: c.removed ? "var(--text-3)" : undefined }}>{c.text}</span>
                      <button type="button" className="ibtn ibtn-sm" aria-label={c.removed ? `Restore ${c.text}` : `Remove ${c.text}`} onClick={() => setCrit(crit.map((x, j) => (j === i ? { ...x, removed: !x.removed } : x)))}>
                        <Icon name={c.removed ? "undo" : "x"} size={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="lb" style={{ marginBottom: 6 }}>Capabilities</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div className="pn" style={{ padding: "10px 12px", display: "flex", alignItems: "center", gap: 8, background: "var(--surface-2)" }}>
                    <CapMark capId="core" />
                    <span style={{ flex: 1 }}>Core Kit</span>
                    <span style={{ fontSize: 12, color: "var(--text-3)" }}>always active</span>
                  </div>
                  {proposed.map((c) => {
                    const cap = capById(c);
                    const inst = installs.find((i) => i.capId === c);
                    const st = accepted[c];
                    return (
                      <div key={c} className={cx("pn", st !== "on" && "proposed")} style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: 6, opacity: st === "off" && inst ? 0.7 : 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <CapMark capId={c} />
                          <span style={{ flex: 1, fontWeight: 500 }}>
                            {cap.name} {inst?.version.split(".").slice(0, 2).join(".")}
                          </span>
                          <span style={{ fontSize: 12, color: "var(--text-3)" }}>{inst ? (st === "on" ? "installed · activate on create" : "installed · proposed") : st === "request" ? "install will be requested" : "not installed"}</span>
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-2)" }}>
                          Adds {cap.nav.length} views ({cap.nav.map((n) => n.label).join(", ")}), {cap.workTypes.length} work types, {cap.agentTemplates.length} agent templates and {cap.evaluators.length} evaluators.
                          {cap.requires.length ? ` Needs ${cap.requires.map((r) => r.label).join(" and ")}.` : ""} {cap.estimate}.
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          {inst ? (
                            <>
                              <button type="button" className={cx("btn btn-sm", st === "on" && "btn-primary")} aria-pressed={st === "on"} onClick={() => setAccepted({ ...accepted, [c]: "on" })}>
                                {st === "on" ? <Icon name="check" size={12} /> : null}
                                Activate on create
                              </button>
                              <button type="button" className="btn btn-sm btn-quiet" aria-pressed={st === "off"} onClick={() => setAccepted({ ...accepted, [c]: "off" })}>
                                Not now
                              </button>
                            </>
                          ) : (
                            <button type="button" className={cx("btn btn-sm", st === "request" && "btn-primary")} onClick={() => setAccepted({ ...accepted, [c]: st === "request" ? "off" : "request" })}>
                              {st === "request" ? "Will ask Tomás on create" : "Ask Tomás to install"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <Menu
                    label="Add a capability"
                    width={280}
                    trigger={(t) => (
                      <button type="button" className="btn btn-sm btn-quiet" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu" style={{ alignSelf: "flex-start" }}>
                        <Icon name="plus" size={12} />
                        Add a capability
                      </button>
                    )}
                  >
                    {(close) => (
                      <>
                        {CAPABILITIES.filter((c) => c.kind === "factory" && !proposed.includes(c.id)).map((c) => (
                          <MenuItem
                            key={c.id}
                            icon="cap"
                            hint={installs.some((i) => i.capId === c.id) ? "installed" : "catalog"}
                            onSelect={() => {
                              close();
                              setProposed([...proposed, c.id]);
                              setAccepted({ ...accepted, [c.id]: installs.some((i) => i.capId === c.id) ? "on" : "off" });
                            }}
                          >
                            {c.name}
                          </MenuItem>
                        ))}
                      </>
                    )}
                  </Menu>
                </div>
              </div>
              <div>
                <div className="lb" style={{ marginBottom: 6 }}>Resources</div>
                {binds.length === 0 && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>None yet. {activeCaps.some((c) => capById(c).requires.length) ? "Some views stay hidden until you bind what they need." : ""}</div>}
                {binds.map((b) => (
                  <div key={b.id} className="pn proposed" style={{ padding: "8px 12px", display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <Icon name="proj" size={14} />
                    <span style={{ flex: 1 }}>
                      {b.name} <span style={{ color: "var(--text-3)" }}>· {b.via}, {b.access}</span>
                    </span>
                    <button type="button" className="ibtn ibtn-sm" aria-label={`Remove ${b.name}`} onClick={() => setBinds(binds.filter((x) => x.id !== b.id))}>
                      <Icon name="x" size={12} />
                    </button>
                  </div>
                ))}
                <Menu
                  label="Bind a resource"
                  width={300}
                  trigger={(t) => (
                    <button type="button" className="btn btn-sm btn-quiet" onClick={t.toggle} aria-expanded={t["aria-expanded"]} aria-haspopup="menu">
                      <Icon name="plus" size={12} />
                      Bind a resource
                    </button>
                  )}
                >
                  {(close) => (
                    <>
                      {AVAILABLE_RESOURCES.filter((r) => !binds.some((b) => b.id === r.id)).map((r) => (
                        <MenuItem key={r.id} icon="plug" hint={r.via} onSelect={() => (close(), bind(r))}>
                          {r.name}
                        </MenuItem>
                      ))}
                    </>
                  )}
                </Menu>
              </div>
              <div>
                <div className="lb" style={{ marginBottom: 6 }}>Team</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <PersonAvatar id={me.id} />
                  <span>you, owner</span>
                  <span style={{ width: 8 }} />
                  {agents.map((a) => (
                    <span key={a.id} className="proposed" style={{ borderRadius: 7, display: "inline-flex" }}>
                      <AgentShape agent={a} />
                    </span>
                  ))}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>{agents.length} agents from the capability templates, you as sponsor</div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div>
                  <div className="lb" style={{ marginBottom: 6 }}>Policy</div>
                  <select className="ip" value={preset} onChange={(e) => setPreset(e.target.value)} aria-label="Policy preset">
                    <option>Ask first</option>
                    <option>Collaborator</option>
                    <option>Delegate within policy</option>
                  </select>
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>Workspace defaults apply. Publishing outside the project needs you.</div>
                </div>
                <div>
                  <label className="lb" htmlFor="np-budget" style={{ display: "block", marginBottom: 6 }}>Budget</label>
                  <input id="np-budget" className="ip mo" type="number" min={0} step={50} value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>from the {ws.name.split(" ")[0]} envelope</div>
                </div>
              </div>
              <div>
                <div className="lb" style={{ marginBottom: 6 }}>Default location</div>
                <Segmented
                  label="Default location"
                  value={location}
                  onChange={setLocation}
                  options={[
                    { id: "policy", label: "Policy decides", icon: "shield" },
                    { id: "cloud", label: "Cloud", icon: "cloud" },
                    { id: "local", label: "Local", icon: "laptop" },
                  ]}
                />
              </div>
            </>
          )}
        </div>
        <div style={{ padding: "14px 22px 18px", borderTop: "1px solid var(--line)", background: "var(--surface-1)", position: "sticky", bottom: 0 }}>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 10 }}>
            {started
              ? `Confirming creates the project, activates ${activeCaps.length} ${activeCaps.length === 1 ? "capability" : "capabilities"}${binds.length ? `, binds ${binds.length} resource${binds.length === 1 ? "" : "s"}` : ""} and adds ${agents.length} agents with you as sponsor. Nothing runs until you approve a plan.`
              : "Describe the outcome or pick a template to start."}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button type="button" className="btn btn-primary" disabled={!started || !objective.trim()} onClick={create}>Create project</button>
            <button type="button" className="btn btn-quiet" disabled={!started} onClick={() => dispatch({ type: "toast", toast: { text: `Saved “${name}” as a template for the ${ws.name}`, tone: "ok" } })}>
              Save as template
            </button>
          </div>
          <div style={{ marginTop: 8 }}>
            <SimNote>Simulated composition engine: proposals come from keyword rules, not a model.</SimNote>
          </div>
        </div>
      </aside>
    </div>
  );
}
