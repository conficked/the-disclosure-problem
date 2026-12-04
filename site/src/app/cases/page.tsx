import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { Ledger } from "@/components/Ledger";
import { getDb } from "@/db/client";
import { listCases } from "@/lib/queries/cases";

export const metadata: Metadata = pageMeta("UAP video cases", "/cases", "the best-known UFO and UAP videos, from the Tic Tac, GoFast and Gimbal to the USS Omaha sphere, with the footage, official analysis, hearings and claims for each.");

export default async function CasesPage() {
  const cases = await listCases(getDb());
  return (
    <main>
      <h1 className="page-h">cases</h1>
      <p className="lede">
        the best-known UAP videos, one page each: the footage, any official analysis, the hearings that discussed it, and
        every claim on the board about it, in date order. a case page sets the record and the claims side by side; it
        does not rule between them.
      </p>
      <p className="lede">
        they include the three Navy UFO videos the Pentagon released in 2020 (the Nimitz "Tic Tac" FLIR1, GoFast and Gimbal),
        and later footage such as the Aguadilla thermal video, the USS Omaha sphere and the USS Russell "pyramids".
      </p>
      <Ledger
        rows={cases}
        rowKey={(c) => c.id}
        columns={[
          { key: "date", label: "date", className: "nowrap", render: (c) => c.date ?? "undated" },
          { key: "case", label: "case", className: "main", render: (c) => <a href={`/cases/${c.id}`}>{c.title}</a> },
          { key: "place", label: "where", render: (c) => c.place },
          { key: "aaro", label: "AARO analysis", render: (c) => (c.analyses.length ? "published" : <span className="dim">none on file</span>) },
          { key: "claims", label: "claims", className: "nowrap", render: (c) => c.claim_ids.length || <span className="dim">0</span> },
        ]}
      />
    </main>
  );
}
