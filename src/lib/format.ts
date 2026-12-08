import type { Location } from "@/data/types";

export const money = (n: number, digits = 0) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const range = (lo: number, hi: number) => (lo === hi ? money(lo) : `${money(lo)} to ${money(hi)}`);

export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export const locationLabel = (l: Location) => (l.kind === "cloud" ? `Cloud · ${l.label}` : l.kind === "local" ? `Local · ${l.device}` : "Policy decides");

export const pct = (part: number, whole: number) => (whole <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((part / whole) * 100))));

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(" ");
