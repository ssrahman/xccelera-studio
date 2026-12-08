"use client";
/*
 * Activate a capability in a project (Phase 3 Section 7.13): six steps, with a live preview of
 * what changes in this project's navigation, agents, policies and budget.
 */
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Check, Empty, PersonAvatar, SimNote } from "@/components/ui/primitives";
import { TEMPLATE_AGENTS } from "@/data/agents";
import { capById } from "@/data/capabilities";
import { personById } from "@/data/people";
import type { Agent, Project, Resource } from "@/data/types";
import { AVAILABLE_RESOURCES } from "@/data/workspace";
import { money, plural } from "@/lib/format";
import { capFromSlug, capSlug, markerVar, resourceKindLabel, resourceKindName } from "@/lib/nav";
import { R, useRouter } from "@/lib/router";
import { capsInstalled, isActive, useStore } from "@/state/store";
import { InstallDialog } from "./Capabilities";

const STEPS = ["Configure", "Bind resources", "Grant scopes", "Agents and sponsors", "Policies and budget", "Review and activate"] as const;

function Opt({ name, value, options, onChange, label }: { name: string; value: string; options: [string, string][]; onChange: (v: string) => void; label: string }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="lb" style={{ marginBottom: 8 }}>{label}</legend>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {options.map(([id, text]) => (
          <label key={id} style={{ display: "flex", gap: 8, alignItems: "flex-start", cursor: "pointer" }}>
            <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} style={{ accentColor: "var(--signal)", marginTop: 3 }} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Activate({ project: p }: { project: Project }) {
  const { state, dispatch } = useStore();
  const { route, go } = useRouter();
  const capId = capFromSlug(route.name === "project" ? route.a : undefined);
  const [step, setStep] = useState(0);
  const [location, setLocation] = useState("policy");
  const [depth, setDepth] = useState("standard");
  const cap = capById(capId ?? "core");
  const inst = capsInstalled(state).find((i) => i.capId === cap.id);
  const prior = p.capabilities.find((c) => c.capId === cap.id);
  const [entries, setEntries] = useState<string[]>(cap.entryPoints);
  const [grants, setGrants] = useState<string[]>(() => (prior?.granted.length ? prior.granted : cap.permissions.filter((x) => inst?.consented.includes(x.id) && !x.neverByDefault && x.id !== "sw.merge").map((x) => x.id)));
  const [binds, setBinds] = useState<Record<string, string>>({});
  const tmpl: Agent[] = TEMPLATE_AGENTS[cap.id] ?? state.agents.filter((a) => a.capId === cap.id);
  const [sponsors, setSponsors] = useState<Record<string, string>>(() => Object.fromEntries(tmpl.map((a) => [a.id, a.sponsorId && p.memberIds.includes(a.sponsorId) ? a.sponsorId : p.ownerId])));
  const [addBudget, setAddBudget] = useState(!!cap.suggestedBudget);
  const [policies, setPolicies] = useState<string[]>(cap.policies);

  if (!capId) return <Empty icon="cap" title="Pick a capability to activate" action={<button type="button" className="btn" onClick={() => go(R.p(p.id, "capabilities"))}>Open Capabilities</button>} />;
  if (!inst) return <NotInstalled project={p} capId={cap.id} />;
  if (isActive(p, cap.id))
    return (
      <Empty icon="check" title={`${cap.name} is already active in ${p.name}`} action={<button type="button" className="btn" onClick={() => go(R.p(p.id, "capabilities", capSlug(cap.id)))}>Open its detail</button>}>
        Deactivate it from its detail page if this project no longer needs it.
      </Empty>
    );

  const bound: Resource[] = cap.requires.flatMap((r) => {
    const pick = binds[r.kind];
    const res = AVAILABLE_RESOURCES.find((x) => x.id === pick);
    return res && !p.resources.some((x) => x.name === res.name) ? [{ ...res, id: `rb${res.id}` }] : [];
  });
  const allRes = [...p.resources, ...bound];
  const views = cap.nav.filter((n) => !n.whenResource || allRes.some((r) => r.kind === n.whenResource));
  const waiting = cap.nav.filter((n) => n.whenResource && !allRes.some((r) => r.kind === n.whenResource));
  const members = p.memberIds.map(personById);
  const prevCap = [...p.capabilities].reverse().find((c) => c.capId !== "core" && c.status === "active");

  function activate() {
    dispatch({ type: "cap-activate", projectId: p.id, capId: cap.id, granted: grants, bind: bound, sponsors });
    if (addBudget && cap.suggestedBudget) dispatch({ type: "budget-raise", projectId: p.id, amount: cap.suggestedBudget });
    const first = views[0];
    go(first ? R.view(p.id, capSlug(cap.id), first.id) : R.p(p.id, "overview"));
  }

  const body: ReactNode[] = [
    // 1 Configure
    <div key="c" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <Opt name="loc" label="Where its work runs by default" value={location} onChange={setLocation} options={[["policy", "Policy decides (project default)"], ["cloud", "Cloud sandboxes"], ["local", "A local companion when a step needs local files"]]} />
      <Opt name="depth" label="Review depth" value={depth} onChange={setDepth} options={[["standard", "Standard: critics on every deliverable"], ["strict", "Strict: critics on every step, and a second critic from another model family"]]} />
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="lb" style={{ marginBottom: 8 }}>Entry points offered in the Workbench</legend>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {cap.entryPoints.map((e) => (
            <Check key={e} on={entries.includes(e)} onChange={(v) => setEntries(v ? [...entries, e] : entries.filter((x) => x !== e))} label={e}>{e}</Check>
          ))}
        </div>
      </fieldset>
    </div>,
    // 2 Bind resources
    <div key="b" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {cap.requires.length === 0 && <div style={{ color: "var(--text-2)" }}>{cap.name} needs no resource. Continue.</div>}
      {cap.requires.map((r) => {
        const have = p.resources.filter((x) => x.kind === r.kind);
        const offer = AVAILABLE_RESOURCES.filter((x) => x.kind === r.kind && !p.resources.some((y) => y.name === x.name));
        return (
          <div key={r.kind} className="pn" style={{ padding: 14 }}>
            <div style={{ fontWeight: 600 }}>
              {cap.short} asks for {r.label}
            </div>
            <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 2 }}>
              {resourceKindName(r.kind)} · views that need it: {cap.nav.filter((n) => n.whenResource === r.kind).map((n) => n.label).join(", ") || "none"}
            </div>
            {have.length > 0 && (
              <div style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center", color: "var(--passed)" }}>
                <Icon name="check" size={13} /> Already bound: {have.map((h) => h.name).join(", ")}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
              {offer.map((o) => (
                <label key={o.id} style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
                  <input type="radio" name={`bind-${r.kind}`} checked={binds[r.kind] === o.id} onChange={() => setBinds({ ...binds, [r.kind]: o.id })} style={{ accentColor: "var(--signal)" }} />
                  <span style={{ flex: 1 }}>
                    {o.name} <span style={{ color: "var(--text-3)" }}>· {o.via} · {o.access}</span>
                  </span>
                  <span className="mo" style={{ color: "var(--text-3)" }}>{o.meta}</span>
                </label>
              ))}
              <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
                <input type="radio" name={`bind-${r.kind}`} checked={!binds[r.kind]} onChange={() => setBinds({ ...binds, [r.kind]: "" })} style={{ accentColor: "var(--signal)" }} />
                <span style={{ color: "var(--text-2)" }}>{have.length ? "Keep what is bound" : "Bind later. Its views stay hidden until then."}</span>
              </label>
            </div>
          </div>
        );
      })}
      <SimNote>Binding is simulated: the resources come from connectors that are already installed.</SimNote>
    </div>,
    // 3 Grant scopes
    <div key="g">
      <table className="tb" style={{ width: "100%" }}>
        <thead>
          <tr>
            <th>Scope</th>
            <th>Workspace consent</th>
            <th>This project</th>
          </tr>
        </thead>
        <tbody>
          {cap.permissions.map((x) => {
            const consented = inst.consented.includes(x.id);
            const on = grants.includes(x.id);
            return (
              <tr key={x.id}>
                <td style={{ color: consented ? undefined : "var(--text-3)" }}>
                  {x.plain}
                  {x.consequential && <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>consequential</div>}
                </td>
                <td style={{ color: consented ? "var(--passed)" : "var(--text-3)" }}>{consented ? "consented" : "not consented"}</td>
                <td>
                  {consented ? (
                    <Check on={on} onChange={(v) => setGrants(v ? [...grants, x.id] : grants.filter((g) => g !== x.id))} label={`Grant ${x.plain}`}>
                      <span style={{ color: on ? undefined : "var(--text-3)" }}>{on ? (x.consequential ? "Grant, with approval each time" : "Grant") : "Not granted"}</span>
                    </Check>
                  ) : (
                    <span style={{ color: "var(--text-3)" }}>Cannot be granted here</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {cap.egress.length > 0 && (
        <div className="pn mo" style={{ marginTop: 12, padding: "10px 12px", fontSize: 12 }}>
          <span className="lb">Egress </span> {cap.egress.join(" · ")}
        </div>
      )}
    </div>,
    // 4 Agents and sponsors
    <div key="a" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {tmpl.length === 0 && <div style={{ color: "var(--text-2)" }}>{cap.name} brings no agents. Agents in this project call it as a tool.</div>}
      {tmpl.map((a) => (
        <div key={a.id} className="pn" style={{ padding: 12, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <span className={a.kind === "critic" ? "ag cr" : a.kind === "team" ? "ag tm" : "ag"} style={{ width: 26, height: 26, fontSize: 10 }}>{a.code}</span>
          <span style={{ flex: 1, minWidth: 160 }}>
            <span style={{ display: "block", fontWeight: 500 }}>{a.name}</span>
            <span style={{ fontSize: 12, color: "var(--text-3)" }}>
              {a.role} · {a.model} · {state.agents.some((x) => x.id === a.id) ? "resumes the workspace agent" : "new from the template"}
            </span>
          </span>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="lb">Sponsor</span>
            <select className="ip" value={sponsors[a.id]} onChange={(e) => setSponsors({ ...sponsors, [a.id]: e.target.value })} aria-label={`Sponsor for ${a.name}`}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </label>
        </div>
      ))}
      <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Every agent has a human sponsor who answers for it. When a sponsor leaves, their agents pause until someone takes them over.</div>
    </div>,
    // 5 Policies and budget
    <div key="p" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div>
        <div className="lb" style={{ marginBottom: 8 }}>Policies it merges in (they can only tighten)</div>
        {cap.policies.length === 0 && <div style={{ color: "var(--text-2)" }}>None. The project preset applies: {p.policyPreset}.</div>}
        {cap.policies.map((x) => (
          <div key={x} style={{ padding: "3px 0" }}>
            <Check on={policies.includes(x)} onChange={(v) => setPolicies(v ? [...policies, x] : policies.filter((y) => y !== x))} label={x}>{x}</Check>
          </div>
        ))}
        {cap.policies.length > 0 && policies.length < cap.policies.length && <div style={{ fontSize: 12, color: "var(--waiting)", marginTop: 6 }}>Left out policies run in shadow mode: they log what they would have blocked.</div>}
      </div>
      <div>
        <div className="lb" style={{ marginBottom: 8 }}>Budget</div>
        <div style={{ color: "var(--text-2)" }}>
          This project has {money(p.budget.limit - p.budget.spent - p.budget.reserved)} left of {money(p.budget.limit)}. {cap.estimate ?? ""}
        </div>
        {cap.suggestedBudget ? (
          <div style={{ marginTop: 8 }}>
            <Check on={addBudget} onChange={setAddBudget} label="Add the suggested budget">Add the suggested {money(cap.suggestedBudget)} a month to this project&apos;s limit</Check>
          </div>
        ) : null}
      </div>
    </div>,
    // 6 Review
    <div key="r" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {[
        ["Configure", `${location === "policy" ? "Policy decides where it runs" : location === "cloud" ? "Cloud sandboxes" : "Local companion when needed"} · ${depth} review · ${plural(entries.length, "entry point")}`],
        ["Resources", bound.length ? `Binds ${bound.map((b) => b.name).join(", ")}` : cap.requires.length ? (waiting.length ? `Nothing new bound. ${waiting.map((w) => w.label).join(", ")} stay hidden until you bind one.` : "Uses what is already bound") : "None needed"],
        ["Scopes", `${grants.length} of ${cap.permissions.length} granted`],
        ["Agents", tmpl.length ? tmpl.map((a) => `${a.name} (sponsor ${personById(sponsors[a.id]).name})`).join(", ") : "None"],
        ["Policies and budget", `${plural(policies.length, "policy", "policies")} enforced${addBudget && cap.suggestedBudget ? ` · limit +${money(cap.suggestedBudget)}` : ""}`],
      ].map(([k, v], i) => (
        <div key={k} style={{ display: "flex", gap: 14, padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
          <span className="lb" style={{ width: 150, flex: "none", paddingTop: 2 }}>{k}</span>
          <span style={{ flex: 1 }}>{v}</span>
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => setStep(i)}>Change</button>
        </div>
      ))}
      <div style={{ color: "var(--text-2)" }}>
        Activating makes composition v{p.composition + 1} of {p.name}. The project menu changes at once, and the change is recorded with your name.
      </div>
    </div>,
  ];

  return (
    <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
      <aside className="hide-md" style={{ width: 240, flex: "none", borderRight: "1px solid var(--line)", padding: "20px 18px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <div className="lb">Activate in {p.name}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, fontSize: 16, fontWeight: 600 }}>
            <span style={{ width: 9, height: 9, borderRadius: 2, background: markerVar(cap.marker) }} />
            {cap.name} {inst.version}
          </div>
        </div>
        <div className="pn" style={{ padding: 12, fontSize: 12.5 }}>
          <div className="lb" style={{ marginBottom: 4 }}>Installed by workspace admin</div>
          <Icon name="check" size={12} style={{ color: "var(--passed)" }} /> {inst.installedBy === "Platform" ? "Platform" : personById(inst.installedBy).name} consented to {inst.consented.length} scopes{cap.egress.length ? ` and ${plural(cap.egress.length, "egress domain")}` : ""}, {inst.installedAt}
        </div>
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 2 }} aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button type="button" className="ni" aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)} style={{ background: i === step ? "var(--surface-3)" : undefined, color: i === step ? "var(--text)" : undefined }}>
                {i < step ? <Icon name="check" size={13} style={{ color: "var(--passed)" }} /> : <span className="dot" style={{ background: i === step ? "var(--signal)" : "transparent", border: i === step ? undefined : "1.5px solid var(--text-3)" }} />}
                {s}
              </button>
            </li>
          ))}
        </ol>
      </aside>

      <section style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <div className="scroll" style={{ flex: 1, padding: "22px 28px" }}>
          <div className="lb show-md">Step {step + 1} of 6 · {cap.name}</div>
          <h1 style={{ margin: "4px 0 6px", fontSize: 21, fontWeight: 600 }}>
            {["Configure " + cap.name, "Bind resources", "Grant scopes to this project", "Agents and their sponsors", "Policies and budget", "Review and activate"][step]}
          </h1>
          <p style={{ margin: "0 0 18px", color: "var(--text-2)", maxWidth: 620 }}>
            {[
              "Choose how it behaves in this project. You can change these later from its detail page.",
              "Some views only appear once the project binds a resource of the right kind.",
              `You can grant only what the workspace consented to at install. Anything you leave off stays unavailable to ${cap.name} agents in this project.`,
              "Each agent this capability brings needs a sponsor from this project.",
              "Policies from a capability can only make the project stricter.",
              "Check the summary. Nothing changes until you activate.",
            ][step]}
          </p>
          <div style={{ maxWidth: 720 }}>{body[step]}</div>
        </div>
        <footer style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 28px", borderTop: "1px solid var(--line)" }}>
          <button type="button" className="btn btn-quiet" onClick={() => (step ? setStep(step - 1) : go(R.p(p.id, "capabilities", capSlug(cap.id))))}>{step ? "Back" : "Cancel"}</button>
          <span style={{ flex: 1 }} />
          <span style={{ color: "var(--text-3)" }}>Step {step + 1} of 6</span>
          {step < 5 ? (
            <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>Continue</button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={activate}>Activate {cap.short}</button>
          )}
        </footer>
      </section>

      <aside className="scroll hide-md" aria-label="What changes in this project" style={{ width: 320, flex: "none", borderLeft: "1px solid var(--line)", padding: "20px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="lb">What changes in this project</div>
        <div style={{ fontWeight: 600 }}>Navigation: adds {plural(views.length, "view")}</div>
        <div className="proposed" style={{ border: "1px dashed var(--line-strong)", borderRadius: 8, padding: "10px 12px" }}>
          <div className="lb" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 7, height: 7, borderRadius: 2, background: markerVar(cap.marker) }} />
            {cap.name}
          </div>
          <div style={{ borderLeft: "1px dashed var(--line-strong)", marginTop: 6, paddingLeft: 12, display: "flex", flexDirection: "column", gap: 4 }}>
            {views.map((v) => (
              <div key={v.id}>{v.label}</div>
            ))}
            {waiting.map((v) => (
              <div key={v.id} style={{ color: "var(--text-3)" }}>
                {v.label} <span style={{ fontSize: 11.5 }}>· after you bind {resourceKindLabel(v.whenResource!).toLowerCase()}</span>
              </div>
            ))}
            {cap.nav.length === 0 && <div style={{ color: "var(--text-3)" }}>No views of its own</div>}
          </div>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-3)" }}>
          {prevCap ? `Appears below ${capById(prevCap.capId).name} in the sidebar.` : "Appears below the core entries."} You can reorder or hide entries later.
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5 }}>
          <span><Icon name="list" size={12} /> {plural(cap.workTypes.length, "work type")}</span>
          <span><Icon name="agent" size={12} /> {plural(tmpl.length, "agent")} to instantiate, each with a sponsor</span>
          <span><Icon name="shield" size={12} /> {plural(policies.length, "policy", "policies")} merge in; they only tighten</span>
          {cap.suggestedBudget ? <span><Icon name="dollar" size={12} /> Suggested budget: {money(cap.suggestedBudget)} a month</span> : null}
        </div>
        <div className="pn" style={{ padding: 12, fontSize: 12.5, color: "var(--text-2)" }}>
          Deactivating later removes these views and agents from planning. Work and decisions made here stay readable.
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: "var(--text-3)" }}>
          <PersonAvatar id={state.persona} size={18} /> Recorded as {personById(state.persona).name}
        </div>
      </aside>
    </div>
  );
}

function NotInstalled({ project, capId }: { project: Project; capId: ReturnType<typeof capById>["id"] }) {
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const cap = capById(capId);
  const pending = state.installRequests.find((r) => r.capId === capId && r.status === "pending");
  return (
    <>
      <Empty
        icon="cap"
        title={`${cap.name} is not installed in this workspace`}
        action={pending ? <span className="chip" style={{ color: "var(--waiting)" }}>Requested · waits for Tomás Reyes</span> : <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>{state.persona === "tr" ? "Consent and install" : "Request install"}</button>}
      >
        A workspace admin installs a capability once. Then each project owner activates it.
      </Empty>
      <InstallDialog cap={cap} open={open} onClose={() => setOpen(false)} projectId={project.id} />
    </>
  );
}
