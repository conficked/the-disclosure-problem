import { Ledger } from "./Ledger";
import { COLLECTIONS } from "@/lib/config";
import { Redacted } from "./Redacted";
import { formatIncidentDate, formatIncidentDateShort, pad2 } from "@/lib/format";
import type { RecordListItem } from "@/lib/queries/records";

const ID_PREFIX = /^[A-Z]{2,10}-UAP-[A-Z]{0,3}\d+[A-Za-z]?[\s,\-–]*/;

export function shortTitle(title: string): string {
  return title.replace(ID_PREFIX, "") || title;
}

export function RecordLedger({ rows, caption, showTranche = false, showType = false }: {
  rows: RecordListItem[];
  caption?: string;
  showTranche?: boolean;
  showType?: boolean;
}) {
  return (
    <Ledger
      caption={caption}
      rows={rows}
      rowKey={(r) => r.slug}
      columns={[
        { key: "id", label: "id", className: "nowrap", render: (r) => <a href={`/records/${r.slug}`}>{r.recordKey ?? r.slug}</a> },
        {
          key: "title", label: "title", className: "main",
          render: (r) => <><a className="rowlink" href={`/records/${r.slug}`}>{shortTitle(r.title)}</a>{r.redacted ? <> <Redacted width={3} label="contains redactions" /></> : null}</>,
        },
        ...(showType ? [{ key: "type", label: "type", render: (r: RecordListItem) => r.type?.toLowerCase() }] : []),
        { key: "agency", label: "agency", render: (r) => r.agency },
        {
          key: "incident", label: "incident", className: "nowrap", tag: "incident",
          render: (r) => <span title={formatIncidentDate(r)}>{formatIncidentDateShort(r)}</span>,
        },
        ...(showTranche ? [{ key: "tranche", label: "tr", className: "nowrap", tag: (r: RecordListItem) => (r.releaseTranche != null ? "tranche" : undefined), render: (r: RecordListItem) => r.releaseTranche != null ? pad2(r.releaseTranche) : COLLECTIONS[r.collection ?? ""]?.short ?? "--" }] : []),
      ]}
    />
  );
}

export function LedgerNotes() {
  return (
    <p className="dim" style={{ fontSize: 12 }}>
      * incident date corrected from the published value; hover for the original. doc: when the document was written. c.: estimated from the National Archives filing order. <Redacted width={3} label="redacted" /> the record is marked as containing redactions.
    </p>
  );
}
