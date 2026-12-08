/*
 * Navigation resolver (Spec 6.3). The project sidebar renders whatever this returns and holds no
 * logic of its own. Inputs: active capabilities in activation order, their `nav` contributions,
 * bound resources (for `when` conditions) and the person's hidden views.
 */
import { CAPABILITIES, capById } from "@/data/capabilities";
import type { CapId, Marker, NavContribution, Project, ResourceKind, ViewKind } from "@/data/types";

export interface NavEntry {
  id: ViewKind;
  label: string;
  count?: number;
  isNew: boolean;
}

export interface NavGroup {
  capId: CapId;
  name: string;
  marker: Marker;
  entries: NavEntry[];
  overflow: NavEntry[];
  hidden: { id: ViewKind; label: string; reason: string }[];
  missing: { kind: ResourceKind; labels: string[] }[];
}

const KIND_LABEL: Record<ResourceKind, string> = {
  "source-collection": "a source collection",
  dataset: "a dataset",
  repository: "a repository",
  environment: "an environment",
  "design-folder": "a design folder",
  "deploy-target": "a deployment target",
  "document-folder": "a document folder",
  channel: "a channel",
};
export const resourceKindLabel = (k: ResourceKind) => KIND_LABEL[k];
/** "Source collection", for table cells and pickers. */
export const resourceKindName = (k: ResourceKind) => KIND_LABEL[k].replace(/^an? /, "").replace(/^./, (c) => c.toUpperCase());

/** Where a project keeps a contributed view's records: namespaced, so two capabilities never share one. */
export const viewKey = (capId: CapId, viewId: ViewKind) => `${capId}.${viewId}`;

/** Records for a view, or the artifacts its manifest binds it to (Spec 12.3 view contract). */
export function viewCount(project: Project, capId: CapId, nav: NavContribution): number | undefined {
  const rows = project.views[viewKey(capId, nav.id)]?.rows.length;
  if (rows) return rows;
  if (nav.artifactTypes) {
    const n = project.artifacts.filter((a) => nav.artifactTypes!.includes(a.type)).length;
    return n || undefined;
  }
  return undefined;
}

/** Spec 6.3 step 6: manifest order, then title. Entries without an order follow those with one. */
const byOrder = (a: NavContribution, b: NavContribution) => (a.order ?? 1e6) - (b.order ?? 1e6) || 0;

export const MAX_ENTRIES = 7;

export function resolveNav(project: Project, newEntries: string[] = []): NavGroup[] {
  const bound = new Set(project.resources.map((r) => r.kind));
  const groups: NavGroup[] = [];
  for (const ac of project.capabilities) {
    if (ac.status !== "active") continue;
    const cap = capById(ac.capId);
    if (!cap.nav.length) continue;
    const entries: NavEntry[] = [];
    const hidden: NavGroup["hidden"] = [];
    const missing = new Map<ResourceKind, string[]>();
    for (const n of [...cap.nav].sort(byOrder)) {
      if (n.whenResource && !bound.has(n.whenResource)) {
        missing.set(n.whenResource, [...(missing.get(n.whenResource) ?? []), n.label]);
        hidden.push({ id: n.id, label: n.label, reason: `needs ${KIND_LABEL[n.whenResource]}` });
        continue;
      }
      if (project.hiddenViews.includes(viewKey(cap.id, n.id))) {
        hidden.push({ id: n.id, label: n.label, reason: "you hid it" });
        continue;
      }
      entries.push({ id: n.id, label: n.label, count: viewCount(project, cap.id, n), isNew: newEntries.includes(viewKey(cap.id, n.id)) });
    }
    groups.push({
      capId: cap.id,
      name: cap.name,
      marker: cap.marker,
      entries: entries.slice(0, MAX_ENTRIES),
      overflow: entries.slice(MAX_ENTRIES),
      hidden,
      missing: Array.from(missing.entries()).map(([kind, labels]) => ({ kind, labels })),
    });
  }
  return groups;
}

export const markerVar = (m: Marker | string): string =>
  ({
    software: "var(--cap-software)",
    research: "var(--cap-research)",
    design: "var(--cap-design)",
    data: "var(--cap-data)",
    legal: "var(--cap-legal)",
    core: "var(--text-3)",
  })[m] ?? "var(--text-3)";

export const capMarker = (capId: CapId | "workspace" | string) => (capId === "workspace" ? "var(--text-3)" : markerVar(capById(capId).marker));

/** Resource kinds contain hyphens, which the hash router uses as a separator. */
export const kindSlug = (k: ResourceKind) => k.replace(/-/g, "");
export const kindFromSlug = (s?: string): ResourceKind | undefined => (Object.keys(KIND_LABEL) as ResourceKind[]).find((k) => kindSlug(k) === s);

/**
 * Route segments are joined with hyphens, and manifest ids may contain one (a `design-reviews`
 * view, a `clinic-sms` capability). Routes carry this slug, and the ids are found again by
 * matching slugs against the manifests, so no id list lives in the shell.
 */
export const slug = (id: string) => id.replace(/[^A-Za-z0-9]/g, "").toLowerCase();
export const capSlug = slug;
export const capFromSlug = (s?: string): CapId | undefined => (s ? CAPABILITIES.find((c) => slug(c.id) === s)?.id : undefined);
export const navFromSlug = (capId: CapId, s?: string): NavContribution | undefined => (s ? capById(capId).nav.find((n) => slug(n.id) === s) : undefined);
