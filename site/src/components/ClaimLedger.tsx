import { EVIDENCE_LABELS } from "@/lib/config";
import { Ledger } from "./Ledger";
import { VerdictBadge } from "./VerdictBadge";
import type { ClaimListItem } from "@/lib/queries/claims";

export function ClaimLedger({ rows, showPerson = true, stack }: { rows: ClaimListItem[]; showPerson?: boolean; stack?: boolean }) {
  return (
    <Ledger
      rows={rows}
      rowKey={(c) => c.claimId}
      stack={stack}
      columns={[
        { key: "date", label: "date", className: "nowrap", render: (c) => c.claimDate ?? "undated" },
        ...(showPerson ? [{ key: "person", label: "who", className: "nowrap", render: (c: ClaimListItem) => <a href={`/people/${c.personId}`}>{c.personName}</a> }] : []),
        {
          key: "quote", label: "claim", className: "main",
          render: (c) => <a href={`/claims/${c.claimId}`}>{c.quoteText.length > 160 ? `${c.quoteText.slice(0, 160)}…` : c.quoteText}</a>,
        },
        { key: "status", label: "status", render: (c) => <VerdictBadge status={c.verificationStatus} /> },
        {
          key: "evidence", label: "evidence", className: "nowrap",
          render: (c) => <span className={`e-${c.evidenceState}`}>{EVIDENCE_LABELS[c.evidenceState]}{c.statusBasisGap ? " ⚑" : ""}</span>,
        },
      ]}
    />
  );
}

export function ClaimLedgerNotes() {
  return (
    <p className="dim" style={{ fontSize: 12 }}>
      ⚑ status is corroborated or contradicted, but no supporting, contradicting, or official-finding evidence row is on file yet.
    </p>
  );
}
