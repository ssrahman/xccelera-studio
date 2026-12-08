"use client";
/*
 * Small building blocks from the Phase 3 component inventory (Section 6.7): dots, chips,
 * participants (shape says what kind of actor), location tags, meters, tabs and empty states.
 */
import type { ReactNode } from "react";
import { capById } from "@/data/capabilities";
import { personById } from "@/data/people";
import type { Agent, CapId, Location, ParticipantRef } from "@/data/types";
import { capMarker } from "@/lib/nav";
import { cx, locationLabel, money } from "@/lib/format";
import { useStore } from "@/state/store";
import { Icon, type IconName } from "./Icon";

export type Tone = "run" | "wait" | "crit" | "ok" | "idle" | "signal";
export const toneVar: Record<Tone, string> = {
  run: "var(--running)",
  wait: "var(--waiting)",
  crit: "var(--critical)",
  ok: "var(--passed)",
  idle: "var(--text-3)",
  signal: "var(--signal)",
};

export function Dot({ tone = "idle", pulse, hollow, title }: { tone?: Tone; pulse?: boolean; hollow?: boolean; title?: string }) {
  return (
    <span
      className={cx("dot", pulse && "ring-running")}
      title={title}
      aria-hidden={title ? undefined : true}
      style={hollow ? { border: `1.5px solid ${toneVar[tone]}`, background: "transparent" } : { background: toneVar[tone] }}
    />
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <span className="kbd">{children}</span>;
}

export function Chip({ children, icon, proposed, style, title }: { children: ReactNode; icon?: IconName; proposed?: boolean; style?: React.CSSProperties; title?: string }) {
  return (
    <span className={cx("chip", proposed && "proposed")} style={style} title={title}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

export function CapMark({ capId, size = 8, title }: { capId: CapId | "workspace" | string; size?: number; title?: string }) {
  return (
    <span
      aria-hidden={title ? undefined : true}
      title={title}
      style={{ width: size, height: size, borderRadius: 2, background: capMarker(capId), display: "inline-block", flex: "none" }}
    />
  );
}

export function TypeChip({ capId, label }: { capId: CapId; label: string }) {
  return (
    <span className="chip" title={`${capById(capId).name}`}>
      <CapMark capId={capId} size={7} />
      {label}
    </span>
  );
}

export function ProjectTile({ code, size = 26 }: { code: string; size?: number }) {
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: 7,
        background: "var(--surface-3)",
        border: "1px solid var(--line-strong)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        font: `600 ${size < 24 ? 10 : 11}px var(--font-sans)`,
        color: "var(--text)",
        flex: "none",
      }}
      aria-hidden
    >
      {code}
    </span>
  );
}

export function PersonAvatar({ id, size = 22 }: { id: string; size?: number }) {
  const p = personById(id);
  const dark = p.hue !== "var(--surface-3)";
  return (
    <span className="av" title={p.name} style={{ width: size, height: size, fontSize: size >= 30 ? 11 : size >= 26 ? 10 : 9.5, background: p.hue, color: dark ? "#1A1200" : "var(--text)" }}>
      {p.initials}
    </span>
  );
}

export function AgentShape({ agent, size = 22 }: { agent: Pick<Agent, "code" | "kind" | "name" | "capId"> | undefined; size?: number }) {
  if (!agent) return <span className="ag" style={{ width: size, height: size }}>?</span>;
  return (
    <span
      className={cx("ag", agent.kind === "critic" && "cr", agent.kind === "team" && "tm")}
      title={`${agent.name} (${agent.kind === "critic" ? "critic agent" : agent.kind === "team" ? "agent team" : "agent"})`}
      style={{ width: size, height: size, borderColor: agent.kind === "critic" ? capMarker(agent.capId) : undefined, fontSize: size > 26 ? 10.5 : 9 }}
    >
      {agent.code}
    </span>
  );
}

/** External system: hexagon (UX-03). */
export function ExternalShape({ label, size = 22 }: { label: string; size?: number }) {
  return (
    <span
      title={label}
      style={{
        width: size,
        height: size,
        clipPath: "polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0 50%)",
        background: "var(--surface-3)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        font: "600 8.5px var(--font-mono)",
        color: "var(--text-2)",
        flex: "none",
      }}
    >
      {label.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function Participant({ who, size = 22, name, sub }: { who: ParticipantRef | null | undefined; size?: number; name?: boolean; sub?: ReactNode }) {
  const { state } = useStore();
  if (!who) return <span style={{ color: "var(--text-3)" }}>Unassigned</span>;
  const shape = who.kind === "person" ? <PersonAvatar id={who.id} size={size} /> : <AgentShape agent={state.agents.find((a) => a.id === who.id)} size={size} />;
  if (!name) return shape;
  const label = who.kind === "person" ? personById(who.id).name : state.agents.find((a) => a.id === who.id)?.name ?? who.id;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 7, minWidth: 0 }}>
      {shape}
      <span style={{ minWidth: 0 }}>
        <span className="truncate1" style={{ display: "block" }}>{label}</span>
        {sub && <span style={{ display: "block", fontSize: 11.5, color: "var(--text-3)" }}>{sub}</span>}
      </span>
    </span>
  );
}

export function LocationTag({ loc, compact }: { loc: Location; compact?: boolean }) {
  const icon: IconName = loc.kind === "local" ? "laptop" : loc.kind === "cloud" ? "cloud" : "shield";
  return (
    <span className="chip mo" style={{ fontSize: 10.5, background: "transparent", border: "1px solid var(--line)" }} title={locationLabel(loc)}>
      <Icon name={icon} size={12} />
      {compact ? (loc.kind === "cloud" ? "Cloud" : loc.kind === "local" ? "Local" : "Policy") : locationLabel(loc)}
    </span>
  );
}

export function Meter({ spent, reserved = 0, limit, label, showText = true }: { spent: number; reserved?: number; limit: number; label?: string; showText?: boolean }) {
  const s = Math.min(100, (spent / limit) * 100);
  const r = Math.min(100 - s, (reserved / limit) * 100);
  const hot = (spent + reserved) / limit > 0.9;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }} role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={spent} aria-label={label ?? "Budget"}>
      <div className="bar" style={{ flex: 1 }}>
        <i style={{ width: `${s}%`, background: hot ? "var(--waiting)" : "var(--text-2)" }} />
        <i style={{ width: `${r}%`, background: "var(--text-3)", opacity: 0.45 }} />
      </div>
      {showText && (
        <span className="mo" style={{ color: "var(--text-3)", fontSize: 10.5, whiteSpace: "nowrap" }}>
          {money(spent)} of {money(limit)}
        </span>
      )}
    </div>
  );
}

export function Progress({ value, tone = "run" }: { value: number; tone?: Tone }) {
  return (
    <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <i style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: toneVar[tone] }} />
    </div>
  );
}

export function Empty({ icon = "spark", title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div style={{ padding: "40px 24px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "var(--text-2)" }}>
      <span style={{ width: 36, height: 36, borderRadius: 8, border: "1px dashed var(--line-strong)", display: "inline-flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)" }}>
        <Icon name={icon} />
      </span>
      <div style={{ color: "var(--text)", fontWeight: 500 }}>{title}</div>
      {children && <div style={{ maxWidth: 420, fontSize: 12.5 }}>{children}</div>}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 16 }} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: 14, width: `${90 - i * 12}%`, borderRadius: 4 }} />
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { id: T; label: ReactNode; count?: number }[]; value: T; onChange: (t: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} style={{ display: "flex", gap: 18, borderBottom: "1px solid var(--line)", overflowX: "auto", overflowY: "hidden", scrollbarWidth: "none" }}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          className="tab"
          style={{ flex: "none", whiteSpace: "nowrap" }}
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => {
            const i = tabs.findIndex((x) => x.id === value);
            if (e.key === "ArrowRight") onChange(tabs[(i + 1) % tabs.length].id);
            if (e.key === "ArrowLeft") onChange(tabs[(i - 1 + tabs.length) % tabs.length].id);
          }}
        >
          {t.label}
          {t.count !== undefined && <span className="mo" style={{ color: "var(--text-3)", fontSize: 10.5 }}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label }: { options: { id: T; label: ReactNode; icon?: IconName }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <span role="radiogroup" aria-label={label} className="seg">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}>
          {o.icon && <Icon name={o.icon} size={12} />}
          {o.label}
        </button>
      ))}
    </span>
  );
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      style={{
        width: 30,
        height: 18,
        borderRadius: 9,
        border: "1px solid var(--line-strong)",
        background: on ? "var(--signal)" : "var(--surface-3)",
        position: "relative",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        flex: "none",
        padding: 0,
      }}
    >
      <span style={{ position: "absolute", top: 2, left: on ? 14 : 2, width: 12, height: 12, borderRadius: 6, background: on ? "var(--on-signal)" : "var(--text-2)", transition: "left 120ms ease-out" }} />
    </button>
  );
}

export function Check({ on, onChange, label, children, disabled }: { on: boolean; onChange: (v: boolean) => void; label?: string; children?: ReactNode; disabled?: boolean }) {
  return (
    <label style={{ display: "inline-flex", alignItems: "flex-start", gap: 8, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.6 : 1 }}>
      <input type="checkbox" checked={on} disabled={disabled} aria-label={label} onChange={(e) => onChange(e.target.checked)} style={{ accentColor: "var(--signal)", marginTop: 2 }} />
      {children && <span>{children}</span>}
    </label>
  );
}

export function Section({ title, action, children, style }: { title: ReactNode; action?: ReactNode; children: ReactNode; style?: React.CSSProperties }) {
  return (
    <section style={style}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <h2 className="lb" style={{ margin: 0 }}>{title}</h2>
        <span style={{ flex: 1 }} />
        {action}
      </div>
      {children}
    </section>
  );
}

export function KV({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "7px 16px", margin: 0, fontSize: 12.5 }}>
      {rows.map(([k, v], i) => (
        <div key={i} style={{ display: "contents" }}>
          <dt style={{ color: "var(--text-3)" }}>{k}</dt>
          <dd style={{ margin: 0, minWidth: 0 }}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Marks a control whose effect is simulated in this prototype. */
export function SimNote({ children }: { children: ReactNode }) {
  return (
    <span className="mo" style={{ fontSize: 10.5, color: "var(--text-3)", display: "inline-flex", alignItems: "center", gap: 5 }}>
      <Icon name="info" size={12} />
      {children}
    </span>
  );
}

export function PageHeader({ eyebrow, title, sub, actions }: { eyebrow?: ReactNode; title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header style={{ padding: "20px 28px 14px", display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 240 }}>
        {eyebrow && <div className="lb">{eyebrow}</div>}
        <h1 className="se" style={{ margin: eyebrow ? "6px 0 0" : 0, fontSize: 24, lineHeight: "30px" }}>{title}</h1>
        {sub && <div style={{ color: "var(--text-2)", marginTop: 6, maxWidth: 760 }}>{sub}</div>}
      </div>
      {actions && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>{actions}</div>}
    </header>
  );
}

export function Severity({ s }: { s: "critical" | "high" | "medium" | "low" }) {
  const tone: Tone = s === "critical" || s === "high" ? "crit" : s === "medium" ? "wait" : "idle";
  return (
    <span className="chip" style={{ color: toneVar[tone], background: "transparent", border: `1px solid ${toneVar[tone]}`, textTransform: "capitalize" }}>
      {s}
    </span>
  );
}
