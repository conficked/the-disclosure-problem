import { bar, padEnd, padStart } from "@/lib/ascii";
import { formatCount } from "@/lib/format";

// Each row keeps the text bar for wide screens; on phones CSS hides the glyphs and draws the bar
// across the full width from --p.
export function DecadeBars({ decades, undated, width = 16 }: {
  decades: { decade: number; n: number }[];
  undated: number;
  width?: number;
}) {
  const rows = [...decades.map((d) => ({ label: `${d.decade}s`, value: d.n })), { label: "undated", value: undated }];
  const max = Math.max(0, ...rows.map((r) => r.value));
  const lw = Math.max(...rows.map((r) => r.label.length));
  const vw = Math.max(...rows.map((r) => String(r.value).length));
  const cells = rows.map((r) => (
    <>
      <span className="dl">{`${padEnd(r.label, lw)}  `}</span>
      <span className="db" style={{ "--p": `${max ? (r.value / max) * 100 : 0}%` } as React.CSSProperties}>{bar(r.value, max, width)}</span>
      <span className="dn">{`  ${padStart(String(r.value), vw)}`}</span>
    </>
  ));
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <div className="decades">
      <span className="k">records by incident decade</span>
      <pre className="bars" aria-label="Records per decade of the incident">
        {decades.map((d, i) => (
          <a className="row" key={d.decade} href={`/records?decade=${d.decade}&sort=incident`}>{cells[i]}</a>
        ))}
        <span className="row dim">{cells[decades.length]}</span>
      </pre>
      <p className="decades-note">
        {formatCount(total)} records, by when the incident happened, not when it was released. pick a decade to list it.
      </p>
    </div>
  );
}
