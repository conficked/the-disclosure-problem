import { REPORT_ERROR_URL } from "@/lib/config";
import type { Summary } from "@/lib/queries/summaries";

export function SummaryBlock({ summary, sourceLabel, pages }: { summary: Summary; sourceLabel: string; pages?: number | null }) {
  return (
    <div className="summary">
      <div className="summary-head">
        <span className="badge">ai summary</span>
        <span className="dim">{summary.model} · {summary.generatedAt.slice(0, 10)}</span>
      </div>
      <p>{summary.summary}</p>
      <p className="dim scope-line">
        {summary.scope === "excerpt" ? <>based on the first pages of {sourceLabel}{pages ? ` (${pages} pages)` : ""}. </> : <>based on {sourceLabel}. </>}
        describes the document; it does not judge any claim.
        {REPORT_ERROR_URL ? <> <a href={REPORT_ERROR_URL}>report an error</a></> : null}
      </p>
    </div>
  );
}
