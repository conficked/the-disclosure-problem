import type { Db } from "@/db/client";
import { metaJson } from "./records";

// The site's own physics breakdowns of videos. Hand-written in data/site/breakdowns.json and
// checked against records, cases, findings and claims by prepare_site_data.py.
export type BreakdownVerdict = "fits_mundane" | "does_not_fit" | "not_enough_data";
export type BreakdownInput = { name: string; value: string; kind: "on-screen" | "official" | "measured" | "derived" | "assumed"; source: string };
export type BreakdownResult = { label: string; unit: string; value: number | null; low: number; high: number; axis: [number, number] };
export type Breakdown = {
  id: string;
  case: string;
  records: string[];
  claims: string[];
  title: string;
  analysed: string;
  verdict: BreakdownVerdict;
  verdict_line: string;
  official: { body: string; finding: string | null; line: string };
  inputs: BreakdownInput[];
  assumptions: string[];
  math: string[];
  results: BreakdownResult[];
  sensitivity: string[];
  comparisons: { who: string; reading: string; verdict: string }[];
  would_change: string[];
  script: string;
  sources: { title: string; url: string }[];
};

// Missing until the data with breakdowns is loaded: show none rather than fail the case pages.
export async function listBreakdowns(db: Db): Promise<Breakdown[]> {
  try {
    return await metaJson<Breakdown[]>(db, "breakdowns");
  } catch {
    return [];
  }
}

export async function getBreakdown(db: Db, id: string) {
  return (await listBreakdowns(db)).find((b) => b.id === id) ?? null;
}

export async function breakdownsForCase(db: Db, caseId: string) {
  return (await listBreakdowns(db)).filter((b) => b.case === caseId);
}
