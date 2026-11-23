export type ScopePoint = { tranche: number; year: number | null; slug: string; key: string };

export type Contact = { index: number; tranche: number; latest: boolean; points: ScopePoint[] };

export type ScopeGrid = {
  width: number;
  height: number;
  base: { ch: string; cls: string }[];
  contacts: Map<number, Contact>;
  plotted: number;
  undated: number;
  center: [number, number];
  radius: [number, number];
};

export const SCOPE_Y0 = 1945;

function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

// Bearing is the tranche (eight 45° sectors, tranche 1 at north, clockwise); distance from the centre is
// incident year, newest at the centre. Character cells are about twice as tall as wide, so RX = 2 * RY.
export function buildScope(points: ScopePoint[], latestTranche: number, y1: number, ry = 15): ScopeGrid {
  const rx = ry * 2;
  const width = rx * 2 + 11;
  const height = ry * 2 + 3;
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  const sectors = Math.max(8, ...points.map((p) => p.tranche));
  const step = 360 / sectors;

  const contacts = new Map<number, Contact>();
  let undated = 0;
  for (const p of points) {
    if (p.year == null || p.year < SCOPE_Y0 || p.year > y1) {
      undated++;
      continue;
    }
    const r = Math.min(Math.max((y1 - p.year) / (y1 - SCOPE_Y0), 0.05), 1);
    const a = (((p.tranche - 1) * step + (hash(p.key) - 0.5) * step * 0.75) * Math.PI) / 180;
    const x = Math.round(cx + Math.sin(a) * r * rx);
    const y = Math.round(cy - Math.cos(a) * r * ry);
    const index = y * width + x;
    const c = contacts.get(index) ?? { index, tranche: p.tranche, latest: false, points: [] };
    c.points.push(p);
    if (p.tranche === latestTranche) {
      c.latest = true;
      c.tranche = latestTranche;
    }
    contacts.set(index, c);
  }

  const base: { ch: string; cls: string }[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
      let ch = " ";
      let cls = "";
      for (const ring of [1 / 3, 2 / 3, 1]) {
        if (Math.abs(d - ring) < 0.018 && (x + y) % 2 === 0) {
          ch = "·";
          cls = "s-ring";
        }
      }
      if (ch === " " && x === cx && d <= 1.02) [ch, cls] = ["│", "s-axis"];
      if (ch === " " && y === cy && d <= 1.02) [ch, cls] = ["─", "s-axis"];
      if (x === cx && y === cy) [ch, cls] = ["┼", "s-axis"];
      base.push({ ch, cls });
    }
  }
  const put = (x: number, y: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      if (y >= 0 && y < height && x + i >= 0 && x + i < width) base[y * width + x + i] = { ch: s[i], cls: "s-lab" };
    }
  };
  for (let t = 1; t <= sectors; t++) {
    const a = ((t - 1) * step * Math.PI) / 180;
    const lab = `T${t}`;
    put(Math.round(cx + Math.sin(a) * 1.12 * rx) - Math.floor(lab.length / 2), Math.round(cy - Math.cos(a) * 1.1 * ry), lab);
  }
  for (const frac of [1, 2 / 3, 1 / 3]) {
    put(cx + 2, Math.round(cy - frac * ry) + 1, String(Math.round(y1 - (y1 - SCOPE_Y0) * frac)));
  }

  return {
    width, height, base, contacts,
    plotted: points.length - undated, undated,
    center: [cx, cy], radius: [rx, ry],
  };
}

export function contactGlyph(c: Contact): string {
  if (c.latest) return "◆";
  return c.points.length >= 4 ? "◆" : c.points.length >= 2 ? "+" : "·";
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// One frame as HTML. sweep < 0 draws the still scope (server render and reduced motion).
export function renderScope(grid: ScopeGrid, sweep: number, hover: number | null): string {
  const [cx, cy] = grid.center;
  const [rx, ry] = grid.radius;
  const hoverTranche = hover != null ? grid.contacts.get(hover)?.tranche : undefined;
  const lines: string[] = [];
  for (let y = 0; y < grid.height; y++) {
    let line = "";
    for (let x = 0; x < grid.width; x++) {
      const i = y * grid.width + x;
      const c = grid.contacts.get(i);
      let rel = Infinity;
      if (sweep >= 0) {
        const ang = Math.atan2(x - cx, (-(y - cy) * rx) / ry);
        rel = (((sweep - ang) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      }
      if (c) {
        const cls = i === hover ? "lit" : c.latest ? (rel < 0.5 ? "lit" : "cn") : c.tranche === hoverTranche ? "c1" : rel < 0.25 ? "hot" : "c0";
        line += `<a class="${cls}" data-i="${i}" href="/records/${esc(c.points[0].slug)}" tabindex="-1">${contactGlyph(c)}</a>`;
      } else {
        const b = grid.base[i];
        if (rel < 0.12 && Math.hypot((x - cx) / rx, (y - cy) / ry) <= 1) line += `<span class="sw">${b.ch === " " ? "·" : esc(b.ch)}</span>`;
        else line += b.cls ? `<span class="${b.cls}">${esc(b.ch)}</span>` : b.ch;
      }
    }
    lines.push(line);
  }
  return lines.join("\n");
}
