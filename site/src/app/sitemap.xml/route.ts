import { getDb } from "@/db/client";
import { claims, hearings, officialFindings, people, records, releases } from "@/db/schema";
import { SITE_URL } from "@/lib/config";
import { listCases } from "@/lib/queries/cases";

const STATIC = ["/", "/releases", "/records", "/videos", "/cases", "/claims", "/people", "/hearings", "/findings", "/about/method", "/about/api", "/about/privacy"];

export async function GET() {
  const db = getDb();
  const [r, c, p, h, f, t, cs] = await Promise.all([
    db.select({ id: records.slug }).from(records),
    db.select({ id: claims.claimId }).from(claims),
    db.select({ id: people.personId }).from(people),
    db.select({ id: hearings.hearingId }).from(hearings),
    db.select({ id: officialFindings.findingId }).from(officialFindings),
    db.select({ id: releases.tranche }).from(releases),
    listCases(db),
  ]);
  const paths = [
    ...STATIC,
    ...t.map((x) => `/releases/${x.id}`),
    ...cs.map((x) => `/cases/${x.id}`),
    ...h.map((x) => `/hearings/${x.id}`),
    ...f.map((x) => `/findings/${x.id}`),
    ...p.map((x) => `/people/${x.id}`),
    ...c.map((x) => `/claims/${x.id}`),
    ...r.map((x) => `/records/${x.id}`),
  ];
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
    .map((u) => `<url><loc>${esc(SITE_URL + encodeURI(u))}</loc></url>`)
    .join("\n")}\n</urlset>\n`;
  return new Response(body, { headers: { "content-type": "application/xml", "cache-control": "public, max-age=86400" } });
}
