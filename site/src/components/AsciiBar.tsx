import { barChart, type BarRow } from "@/lib/ascii";

export function AsciiBar({ rows, width = 32, label }: { rows: BarRow[]; width?: number; label: string }) {
  const lines = barChart(rows, { width });
  return (
    <pre className="bars" aria-label={label}>
      {lines.map((l, i) => (
        <span className="row" key={rows[i].label}>{l}</span>
      ))}
    </pre>
  );
}
