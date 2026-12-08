"use client";
/*
 * Hash router. Every screen has a stable address that survives a reload and works inside the
 * hosted preview, where only a plain #name passes between the page and the address bar.
 * Segments are joined with hyphens; ids never contain one.
 *
 *   #home  #attention  #attention-at1  #projects  #new-project  #settings-execution
 *   #p-clinic-overview  #p-clinic-workbench-o2-plan  #p-clinic-work-w118
 *   #p-clinic-x-research-evidence  #p-clinic-activate-software  #p-clinic-capabilities-research
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode, type MouseEvent } from "react";
import type { Stage } from "@/data/types";

export type Surface =
  | "overview"
  | "workbench"
  | "work"
  | "artifacts"
  | "activity"
  | "agents"
  | "automations"
  | "integrations"
  | "capabilities"
  | "team"
  | "activate"
  | "x";

export type Route =
  | { name: "home" }
  | { name: "attention"; itemId?: string }
  | { name: "projects" }
  | { name: "new-project"; template?: string }
  | { name: "settings"; tab?: string }
  | { name: "library"; kind: "agents" | "catalog"; itemId?: string }
  | { name: "project"; projectId: string; surface: Surface; a?: string; b?: string; c?: string };

/** Same rule as `slug` in lib/nav, kept here so the router has no dependency on the catalog. */
const slugId = (id: string) => id.replace(/[^A-Za-z0-9]/g, "").toLowerCase();

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, "");
  const seg = h.split("-").filter(Boolean);
  if (!seg.length || seg[0] === "home") return { name: "home" };
  if (seg[0] === "attention") return { name: "attention", itemId: seg[1] };
  if (seg[0] === "projects") return { name: "projects" };
  if (seg[0] === "new" && seg[1] === "project") return { name: "new-project", template: seg[2] };
  if (seg[0] === "settings") return { name: "settings", tab: seg[1] };
  if (seg[0] === "library") return { name: "library", kind: seg[1] === "catalog" ? "catalog" : "agents", itemId: seg[2] };
  if (seg[0] === "p" && seg[1]) {
    const surface = (seg[2] ?? "overview") as Surface;
    return { name: "project", projectId: seg[1], surface, a: seg[3], b: seg[4], c: seg[5] };
  }
  return { name: "home" };
}

export function toHash(r: Route): string {
  switch (r.name) {
    case "home":
      return "home";
    case "attention":
      return r.itemId ? `attention-${r.itemId}` : "attention";
    case "projects":
      return "projects";
    case "new-project":
      return r.template ? `new-project-${r.template}` : "new-project";
    case "settings":
      // a bare #settings is reserved by the hosted preview's viewer
      return `settings-${r.tab ?? "profile"}`;
    case "library":
      return ["library", r.kind, r.itemId].filter(Boolean).join("-");
    case "project":
      return ["p", r.projectId, r.surface, r.a, r.b, r.c].filter(Boolean).join("-");
  }
}

/** Convenience builders. */
export const R = {
  home: (): Route => ({ name: "home" }),
  attention: (itemId?: string): Route => ({ name: "attention", itemId }),
  projects: (): Route => ({ name: "projects" }),
  newProject: (template?: string): Route => ({ name: "new-project", template }),
  settings: (tab?: string): Route => ({ name: "settings", tab }),
  library: (kind: "agents" | "catalog", itemId?: string): Route => ({ name: "library", kind, itemId }),
  p: (projectId: string, surface: Surface = "overview", a?: string, b?: string, c?: string): Route => ({ name: "project", projectId, surface, a, b, c }),
  wb: (projectId: string, objectiveId?: string, stage?: Stage): Route => ({ name: "project", projectId, surface: "workbench", a: objectiveId, b: stage }),
  /** Capability and view ids are slugged: manifest ids may contain hyphens, which the hash uses as a separator. */
  view: (projectId: string, capId: string, viewId: string): Route => ({ name: "project", projectId, surface: "x", a: slugId(capId), b: slugId(viewId) }),
};

interface RouterValue {
  route: Route;
  hash: string;
  go: (r: Route | string) => void;
  back: () => void;
}

const RouterCtx = createContext<RouterValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [hash, setHash] = useState<string>("home");

  useEffect(() => {
    const read = () => setHash(window.location.hash.replace(/^#/, "") || "home");
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const go = useCallback((r: Route | string) => {
    const next = typeof r === "string" ? r : toHash(r);
    if (window.location.hash.replace(/^#/, "") === next) return;
    window.location.hash = next;
  }, []);

  const back = useCallback(() => window.history.back(), []);

  return <RouterCtx.Provider value={{ route: parseHash(hash), hash, go, back }}>{children}</RouterCtx.Provider>;
}

export function useRouter(): RouterValue {
  const v = useContext(RouterCtx);
  if (!v) throw new Error("useRouter outside RouterProvider");
  return v;
}

/** An anchor that navigates by hash, so middle-click and copy link still work. */
export function Link({
  to,
  children,
  className,
  style,
  onClick,
  title,
  current,
  ...rest
}: {
  to: Route | string;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void;
  title?: string;
  current?: boolean;
  "aria-label"?: string;
}) {
  const href = "#" + (typeof to === "string" ? to : toHash(to));
  return (
    <a href={href} className={className} style={style} onClick={onClick} title={title} aria-current={current ? "page" : undefined} {...rest}>
      {children}
    </a>
  );
}
