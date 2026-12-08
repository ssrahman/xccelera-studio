"use client";
/*
 * Shell frame: top bar, sidebar (project spine or your work), main surface, toasts, Ask or jump,
 * shortcuts and global keys. Below 1024px the sidebar opens as a drawer.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { personById } from "@/data/people";
import { R, useRouter } from "@/lib/router";
import { useStore } from "@/state/store";
import { useUI } from "@/state/ui";
import { Icon } from "../ui/Icon";
import { Logo } from "../ui/Logo";
import { Dialog, Drawer } from "../ui/overlay";
import { Kbd, PersonAvatar } from "../ui/primitives";
import { CommandPalette } from "./CommandPalette";
import { HomeSidebar, ProjectSidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

function Toasts() {
  const { state, dispatch } = useStore();
  useEffect(() => {
    const timers = state.toasts.map((t) => window.setTimeout(() => dispatch({ type: "toast-dismiss", id: t.id }), t.ms ?? 4500));
    return () => timers.forEach((x) => window.clearTimeout(x));
  }, [state.toasts, dispatch]);
  return (
    <div aria-live="polite" style={{ position: "fixed", left: 16, bottom: 16, zIndex: 100, display: "flex", flexDirection: "column", gap: 8, maxWidth: "min(440px, calc(100vw - 32px))" }}>
      {state.toasts.map((t) => (
        <div key={t.id} role="status" className="fade-in" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 8, background: "var(--surface-2)", border: "1px solid var(--line-strong)", boxShadow: "var(--shadow)" }}>
          <Icon name={t.tone === "ok" ? "check" : t.tone === "warn" ? "tri" : "info"} size={15} style={{ color: t.tone === "ok" ? "var(--passed)" : t.tone === "warn" ? "var(--waiting)" : "var(--text-3)" }} />
          <span style={{ flex: 1 }}>{t.text}</span>
          {t.undo && (
            <button
              type="button"
              className="btn btn-sm btn-quiet"
              onClick={() => {
                dispatch(t.undo!.action as never);
                dispatch({ type: "toast-dismiss", id: t.id });
              }}
            >
              <Icon name="undo" size={13} />
              {t.undo.label}
            </button>
          )}
          <button type="button" className="ibtn ibtn-sm" aria-label="Dismiss" onClick={() => dispatch({ type: "toast-dismiss", id: t.id })}>
            <Icon name="x" size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}

export const SHORTCUTS: [string, string][] = [
  ["Cmd K or Ctrl K", "Ask or jump"],
  ["?", "This list"],
  ["G then H", "Home"],
  ["G then A", "My Attention"],
  ["G then P", "All projects"],
  ["G then W", "Workbench in the current project"],
  ["N", "New objective"],
  ["[", "Collapse or expand the sidebar"],
  ["]", "Collapse or expand the inspector"],
  ["1 to 6", "Workbench stages: Express, Plan, Run, Review, Deliver, Learn"],
  ["J and K", "My Attention: next and previous item"],
  ["A, E, R, D, S", "My Attention: approve, approve with edits, reject, delegate, snooze"],
  ["Esc", "Close the top layer"],
];

function ShortcutsDialog() {
  const ui = useUI();
  return (
    <Dialog open={ui.shortcuts} onClose={() => ui.setShortcuts(false)} title="Keyboard shortcuts" eyebrow="Help" width={480}>
      <table className="tb">
        <tbody>
          {SHORTCUTS.map(([k, v]) => (
            <tr key={k}>
              <td style={{ width: 150 }}>
                <Kbd>{k}</Kbd>
              </td>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  );
}

function SignedOut() {
  const ui = useUI();
  const { state } = useStore();
  const me = personById(state.persona);
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div className="pn" style={{ width: 380, padding: 28, display: "flex", flexDirection: "column", gap: 16, alignItems: "flex-start" }}>
        <Logo height={24} />
        <div className="se" style={{ fontSize: 22, lineHeight: "28px" }}>You are signed out.</div>
        <div style={{ color: "var(--text-2)" }}>Runs you started keep going in the cloud and anything that needs you waits in My Attention.</div>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => ui.setSignedOut(false)} data-autofocus>
          <PersonAvatar id={me.id} size={20} />
          Continue as {me.name}
        </button>
        <span className="mo" style={{ fontSize: 10.5, color: "var(--text-3)" }}>Simulated sign-in. The prototype has no accounts.</span>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { state } = useStore();
  const { route, go } = useRouter();
  const ui = useUI();
  const gPending = useRef(0);
  const project = route.name === "project" ? state.projects.find((p) => p.id === route.projectId) : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (ui.palette) ui.closePalette();
        else ui.openPalette();
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey || ui.palette || document.querySelector("[aria-modal=true]")) return;
      if (e.key === "?") {
        e.preventDefault();
        ui.setShortcuts(true);
      } else if (e.key === "g") {
        gPending.current = Date.now();
      } else if (Date.now() - gPending.current < 1200 && "hapw".includes(e.key)) {
        gPending.current = 0;
        if (e.key === "h") go(R.home());
        if (e.key === "a") go(R.attention());
        if (e.key === "p") go(R.projects());
        if (e.key === "w") go(project ? R.wb(project.id) : R.home());
      } else if (e.key === "n") {
        go(project ? R.wb(project.id, "new") : R.newProject());
      } else if (e.key === "[") {
        ui.setSidebar(!ui.sidebar);
      } else if (e.key === "]") {
        ui.setInspector(!ui.inspector);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ui, go, project]);

  if (ui.signedOut) return <SignedOut />;

  const sidebar = project ? <ProjectSidebar project={project} /> : <HomeSidebar />;

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "var(--ground)" }} data-density={state.density}>
      <a href="#main" className="sr-only focus:not-sr-only" style={{ position: "absolute", left: 8, top: 8, zIndex: 200 }}>
        Skip to content
      </a>
      <TopBar />
      <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
        {ui.sidebar && <div className="hide-md" style={{ display: "flex" }}>{sidebar}</div>}
        <main id="main" style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
          {children}
        </main>
      </div>
      <Drawer open={ui.navDrawer} onClose={() => ui.setNavDrawer(false)} title={project?.name ?? "Your work"} side="left" width={270}>
        {sidebar}
      </Drawer>
      <CommandPalette />
      <ShortcutsDialog />
      <Toasts />
    </div>
  );
}
