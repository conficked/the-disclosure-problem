import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { Ledger } from "@/components/Ledger";
import { getDb } from "@/db/client";
import { listPeople } from "@/lib/queries/people";

export const metadata: Metadata = pageMeta("people", "/people", "everyone whose statements are on the UAP claims board, plus members and witnesses from the congressional hearings.");

export default async function PeoplePage() {
  const people = await listPeople(getDb());
  return (
    <main>
      <h1 className="page-h">people</h1>
      <p className="lede">everyone whose statements are on the claims board, plus members and witnesses from the hearings.</p>
      <Ledger
        rows={people}
        rowKey={(p) => p.personId}
        columns={[
          { key: "name", label: "name", className: "nowrap", render: (p) => <a href={`/people/${p.personId}`}>{p.name}</a> },
          { key: "affiliation", label: "affiliation", className: "main", render: (p) => p.affiliation },
          { key: "roles", label: "roles", render: (p) => p.roles.split(",").map((r) => r.trim().replace(/_/g, " ")).join(", ") },
          { key: "claims", label: "claims", tag: "claims", render: (p) => p.nClaims || <span className="dim">0</span> },
        ]}
      />
    </main>
  );
}
