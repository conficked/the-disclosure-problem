import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { Ledger } from "@/components/Ledger";
import { getDb } from "@/db/client";
import { listFindings } from "@/lib/queries/findings";

export const metadata: Metadata = pageMeta("findings", "/findings", "official UAP findings: reports, case resolutions and statements issued by government bodies.");

export default async function FindingsPage() {
  const findings = await listFindings(getDb());
  return (
    <main>
      <h1 className="page-h">official findings</h1>
      <p className="lede">reports, case resolutions, and statements issued by government bodies.</p>
      <Ledger
        rows={findings}
        rowKey={(f) => f.findingId}
        columns={[
          { key: "date", label: "date", className: "nowrap", render: (f) => f.documentDate ?? "undated" },
          { key: "title", label: "title", className: "main", render: (f) => <a href={`/findings/${f.findingId}`}>{f.title}</a> },
          { key: "body", label: "issued by", render: (f) => f.issuingBody },
          { key: "type", label: "type", render: (f) => f.documentType?.replace(/_/g, " ") },
          { key: "claims", label: "claims", tag: "claims", render: (f) => f.nClaims || <span className="dim">0</span> },
        ]}
      />
    </main>
  );
}
