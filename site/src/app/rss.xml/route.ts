import { getDb } from "@/db/client";
import { renderRssFeed, stripOuterQuotes, type RssItem } from "@/lib/api";
import { cached } from "@/lib/cached";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/config";
import { recentClaims } from "@/lib/queries/claims";
import { recentFindings } from "@/lib/queries/findings";
import { getSiteMeta, listReleases } from "@/lib/queries/releases";

export async function GET() {
  const xml = await cached("rss:v1", async () => {
    const db = getDb();
    const [meta, releases, findings, claims] = await Promise.all([
      getSiteMeta(db),
      listReleases(db),
      recentFindings(db, 10),
      recentClaims(db, 15),
    ]);

    const items: RssItem[] = [
      ...releases.map((r) => {
        const mix = Object.entries(r.types).map(([k, v]) => `${v} ${k}`).join(", ");
        return {
          title: `PURSUE Release ${String(r.tranche).padStart(2, "0")}: ${r.recordCount} records (${mix})`,
          link: `${SITE_URL}/releases/${r.tranche}`,
          guid: `tdp:release:${r.tranche}`,
          category: "release",
          pubDate: r.releaseDate,
          description: `Official war.gov PURSUE tranche ${r.tranche} archived on ${SITE_NAME}: ${r.recordCount} records (${mix}).`,
        };
      }),
      ...findings.map((f) => ({
        title: `Official finding: ${f.title}${f.issuingBody ? ` (${f.issuingBody})` : ""}`,
        link: `${SITE_URL}/findings/${encodeURIComponent(f.findingId)}`,
        guid: `tdp:finding:${f.findingId}`,
        category: "finding",
        pubDate: f.documentDate,
        description: `${f.issuingBody ? `${f.issuingBody}: ` : ""}${f.title}`,
      })),
      ...claims.map((c) => {
        const cleanQuote = stripOuterQuotes(c.quoteText);
        const evLabel = c.nTotal === 1 ? "1 evidence row" : `${c.nTotal} evidence rows`;
        return {
          title: `Claim [${c.verificationStatus}]: ${c.personName}: ${cleanQuote.slice(0, 110)}${cleanQuote.length > 110 ? "..." : ""}`,
          link: `${SITE_URL}/claims/${encodeURIComponent(c.claimId)}`,
          guid: `tdp:claim:${c.claimId}`,
          category: "claim",
          pubDate: c.claimDate,
          description: `${c.personName} (${c.verificationStatus}, ${evLabel}): "${cleanQuote}"`,
        };
      }),
    ];

    items.sort((a, b) => (b.pubDate ?? "").localeCompare(a.pubDate ?? ""));

    return renderRssFeed({
      title: SITE_NAME,
      description: SITE_DESCRIPTION,
      builtAt: meta.built_at,
      items: items.slice(0, 40),
    });
  });

  return new Response(xml, {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
