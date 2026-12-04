import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { Ledger } from "@/components/Ledger";
import { getDb } from "@/db/client";
import { listHearings } from "@/lib/queries/hearings";

export const metadata: Metadata = pageMeta("hearings", "/hearings", "U.S. congressional hearings on UAP, with witnesses, sworn status where the record shows it, and the claims made there.");

export default async function HearingsPage() {
  const hearings = await listHearings(getDb());
  return (
    <main>
      <h1 className="page-h">hearings</h1>
      <p className="lede">congressional hearings on UAP, with witnesses, sworn status where the record shows it, and the claims made there.</p>
      <Ledger
        rows={hearings}
        rowKey={(h) => h.hearingId}
        columns={[
          { key: "date", label: "date", className: "nowrap", render: (h) => h.hearingDate },
          { key: "body", label: "body", render: (h) => h.body },
          { key: "title", label: "title", className: "main", render: (h) => <a href={`/hearings/${h.hearingId}`}>{h.title}</a> },
          { key: "type", label: "type", render: (h) => h.hearingType?.replace(/_/g, " ") },
          { key: "w", label: "on file", render: (h) => `${h.nWitnesses} people` },
        ]}
      />
    </main>
  );
}
