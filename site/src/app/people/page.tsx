import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { Ledger } from "@/components/Ledger";
import { getDb } from "@/db/client";
import { getPersonProfile, personInitials } from "@/lib/peopleProfiles";
import { listPeople } from "@/lib/queries/people";

export const metadata: Metadata = pageMeta("people in UAP disclosure", "/people", "UAP whistleblowers, Navy pilots, AARO officials and members of Congress: everyone whose statements are on the UAP claims board, plus witnesses from the congressional UFO hearings.");

export default async function PeoplePage() {
  const people = await listPeople(getDb());
  return (
    <main>
      <h1 className="page-h">people</h1>
      <p className="lede">everyone whose statements are on the claims board, plus members and witnesses from the hearings: UAP whistleblowers, Navy pilots who saw or filmed the Tic Tac, GoFast and Gimbal objects, AARO directors, intelligence officials, journalists, and the senators and representatives behind the UAP disclosure bills.</p>
      <Ledger
        rows={people}
        rowKey={(p) => p.personId}
        columns={[
          {
            key: "name",
            label: "name",
            className: "nowrap",
            render: (p) => {
              const prof = getPersonProfile(p.personId);
              const idx = prof?.portrait?.spriteIndex;
              return (
                <a className="people-row-name" href={`/people/${p.personId}`}>
                  {idx != null ? (
                    <span
                      className="avatar-sm avatar-sprite"
                      aria-hidden="true"
                      style={{ backgroundPosition: `${-(idx % 8) * 36}px ${-Math.floor(idx / 8) * 36}px` }}
                    />
                  ) : (
                    <span className="avatar-sm avatar-mono" aria-hidden="true">{personInitials(p.name)}</span>
                  )}
                  <span>{p.name}</span>
                </a>
              );
            },
          },
          { key: "affiliation", label: "affiliation", className: "main", render: (p) => p.affiliation },
          { key: "roles", label: "roles", render: (p) => p.roles.split(",").map((r) => r.trim().replace(/_/g, " ")).join(", ") },
          { key: "claims", label: "claims", tag: "claims", render: (p) => p.nClaims || <span className="dim">0</span> },
        ]}
      />
    </main>
  );
}
