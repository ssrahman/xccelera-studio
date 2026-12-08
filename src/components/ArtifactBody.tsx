"use client";
/* Renders an artifact body by kind: document, prototype frames, code diff, table or ADR. */
import type { Artifact } from "@/data/types";

export function Frames({ n, highlighted, caption, version }: { n: number; highlighted?: number; caption: string; version?: number }) {
  const shown = Math.min(3, n);
  const start = highlighted ? Math.max(1, Math.min(n - shown + 1, highlighted - 1)) : 1;
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${shown}, 1fr)`, gap: 10, padding: 12, borderRadius: 8, background: "var(--ground)" }}>
        {Array.from({ length: shown }).map((_, i) => {
          const idx = start + i;
          const hot = idx === highlighted;
          return (
            <div key={idx} aria-label={`Frame ${idx}`} style={{ aspectRatio: "9 / 16", borderRadius: 10, border: `1.5px solid ${hot ? "var(--critical)" : "var(--line-strong)"}`, background: "var(--surface-2)", padding: 8, display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ height: 6, width: "50%", borderRadius: 3, background: "var(--surface-3)" }} />
              {idx % 3 === 1 && (
                <>
                  <div style={{ height: "22%", borderRadius: 4, background: "var(--surface-3)" }} />
                  <div style={{ height: "14%", borderRadius: 4, background: "var(--surface-3)" }} />
                  <div style={{ marginTop: "auto", height: 14, borderRadius: 4, background: "var(--signal)" }} />
                </>
              )}
              {idx % 3 === 2 && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4 }}>
                  {Array.from({ length: 9 }).map((__, k) => (
                    <div key={k} style={{ height: 12, borderRadius: 2, background: k === 2 && version && version >= 3 ? "var(--signal)" : "var(--surface-3)", outline: k === 4 && version && version >= 3 ? "1.5px solid var(--running)" : undefined }} />
                  ))}
                </div>
              )}
              {idx % 3 === 0 && (
                <>
                  <div style={{ height: "30%", borderRadius: 4, background: "var(--surface-3)" }} />
                  <div style={{ height: 5, width: "70%", borderRadius: 3, background: "var(--surface-3)" }} />
                  <div style={{ marginTop: "auto", height: 14, borderRadius: 4, border: "1px solid var(--line-strong)" }} />
                </>
              )}
              <span className="mo" style={{ marginTop: 4, fontSize: 9.5, color: "var(--text-3)" }}>frame {idx}</span>
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 10 }}>{caption}</div>
    </div>
  );
}

export function ArtifactBody({ a }: { a: Artifact }) {
  const b = a.body;
  if (b.kind === "frames") return <Frames n={b.frames} highlighted={b.highlighted} caption={b.caption} version={a.version} />;
  if (b.kind === "doc")
    return (
      <article style={{ maxWidth: 720 }}>
        {b.sections.map((s) => (
          <section key={s.heading} style={{ marginBottom: 18 }}>
            <h3 className="se" style={{ fontSize: 20, margin: "0 0 6px", fontWeight: 400 }}>{s.heading}</h3>
            {s.paras.map((p, i) => (
              <p key={i} style={{ margin: "0 0 8px", color: "var(--text-2)", lineHeight: 1.6 }}>{p}</p>
            ))}
          </section>
        ))}
        {b.decisionNote && (
          <div className="pn" style={{ padding: 12, fontSize: 12.5 }}>
            <span className="mo" style={{ color: "var(--text-3)" }}>{b.decisionNote.id} </span>
            {b.decisionNote.text}
          </div>
        )}
      </article>
    );
  if (b.kind === "table")
    return (
      <div style={{ overflowX: "auto" }}>
        <table className="tb">
          <thead>
            <tr>
              {b.columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j} style={{ color: /not independent|weak|missing/i.test(c) ? "var(--critical)" : undefined }}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  if (b.kind === "diff")
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {b.files.map((f) => (
          <div key={f.path} className="pn" style={{ overflow: "hidden" }}>
            <div className="mo" style={{ display: "flex", gap: 10, padding: "8px 12px", borderBottom: "1px solid var(--line)", background: "var(--surface-2)" }}>
              <span style={{ flex: 1 }}>{f.path}</span>
              <span style={{ color: "var(--passed)" }}>+{f.add}</span>
              <span style={{ color: "var(--critical)" }}>-{f.del}</span>
            </div>
            <pre className="mo" style={{ margin: 0, padding: "8px 0", fontSize: 11.5, lineHeight: 1.6, overflowX: "auto" }}>
              {f.lines.map((l, i) => (
                <div key={i} style={{ padding: "0 12px", background: l.t === "+" ? "color-mix(in srgb, var(--passed) 12%, transparent)" : l.t === "-" ? "color-mix(in srgb, var(--critical) 12%, transparent)" : undefined, color: l.t === " " ? "var(--text-2)" : "var(--text)" }}>
                  {l.t} {l.s}
                </div>
              ))}
            </pre>
          </div>
        ))}
      </div>
    );
  return (
    <article style={{ maxWidth: 720, display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <span className="chip" style={{ color: b.status === "Accepted" ? "var(--passed)" : undefined }}>{b.status}</span>
      </div>
      <section>
        <div className="lb" style={{ marginBottom: 4 }}>Context</div>
        <p style={{ margin: 0, color: "var(--text-2)", lineHeight: 1.6 }}>{b.context}</p>
      </section>
      <section>
        <div className="lb" style={{ marginBottom: 4 }}>Decision</div>
        <p className="se" style={{ margin: 0, fontSize: 19, lineHeight: "26px" }}>{b.decision}</p>
      </section>
      <section>
        <div className="lb" style={{ marginBottom: 4 }}>Consequences</div>
        <ul style={{ listStyle: "disc", margin: 0, paddingLeft: 18, color: "var(--text-2)", lineHeight: 1.6 }}>
          {b.consequences.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </section>
    </article>
  );
}
