import { asc, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { aaroDocuments, agencyReports, claimEvidence, officialFindings, records } from "@/db/schema";
import { claimsByIds } from "./claims";

export async function listFindings(db: Db) {
  return db.select({
    findingId: officialFindings.findingId, title: officialFindings.title, issuingBody: officialFindings.issuingBody,
    documentDate: officialFindings.documentDate, documentType: officialFindings.documentType,
    nClaims: sql<number>`(SELECT count(DISTINCT ce.claim_id) FROM claim_evidence ce WHERE ce.source_url = official_findings.source_url)`,
  }).from(officialFindings).orderBy(desc(officialFindings.documentDate));
}

// related_existing is a soft 'table:id' pointer written by the Atlas loader.
function parsePointer(p: string | null): { table: string; id: number } | null {
  const m = p?.match(/^(agency_reports|aaro_documents):(\d+)$/);
  return m ? { table: m[1], id: Number(m[2]) } : null;
}

export async function getFinding(db: Db, findingId: string) {
  const [finding] = await db.select().from(officialFindings).where(eq(officialFindings.findingId, findingId));
  if (!finding) return null;
  const pointer = parsePointer(finding.relatedExisting);
  const [evidence, related, hosted] = await Promise.all([
    db.select({ claimId: claimEvidence.claimId, relationship: claimEvidence.relationship, excerpt: claimEvidence.excerpt })
      .from(claimEvidence).where(eq(claimEvidence.sourceUrl, finding.sourceUrl)).orderBy(asc(claimEvidence.claimId)),
    pointer?.table === "agency_reports"
      ? db.select({ id: agencyReports.id, title: agencyReports.title, url: agencyReports.url, pdfPages: agencyReports.pdfPages })
        .from(agencyReports).where(eq(agencyReports.id, pointer.id))
      : pointer?.table === "aaro_documents"
        ? db.select({ id: aaroDocuments.id, title: aaroDocuments.title, url: aaroDocuments.url, pdfPages: aaroDocuments.pdfPages })
          .from(aaroDocuments).where(eq(aaroDocuments.id, pointer.id))
        : Promise.resolve([]),
    finding.recordSlug
      ? db.select({ slug: records.slug, title: records.title }).from(records).where(eq(records.slug, finding.recordSlug))
      : Promise.resolve([]),
  ]);
  const claimList = await claimsByIds(db, [...new Set(evidence.map((e) => e.claimId))]);
  const relationshipByClaim = new Map(evidence.map((e) => [e.claimId, e.relationship]));
  return {
    finding,
    relatedDocument: related[0] ? { ...related[0], table: pointer!.table } : null,
    hostedRecord: hosted[0] ?? null,
    claims: claimList.map((c) => ({ ...c, relationship: relationshipByClaim.get(c.claimId) ?? null })),
  };
}

export async function recentFindings(db: Db, limit = 10) {
  return db.select({
    findingId: officialFindings.findingId, title: officialFindings.title, issuingBody: officialFindings.issuingBody,
    documentDate: officialFindings.documentDate,
  }).from(officialFindings).orderBy(desc(officialFindings.documentDate)).limit(limit);
}
