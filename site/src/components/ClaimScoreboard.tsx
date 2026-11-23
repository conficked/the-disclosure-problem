import { VERDICTS, type Verdict } from "@/lib/config";
import { formatCount } from "@/lib/format";
import type { ScoreRow, VerdictCounts } from "@/lib/queries/claims";

const ORDER: Verdict[] = ["corroborated", "contradicted", "unverified", "unfalsifiable"];
// Distinct fill characters as well as colours, so the segments read without colour.
const FILL: Record<Verdict, string> = { corroborated: "█", contradicted: "▓", unverified: "░", unfalsifiable: "▒" };
const glyph = (v: Verdict) => VERDICTS[v].glyph.slice(1, 2);

// Largest-remainder split of `cells` across the verdicts, so segments always add up to the bar width.
function split(counts: VerdictCounts, total: number, cells: number): Record<Verdict, number> {
  const exact = ORDER.map((v) => (total ? (counts[v] / total) * cells : 0));
  const out = exact.map(Math.floor);
  let left = cells - out.reduce((s, n) => s + n, 0);
  for (const i of exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i)) {
    if (left <= 0) break;
    out[i]++;
    left--;
  }
  return Object.fromEntries(ORDER.map((v, i) => [v, out[i]])) as Record<Verdict, number>;
}

function Bar({ counts, total, cells }: { counts: VerdictCounts; total: number; cells: number }) {
  const parts = split(counts, total, cells);
  return (
    <span className="sbar" aria-hidden="true">
      {ORDER.map((v) => (parts[v] ? <span key={v} className={`v-${v}`}>{FILL[v].repeat(parts[v])}</span> : null))}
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
            <span className={`v-${v}`}>{FILL[v]}</span> {glyph(v)} {v} <b>{overall[v]}</b>
          </a>
        ))}
      </div>
      <p className="score-all">
        <Bar counts={overall} total={total} cells={40} />
      </p>

      <div className="score-people" role="list">
        {top.map((p) => (
          <div className="score-row" role="listitem" key={p.personId}>
            <a className="who" href={`/people/${p.personId}`}>{p.name}</a>
            <span className="n">{p.total}</span>
            <Bar counts={p.counts} total={p.total} cells={Math.max(1, Math.round((24 * p.total) / max))} />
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
