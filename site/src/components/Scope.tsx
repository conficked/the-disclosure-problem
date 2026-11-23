"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildScope, renderScope, type ScopePoint } from "@/lib/scope";

export function Scope({ points, latestTranche, releases, currentYear }: {
  points: ScopePoint[];
  latestTranche: number;
  releases: { tranche: number; releaseDate: string | null; recordCount: number }[];
  currentYear: number;
}) {
  const grid = useMemo(() => buildScope(points, latestTranche, currentYear), [points, latestTranche, currentYear]);
  const ref = useRef<HTMLPreElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const sweep = useRef(0);

  const initial = useMemo(() => ({ __html: renderScope(grid, -1, null) }), [grid]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.innerHTML = renderScope(grid, -1, hover);
      return;
    }
    const draw = () => {
      el.innerHTML = renderScope(grid, sweep.current, hover);
    };
    draw();
    const id = window.setInterval(() => {
      sweep.current = (sweep.current + 0.05) % (2 * Math.PI);
      draw();
    }, 70);
    return () => window.clearInterval(id);
  }, [grid, hover]);

  const c = hover != null ? grid.contacts.get(hover) : undefined;
  const rel = c ? releases.find((r) => r.tranche === c.tranche) : undefined;
  const years = c ? [...new Set(c.points.map((p) => p.year))].sort().join(", ") : "";

  return (
    <div className="scope-wrap">
      <pre
        ref={ref}
        className="scope"
        role="img"
        dangerouslySetInnerHTML={initial}
        aria-label={`Every record plotted by tranche and incident year: ${grid.plotted} plotted, ${grid.undated} without a usable incident year`}
        onMouseMove={(e) => {
          const i = (e.target as HTMLElement).dataset?.i;
          if (i) setHover(Number(i));
        }}
        onMouseLeave={() => setHover(null)}
      />
      <p className="readout" aria-live="polite">
        {c && rel ? (
          <>
            <b>tranche {String(c.tranche).padStart(2, "0")}</b> · released {rel.releaseDate} · {rel.recordCount} records
            {"\n"}<b>{c.points.slice(0, 3).map((p) => p.key).join(", ")}{c.points.length > 3 ? ` +${c.points.length - 3}` : ""}</b>
            {"\n"}incident {years} · click to open
          </>
        ) : (
          <>
            <b>every released record, by release and incident year</b>
            {"\n"}hover a mark to see its records; click to open one.
          </>
        )}
      </p>
      <dl className="scope-key">
        <dt>angle</dt>
        <dd>which release it came in: T1 at the top, then clockwise to T{latestTranche}</dd>
        <dt>distance</dt>
        <dd>when the incident happened: {currentYear} at the centre, 1945 at the outer ring</dd>
        <dt>marks</dt>
        <dd>
          <span className="g">·</span> 1 record <span className="g">+</span> 2–3 <span className="g">◆</span> 4 or more{" "}
          <span className="g new">◆</span> newest release
        </dd>
        <dt>missing</dt>
        <dd>{grid.undated} records have no usable incident year and are not plotted</dd>
      </dl>
    </div>
  );
}
