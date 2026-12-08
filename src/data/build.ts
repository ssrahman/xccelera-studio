import type { ActivityLine, Location, ParticipantRef, PlanStep, StepStatus } from "./types";

export const person = (id: string): ParticipantRef => ({ kind: "person", id });
export const ag = (id: string): ParticipantRef => ({ kind: "agent", id });

export const cloud = (label = "eu-1"): Location => ({ kind: "cloud", label });
export const local = (device: string): Location => ({ kind: "local", device });
export const policy: Location = { kind: "policy" };

export function step(
  s: Partial<PlanStep> &
    Pick<PlanStep, "id" | "n" | "phase" | "title" | "workType" | "capId" | "assignee" | "estimate"> & { status?: StepStatus },
): PlanStep {
  return {
    evaluators: [],
    location: cloud(),
    dependsOn: [],
    status: "proposed",
    spent: 0,
    script: [],
    progress: 0,
    activity: [],
    ...s,
  };
}

export const line = (t: string, kind: ActivityLine["kind"], text: string, policyId?: string): ActivityLine => ({ t, kind, text, policy: policyId });
