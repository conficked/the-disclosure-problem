import { AsciiBar } from "@/components/AsciiBar";
import { EvidenceWall } from "@/components/EvidenceWall";
import { LedgerNotes, RecordLedger } from "@/components/RecordLedger";
import { Scope } from "@/components/Scope";
import { Section } from "@/components/Section";
import { VerdictBadge } from "@/components/VerdictBadge";
import { getDb } from "@/db/client";
import { formatBytes, formatCount, pad2 } from "@/lib/format";
import { recentClaims, wallClaims } from "@/lib/queries/claims";
import { recentFindings } from "@/lib/queries/findings";
import { listHearings } from "@/lib/queries/hearings";
import { recordsByTranche, scopePoints, type RecordListItem } from "@/lib/queries/records";
import { getSiteMeta, listReleases } from "@/lib/queries/releases";

type FeedItem = { date: string; kind: string; href: string; text: React.ReactNode };

export default async function Home() {
  const db = getDb();
  const releases = await listReleases(db);
  const latest = releases[0];
  const [records, points, wall, claims, findings, hearings, meta] = await Promise.all([
    recordsByTranche(db, latest.tranche),
    scopePoints(db),
    wallClaims(db),
    recentClaims(db, 8),
    recentFindings(db, 6),
    listHearings(db),
    getSiteMeta(db),
  ]);

  const byType = new Map<string, RecordListItem[]>();
  for (const r of records) byType.set(r.type ?? "other", [...(byType.get(r.type ?? "other") ?? []), r]);
  const total = releases.reduce((s, r) => s + r.recordCount, 0);
  const currentYear = Number((meta.latest_release_date ?? latest.releaseDate ?? "2026").slice(0, 4));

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
      <div className="hero">
        <Scope
          points={points}
          latestTranche={latest.tranche}
          currentYear={currentYear}
          releases={releases.map((r) => ({ tranche: r.tranche, releaseDate: r.releaseDate, recordCount: r.recordCount }))}
        />
        <div className="log">
          <span className="k">release log</span>
          <h1 className="big">tranche {pad2(latest.tranche)} · {latest.releaseDate}</h1>
          <table>
            <tbody>
              <tr><td>records added</td><td>{latest.recordCount}</td></tr>
              <tr><td>on file</td><td>{formatCount(total)} across {releases.length} tranches</td></tr>
              <tr><td>hosted</td><td>{formatBytes(latest.hostedMediaBytes)} this tranche</td></tr>
              <tr><td>not yet archived</td><td>{latest.missingMediaCount ? `${latest.missingMediaCount} files, official copy linked` : "none"}</td></tr>
              <tr><td>claims on the board</td><td>{wall.length}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <Section n={1} title="latest release" id="latest" aside={<a href={`/releases/${latest.tranche}`}>tranche {pad2(latest.tranche)} ledger</a>}>
        {[...byType].map(([type, rows]) => (
          <RecordLedger key={type} caption={`${type.toLowerCase()} · ${rows.length}`} rows={rows} />
        ))}
        <LedgerNotes />
      </Section>

      <Section n={2} title="evidence wall" id="wall" aside={<a href="/claims">claims board</a>}>
        <EvidenceWall claims={wall} />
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

      <Section n={4} title="tranches" id="tranches" aside={<a href="/releases">all releases</a>}>
        <AsciiBar
          label="Records per tranche"
          rows={[...releases].reverse().map((r) => ({ label: `${pad2(r.tranche)} ${r.releaseDate}`, value: r.recordCount }))}
        />
      </Section>
    </main>
  );
}
