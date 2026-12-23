import { padEnd } from "@/lib/ascii";
import type { BreakdownResult } from "@/lib/queries/breakdowns";

// One fixed-width row per result: the axis as ·, the band as ▒, the central value as █.
//   altitude            ·········▒▒█········  12,900 to 13,240 ft
export function rangeLine(r: BreakdownResult, width = 28): string {
  const [a, b] = r.axis;
  const at = (v: number) => Math.min(width - 1, Math.max(0, Math.round(((v - a) / (b - a)) * (width - 1))));
  const cells = Array.from({ length: width }, () => "·");
  for (let i = at(r.low); i <= at(r.high); i++) cells[i] = "▒";
  if (r.value !== null) cells[at(r.value)] = "█";
  const fmt = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const span = r.low === r.high ? fmt(r.low) : `${fmt(r.low)} to ${fmt(r.high)}`;
  return `${cells.join("")}  ${span} ${r.unit}`;
}

export function RangeBar({ rows, label }: { rows: BreakdownResult[]; label: string }) {
  const lw = Math.max(...rows.map((r) => [...r.label].length));
  return (
    <pre className="bars" aria-label={label}>
      {rows.map((r) => (
        <span className="row" key={r.label}>{`${padEnd(r.label, lw)}  ${rangeLine(r)}`}</span>
      ))}
    </pre>
  );
}
