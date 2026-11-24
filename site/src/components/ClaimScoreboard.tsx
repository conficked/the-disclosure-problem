import { VERDICTS, type Verdict } from "@/lib/config";
import { formatCount } from "@/lib/format";
import type { ScoreRow, VerdictCounts } from "@/lib/queries/claims";

const ORDER: Verdict[] = ["corroborated", "contradicted", "unverified", "unfalsifiable"];
const glyph = (v: Verdict) => VERDICTS[v].glyph.slice(1, 2);

// Each verdict has its own fill pattern as well as colour (see .seg in globals.css), so the segments read without colour.
function Bar({ counts, total, width = 100 }: { counts: VerdictCounts; total: number; width?: number }) {
  return (
    <span className="sbar" aria-hidden="true">
      <span className="sbar-fill" style={{ width: `${width}%` }}>
        {ORDER.map((v) => (counts[v] ? <span key={v} className={`seg v-${v}`} style={{ flexGrow: counts[v] }} /> : null))}
      </span>
    </span>
  );
}

export function ClaimScoreboard({ overall, total, top, peopleCount }: {
  overall: VerdictCounts;
  total: number;
  top: ScoreRow[];
  peopleCount: number;
}) {
  const max = Math.max(1, ...top.map((p) => p.total));
  return (
    <div className="score">
      <div className="score-legend">
        {ORDER.map((v) => (
          <a key={v} href={`/claims?status=${v}`}>
            <span className={`seg swatch v-${v}`} /> {glyph(v)} {v} <b>{overall[v]}</b>
          </a>
        ))}
      </div>
      <p className="score-all">
        <Bar counts={overall} total={total} />
      </p>

      <div className="score-people" role="list">
        {top.map((p) => (
          <div className="score-row" role="listitem" key={p.personId}>
            <a className="who" href={`/people/${p.personId}`}>{p.name}</a>
            <span className="n">{p.total}</span>
            <Bar counts={p.counts} total={p.total} width={(100 * p.total) / max} />
            <span className="mix">
              {ORDER.filter((v) => p.counts[v]).map((v) => (
                <a key={v} href={`/claims?person=${p.personId}&status=${v}`} aria-label={`${p.counts[v]} ${v}`}>
                  {p.counts[v]}{glyph(v)}
                </a>
              ))}
            </span>
          </div>
        ))}
      </div>

      <p className="score-note">
        {formatCount(total)} claims from {peopleCount} people; the {top.length} with the most claims are shown.{" "}
        <a href="/claims">all claims on the board →</a>
      </p>
    </div>
  );
}
