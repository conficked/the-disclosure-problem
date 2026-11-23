import { barChart } from "@/lib/ascii";
import { formatCount } from "@/lib/format";

export function DecadeBars({ decades, undated, width = 16 }: {
  decades: { decade: number; n: number }[];
  undated: number;
  width?: number;
}) {
  const rows = [...decades.map((d) => ({ label: `${d.decade}s`, value: d.n })), { label: "undated", value: undated }];
  const lines = barChart(rows, { width });
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <div className="decades">
      <span className="k">records by incident decade</span>
      <pre className="bars" aria-label="Records per decade of the incident">
        {decades.map((d, i) => (
          <a className="row" key={d.decade} href={`/records?decade=${d.decade}&sort=incident`}>{lines[i]}</a>
        ))}
        <span className="row dim">{lines[decades.length]}</span>
      </pre>
      <p className="decades-note">
        {formatCount(total)} records, by when the incident happened, not when it was released. pick a decade to list it.
      </p>
    </div>
  );
}
