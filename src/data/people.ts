import type { Person, Workspace } from "./types";

/** Invented sample cast (Phase 3, Assumption A-01). Names only, never gendered pronouns. */
export const PEOPLE: Person[] = [
  { id: "nh", name: "Nadia Haddad", initials: "NH", hue: "var(--cap-research)", role: "Member", email: "nadia@halcyon.example" },
  { id: "lf", name: "Lena Fischer", initials: "LF", hue: "var(--cap-design)", role: "Member", email: "lena@halcyon.example" },
  { id: "tr", name: "Tomás Reyes", initials: "TR", hue: "var(--surface-3)", role: "Workspace admin", email: "tomas@halcyon.example" },
  { id: "ks", name: "Kenji Sato", initials: "KS", hue: "var(--cap-software)", role: "Member", email: "kenji@halcyon.example" },
];

export const personById = (id: string) => PEOPLE.find((p) => p.id === id) ?? PEOPLE[0];

export const WORKSPACES: Workspace[] = [
  { id: "product", name: "Product workspace", org: "Halcyon Labs", needsYou: true },
  { id: "strategy", name: "Strategy workspace", org: "Halcyon Labs", needsYou: false },
];
