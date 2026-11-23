"use client";
import { useState } from "react";
import { EVIDENCE_LABELS, VERDICTS, type Verdict } from "@/lib/config";

export type WallClaim = { id: string; status: string; evidence: string; person: string; quote: string; date: string | null };

const ORDER: Record<string, number> = { corroborated: 0, contradicted: 1, unverified: 2, unfalsifiable: 3 };
const EVIDENCE_ORDER: Record<string, number> = { has_evidence: 0, contextual_only: 1, none: 2 };

export function EvidenceWall({ claims }: { claims: WallClaim[] }) {
  const [mode, setMode] = useState<"status" | "date">("status");
  const [sel, setSel] = useState<WallClaim | null>(null);
  const list = mode === "status"
    ? [...claims].sort((a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9)
      || EVIDENCE_ORDER[a.evidence] - EVIDENCE_ORDER[b.evidence] || (a.date ?? "").localeCompare(b.date ?? ""))
    : [...claims].sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9"));
  const counts = Object.fromEntries(Object.keys(ORDER).map((s) => [s, claims.filter((c) => c.status === s).length]));

  const cells: React.ReactNode[] = [];
  let prev: string | null = null;
  for (const c of list) {
    if (mode === "status" && c.status !== prev) {
      const v = VERDICTS[c.status as Verdict];
      cells.push(<span className="grp" key={`g-${c.status}`}>{v?.glyph} {c.status} · {counts[c.status]}</span>);
      prev = c.status;
    }
    cells.push(
      <a
        key={c.id}
        href={`/claims/${c.id}`}
        className={`cell e-${c.evidence}${sel?.id === c.id ? " sel" : ""}`}
        aria-label={`${c.person}: ${c.status}, ${EVIDENCE_LABELS[c.evidence]}`}
        onMouseEnter={() => setSel(c)}
        onFocus={() => setSel(c)}
      >
        {VERDICTS[c.status as Verdict]?.glyph.slice(1, 2) ?? "·"}
      </a>,
    );
  }

  return (
    <div>
      <div className="wall-sort">
        order{" "}
        <button className="btn" aria-pressed={mode === "status"} onClick={() => setMode("status")}>[ by status ]</button>{" "}
        <button className="btn" aria-pressed={mode === "date"} onClick={() => setMode("date")}>[ by date ]</button>
      </div>
      <div className="wall">{cells}</div>
      <div className="wall-key">
        <span><b>✓</b>corroborated</span><span><b>✗</b>contradicted</span><span><b>?</b>unverified</span><span><b>~</b>unfalsifiable</span>
        <span className="e-has_evidence">█ evidence rows</span><span className="e-contextual_only">█ context only</span>
        <span className="e-none">█ no evidence rows yet</span>
      </div>
      <div className="wall-quote" aria-live="polite">
        {sel ? (
          <>
            <span className="who">{sel.person}</span> · {sel.date ?? "undated"} · {VERDICTS[sel.status as Verdict]?.glyph} {sel.status} · {EVIDENCE_LABELS[sel.evidence]}
            <span className="q">“{sel.quote}”</span>
          </>
        ) : (
          <span className="dim">hover or focus a cell for the claim; select it to open.</span>
        )}
      </div>
    </div>
  );
}
