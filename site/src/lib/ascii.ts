const FULL = "█";
const EMPTY = "░";
const PARTIALS = ["", "▏", "▎", "▍", "▌", "▋", "▊", "▉"];

// Fixed-width bar: always exactly `width` cells so rows line up in a <pre>.
export function bar(value: number, max: number, width = 24): string {
  if (width <= 0) return "";
  const ratio = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  const eighths = Math.round(ratio * width * 8);
  const full = Math.floor(eighths / 8);
  const rest = eighths % 8;
  const cells = FULL.repeat(full) + (rest ? PARTIALS[rest] : "");
  return cells + EMPTY.repeat(width - full - (rest ? 1 : 0));
}

export function rule(width: number, ch = "─"): string {
  return ch.repeat(Math.max(width, 0));
}

export function padEnd(s: string, width: number): string {
  const chars = [...s];
  return chars.length >= width ? chars.slice(0, width).join("") : s + " ".repeat(width - chars.length);
}

export function padStart(s: string, width: number): string {
  const chars = [...s];
  return chars.length >= width ? chars.slice(-width).join("") : " ".repeat(width - chars.length) + s;
}

export type BarRow = { label: string; value: number };

export function barChart(rows: BarRow[], { width = 24, labelWidth }: { width?: number; labelWidth?: number } = {}): string[] {
  const max = Math.max(0, ...rows.map((r) => r.value));
  const lw = labelWidth ?? Math.max(0, ...rows.map((r) => [...r.label].length));
  const vw = Math.max(0, ...rows.map((r) => String(r.value).length));
  return rows.map((r) => `${padEnd(r.label, lw)}  ${bar(r.value, max, width)}  ${padStart(String(r.value), vw)}`);
}
