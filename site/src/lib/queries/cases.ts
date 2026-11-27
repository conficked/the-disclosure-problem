import type { Db } from "@/db/client";
import { metaJson } from "./records";

export type CaseEvent = { date: string | null; kind: string; text: string; href: string | null };
export type CaseAnalysis = { slug: string; title: string; relation: string; assessment: string };
export type Case = {
  id: string;
  title: string;
  date: string | null;
  place: string;
  summary: string;
  records: string[];
  findings: string[];
  hearings: string[];
  analyses: CaseAnalysis[];
  claim_ids: string[];
  events: CaseEvent[];
};

export async function listCases(db: Db) {
  return metaJson<Case[]>(db, "cases");
}

export async function getCase(db: Db, id: string) {
  return (await listCases(db)).find((c) => c.id === id) ?? null;
}
