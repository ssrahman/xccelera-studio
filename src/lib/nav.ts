/*
 * Navigation resolver (Spec 6.3). The project sidebar renders whatever this returns and holds no
 * logic of its own. Inputs: active capabilities in activation order, their `nav` contributions,
 * bound resources (for `when` conditions) and the person's hidden views.
 */
import { capById } from "@/data/capabilities";
import type { CapId, Marker, Project, ResourceKind, ViewKind } from "@/data/types";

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

/** Views backed by artifact types count artifacts; the rest count their rows. */
export const VIEW_ARTIFACT_TYPES: Partial<Record<ViewKind, string[]>> = {
  reports: ["research.report"],
  briefs: ["design.brief"],
  prototypes: ["design.prototype"],
  architecture: ["software.adr", "software.api_spec"],
  changes: ["software.change"],
  analyses: ["data.analysis"],
};

export function viewCount(project: Project, id: ViewKind): number | undefined {
  const rows = project.views[id]?.rows.length;
  if (rows) return rows;
  const types = VIEW_ARTIFACT_TYPES[id];
  if (types) {
    const n = project.artifacts.filter((a) => types.includes(a.type)).length;
    return n || undefined;
  }
  return undefined;
}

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
    for (const n of cap.nav) {
      if (n.whenResource && !bound.has(n.whenResource)) {
        missing.set(n.whenResource, [...(missing.get(n.whenResource) ?? []), n.label]);
        hidden.push({ id: n.id, label: n.label, reason: `needs ${KIND_LABEL[n.whenResource]}` });
        continue;
      }
      if (project.hiddenViews.includes(`${cap.id}.${n.id}`)) {
        hidden.push({ id: n.id, label: n.label, reason: "you hid it" });
        continue;
      }
      entries.push({ id: n.id, label: n.label, count: viewCount(project, n.id), isNew: newEntries.includes(`${cap.id}.${n.id}`) });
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

/** Capability ids may contain hyphens (clinic-sms); routes carry this slug instead. */
export const capSlug = (id: string) => id.replace(/-/g, "");
export const capFromSlug = (s?: string): CapId | undefined => (s ? (["core", "research", "design", "software", "data", "legal", "clinic-sms", "github", "opencode"] as CapId[]).find((c) => capSlug(c) === s) : undefined);
