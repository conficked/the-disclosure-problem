import type { Metadata } from "next";
import { ClaimScoreboard } from "@/components/ClaimScoreboard";
import { DecadeBars } from "@/components/DecadeBars";
import { Featured } from "@/components/Featured";
import { JsonLd } from "@/components/JsonLd";
import { LedgerNotes, RecordLedger } from "@/components/RecordLedger";
import { Section } from "@/components/Section";
import { VerdictBadge } from "@/components/VerdictBadge";
import { getDb } from "@/db/client";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/config";
import { pad2 } from "@/lib/format";
import { IMAGE } from "@/lib/meta";
import { claimScoreboard, recentClaims } from "@/lib/queries/claims";
import { recentFindings } from "@/lib/queries/findings";
import { listHearings } from "@/lib/queries/hearings";
import { randomFeature, recordsByTranche, recordsPerDecade, type RecordListItem } from "@/lib/queries/records";
import { listReleases } from "@/lib/queries/releases";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: SITE_NAME, title: SITE_NAME, description: SITE_DESCRIPTION, url: "/", images: [IMAGE] },
};

// The featured record is a fresh random pick per visit, so this page must never come from the page cache.
export const dynamic = "force-dynamic";

const HOME_ROWS = 10;

type FeedItem = { date: string; kind: string; href: string; text: React.ReactNode };

export default async function Home() {
  const db = getDb();
  const releases = await listReleases(db);
  const latest = releases[0];
  const [records, feature, perDecade, score, claims, findings, hearings] = await Promise.all([
    recordsByTranche(db, latest.tranche),
    randomFeature(db),
    recordsPerDecade(db),
    claimScoreboard(db),
    recentClaims(db, 8),
    recentFindings(db, 6),
    listHearings(db),
  ]);

  const byType = new Map<string, RecordListItem[]>();
  for (const r of records) byType.set(r.type ?? "other", [...(byType.get(r.type ?? "other") ?? []), r]);

  const feed: FeedItem[] = [
    ...claims.map((c) => ({
      date: c.claimDate ?? "", kind: "claim", href: `/claims/${c.claimId}`,
      text: <>{c.personName}: <VerdictBadge status={c.verificationStatus} /></>,
    })),
    ...findings.map((f) => ({ date: f.documentDate ?? "", kind: "finding", href: `/findings/${f.findingId}`, text: f.title })),
    ...hearings.slice(0, 4).map((h) => ({
      date: h.hearingDate, kind: "hearing", href: `/hearings/${h.hearingId}`, text: `${h.body ?? "hearing"}: ${h.title ?? ""}`,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <main>
      <h1 className="sr-only">the disclosure problem</h1>
      <JsonLd data={{
        "@type": "Dataset", name: "The Disclosure Problem: official UFO/UAP records and claims", url: SITE_URL, description: SITE_DESCRIPTION,
        keywords: ["UAP", "UFO", "UAP disclosure", "AARO", "Project Blue Book", "whistleblowers", "congressional hearings", "declassified records"],
        license: "https://creativecommons.org/publicdomain/zero/1.0/", isAccessibleForFree: true,
        creator: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
      }} />
      <div className="hero">
        {feature ? <Featured record={feature} /> : null}
        <DecadeBars decades={perDecade.decades} undated={perDecade.undated} />
      </div>

      <Section n={1} title="latest release" id="latest"
        aside={<>tranche {pad2(latest.tranche)} · {latest.releaseDate} · <a href={`/releases/${latest.tranche}`}>ledger</a> · <a href="/releases">all {releases.length}</a></>}>
        {[...byType].map(([type, rows]) => (
          <div key={type}>
            <RecordLedger caption={`${type.toLowerCase()} · ${rows.length}`} rows={rows.slice(0, HOME_ROWS)} />
            {rows.length > HOME_ROWS ? (
              <p className="ledger-more"><a href={`/records?tranche=${latest.tranche}&type=${type}`} rel="nofollow">see all {rows.length} {type.toLowerCase()} records →</a></p>
            ) : null}
          </div>
        ))}
        <LedgerNotes />
      </Section>

      <Section n={2} title="claims scoreboard" id="claims" aside={<a href="/claims">claims board</a>}>
        <ClaimScoreboard {...score} />
      </Section>

      <Section n={3} title="recent activity" id="recent">
        <ul className="feed">
          {feed.map((f) => (
            <li key={f.href}>
              <span>{f.date || "undated"}</span>
              <span className="kind dim">{f.kind}</span>
              <a className="what" href={f.href}>{f.text}</a>
            </li>
          ))}
        </ul>
      </Section>
    </main>
  );
}
