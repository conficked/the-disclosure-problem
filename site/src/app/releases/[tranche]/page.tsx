import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { notFound } from "next/navigation";
import { LedgerNotes, RecordLedger } from "@/components/RecordLedger";
import { Section } from "@/components/Section";
import { getDb } from "@/db/client";
import { formatBytes, pad2 } from "@/lib/format";
import { recordsByTranche, type RecordListItem } from "@/lib/queries/records";
import { getRelease } from "@/lib/queries/releases";

type Params = { params: Promise<{ tranche: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { tranche } = await params;
  const n = tranche.padStart(2, "0");
  return pageMeta(`tranche ${n}`, `/releases/${tranche}`, `every record in tranche ${n} of the U.S. government's UAP releases.`);
}

export default async function TranchePage({ params }: Params) {
  const { tranche } = await params;
  if (!/^\d{1,3}$/.test(tranche)) notFound();
  const db = getDb();
  const [release, rows] = await Promise.all([getRelease(db, Number(tranche)), recordsByTranche(db, Number(tranche))]);
  if (!release) notFound();
  const byType = new Map<string, RecordListItem[]>();
  for (const r of rows) byType.set(r.type ?? "other", [...(byType.get(r.type ?? "other") ?? []), r]);
  return (
    <main>
      <div className="crumbs dim"><a href="/releases">releases</a> / tranche {pad2(release.tranche)}</div>
      <h1>tranche {pad2(release.tranche)} · {release.releaseDate}</h1>
      <p className="lede">
        {release.recordCount} records · {release.hostedMediaCount} files archived ({formatBytes(release.hostedMediaBytes)})
        {release.missingMediaCount ? ` · ${release.missingMediaCount} not yet archived` : ""}
      </p>
      {[...byType].map(([type, list], i) => (
        <Section key={type} n={i + 1} title={`${type.toLowerCase()} · ${list.length}`}>
          <RecordLedger rows={list} />
        </Section>
      ))}
      <LedgerNotes />
    </main>
  );
}
