import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { BREAKDOWN_VERDICTS } from "@/lib/config";
import { Ledger } from "@/components/Ledger";
import { getDb } from "@/db/client";
import { listBreakdowns } from "@/lib/queries/breakdowns";

export const metadata: Metadata = pageMeta("video breakdowns", "/breakdowns", "the site's own physics breakdowns of UAP videos: every input, assumption and error bar, kept apart from official findings.");

export default async function BreakdownsPage() {
  const rows = await listBreakdowns(getDb());
  return (
    <main>
      <h1 className="page-h">breakdowns</h1>
      <p className="lede">
        our own math on the videos, not an official finding. each page lists its inputs and where they came from, its
        assumptions, its error bars and a script that reproduces it. a result lands on one of three verdicts.
      </p>
      <Ledger
        rows={rows}
        rowKey={(b) => b.id}
        columns={[
          { key: "video", label: "breakdown", className: "main", render: (b) => <a href={`/breakdowns/${b.id}`}>{b.title}</a> },
          { key: "verdict", label: "verdict", render: (b) => { const v = BREAKDOWN_VERDICTS[b.verdict]; return <span className="verdict"><span className="g" aria-hidden="true">{v.glyph}</span>{v.label}</span>; } },
          { key: "official", label: "official", render: (b) => <span className="dim">{b.official.line}</span> },
        ]}
      />
    </main>
  );
}
