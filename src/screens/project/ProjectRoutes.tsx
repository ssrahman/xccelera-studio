"use client";
import type { Project } from "@/data/types";
import { useRouter } from "@/lib/router";
import { Workbench } from "../workbench/Workbench";
import { Activity } from "./Activity";
import { Activate } from "./Activate";
import { Agents } from "./Agents";
import { Artifacts } from "./Artifacts";
import { Automations } from "./Automations";
import { Capabilities } from "./Capabilities";
import { CapabilityView } from "./CapabilityView";
import { Integrations } from "./Integrations";
import { Overview } from "./Overview";
import { Team } from "./Team";
import { Work } from "./Work";

export function ProjectRoutes({ project }: { project: Project }) {
  const { route } = useRouter();
  if (route.name !== "project") return null;
  const k = `${project.id}-${route.surface}`;
  switch (route.surface) {
    case "workbench":
      return <Workbench key={k} project={project} />;
    case "work":
      return <Work key={k} project={project} />;
    case "artifacts":
      return <Artifacts key={k} project={project} />;
    case "activity":
      return <Activity key={k} project={project} />;
    case "agents":
      return <Agents key={k} project={project} />;
    case "automations":
      return <Automations key={k} project={project} />;
    case "integrations":
      return <Integrations key={k} project={project} />;
    case "capabilities":
      return <Capabilities key={k} project={project} />;
    case "activate":
      return <Activate key={`${k}-${route.a}`} project={project} />;
    case "team":
      return <Team key={k} project={project} />;
    case "x":
      return <CapabilityView key={`${k}-${route.a}-${route.b}`} project={project} />;
    default:
      return <Overview key={k} project={project} />;
  }
}
