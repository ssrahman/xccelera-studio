"use client";
/*
 * Workspace library, one link away from every project: the capability catalog and the agent
 * library. Both reuse the project surfaces without a project in scope.
 */
import { capFromSlug } from "@/lib/nav";
import { R, useRouter } from "@/lib/router";
import { AgentRegistry } from "./project/Agents";
import { CapabilityBrowser, NarrowPicker } from "./project/Capabilities";

export function Library() {
  const { route } = useRouter();
  if (route.name !== "library") return null;
  if (route.kind === "agents") return <AgentRegistry selected={route.itemId} base={(id) => R.library("agents", id)} />;
  const sel = capFromSlug(route.itemId);
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <NarrowPicker selected={sel} toRoute={(slug) => R.library("catalog", slug)} />
      <CapabilityBrowser selected={sel} base={(slug) => R.library("catalog", slug)} />
    </div>
  );
}
