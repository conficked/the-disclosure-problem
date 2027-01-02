import { useEffect, useMemo, useRef, useState } from "react";
import type { TdpDataset, WorkspaceMode } from "../types";
import { VERDICT_META } from "../utils";

export interface PaletteSelection {
  mode: WorkspaceMode;
  claimId?: string;
  caseId?: string;
  breakdownId?: string;
  recordSlug?: string;
  personId?: string;
}

interface SearchHit {
  id: string;
  kind: "CLAIM" | "RECORD" | "CASE" | "PHYSICS" | "PERSON" | "FINDING" | "HEARING";
  title: string;
  sub: string;
  badge?: string;
  badgeCls?: string;
  select: PaletteSelection;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  data: TdpDataset;
  onSelect: (sel: PaletteSelection) => void;
}

export function CommandPalette({ open, onClose, data, onSelect }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<string>("ALL");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setKindFilter("ALL");
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const allHits = useMemo<SearchHit[]>(() => {
    const out: SearchHit[] = [];

    for (const bd of data.breakdowns) {
      out.push({
        id: `bd:${bd.id}`,
        kind: "PHYSICS",
        title: bd.title,
        sub: `${bd.verdict} · ${bd.script} · ${bd.verdict_line}`,
        badge: bd.verdict,
        badgeCls: bd.verdict === "fits_mundane" ? "badge-sage" : "badge-amber",
        select: { mode: "cases", caseId: bd.case, breakdownId: bd.id },
      });
    }

    for (const cs of data.cases) {
      out.push({
        id: `cs:${cs.id}`,
        kind: "CASE",
        title: cs.title,
        sub: `${cs.date || "undated"} · ${cs.place} · ${cs.summary}`,
        badge: cs.breakdown_id ? "PHYSICS" : `${cs.records.length} REC`,
        badgeCls: cs.breakdown_id ? "badge-sage" : "badge-muted",
        select: { mode: "cases", caseId: cs.id, breakdownId: cs.breakdown_id || undefined },
      });
    }

    for (const cl of data.claims) {
      const vm = VERDICT_META[cl.verification_status];
      out.push({
        id: `cl:${cl.claim_id}`,
        kind: "CLAIM",
        title: `${cl.person_name}: "${cl.quote_text.slice(0, 120)}${cl.quote_text.length > 120 ? "…" : ""}"`,
        sub: `${cl.claim_date || "undated"} · ${cl.venue} · ${cl.evidence_state} · ${cl.claim_id}`,
        badge: `${vm.glyph} ${vm.short}`,
        badgeCls:
          cl.verification_status === "corroborated"
            ? "badge-sage"
            : cl.verification_status === "contradicted"
              ? "badge-contra"
              : cl.verification_status === "unverified"
                ? "badge-amber"
                : "badge-muted",
        select: { mode: "claims", claimId: cl.claim_id },
      });
    }

    for (const rec of data.records) {
      out.push({
        id: `rec:${rec.slug}`,
        kind: "RECORD",
        title: `${rec.record_key || rec.slug} — ${rec.title}`,
        sub: `${rec.agency || "archive"} · ${rec.incident_date || "undated"} · ${rec.slug} ${rec.text_excerpt ? rec.text_excerpt.slice(0, 120) : ""}`,
        badge: rec.has_editorial_note ? "NOTE" : rec.type || "REC",
        badgeCls: rec.has_editorial_note ? "badge-sage" : "badge-muted",
        select: { mode: "documents", recordSlug: rec.slug },
      });
    }

    for (const p of data.people) {
      out.push({
        id: `p:${p.person_id}`,
        kind: "PERSON",
        title: p.name,
        sub: `${p.affiliation || p.roles} · ${p.monetization.status} · ${p.claimCounts.total} claims`,
        badge: p.monetization.status === "active_commercial" ? "COMMERCIAL" : `${p.claimCounts.total} CLM`,
        badgeCls: p.monetization.status === "active_commercial" ? "badge-contra" : "badge-muted",
        select: { mode: "incentives", personId: p.person_id },
      });
    }

    for (const f of data.findings) {
      out.push({
        id: `f:${f.finding_id}`,
        kind: "FINDING",
        title: f.title,
        sub: `${f.issuing_body || "official"} · ${f.document_date || "undated"} · ${f.summary || ""}`,
        badge: f.record_slug ? "HOSTED" : "FINDING",
        badgeCls: f.record_slug ? "badge-sage" : "badge-muted",
        select: f.record_slug
          ? { mode: "documents", recordSlug: f.record_slug }
          : { mode: "cases", caseId: "gofast-2015" },
      });
    }

    for (const h of data.hearings) {
      out.push({
        id: `h:${h.hearing_id}`,
        kind: "HEARING",
        title: `${h.hearing_date} — ${h.title || h.hearing_id}`,
        sub: `${h.body || ""} · ${h.appearances.map((a) => a.name).join(", ")}`,
        badge: `${h.appearances.length} WIT`,
        badgeCls: "badge-muted",
        select: { mode: "cases", caseId: h.hearing_id.includes("2024-11-19") ? "gofast-2015" : "nimitz-2004" },
      });
    }

    return out;
  }, [data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const results = allHits.filter((h) => {
      if (kindFilter !== "ALL" && h.kind !== kindFilter) return false;
      if (tokens.length === 0) return true;
      const hay = `${h.title} ${h.sub} ${h.kind}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
    return results.slice(0, 48);
  }, [allHits, query, kindFilter]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, kindFilter]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((prev) => Math.min(prev + 1, Math.max(filtered.length - 1, 0)));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((prev) => Math.max(prev - 1, 0));
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        onSelect(filtered[activeIdx].select);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIdx, onSelect, onClose]);

  if (!open) return null;

  const kinds = ["ALL", "CLAIM", "RECORD", "PHYSICS", "CASE", "PERSON", "FINDING", "HEARING"];

  return (
    <div className="cmd-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Omni-search command palette">
      <div className="cmd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-input-row">
          <span className="cmd-prompt">&gt;</span>
          <input
            ref={inputRef}
            className="cmd-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 392 claims, 227 workbench records, 59 people, 10 cases, 3 physics, 33 findings, 6 hearings…"
          />
          <button type="button" className="chip" onClick={onClose}>
            ESC
          </button>
        </div>

        <div className="filter-block" style={{ padding: "7px 14px" }}>
          <div className="chip-row">
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                className={`chip ${kindFilter === k ? "active" : ""}`}
                onClick={() => setKindFilter(k)}
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <div className="cmd-results">
          {filtered.length === 0 ? (
            <div style={{ padding: "22px 14px", color: "var(--dim)", fontSize: "12px" }}>
              No indexed matches for &ldquo;{query}&rdquo;. Try &ldquo;gofast&rdquo;, &ldquo;nara-uap-d001&rdquo;, &ldquo;grusch&rdquo;, &ldquo;bluebook&rdquo;, or &ldquo;aaro&rdquo;.
            </div>
          ) : (
            filtered.map((hit, idx) => (
              <button
                key={hit.id}
                type="button"
                className={`cmd-row ${idx === activeIdx ? "active" : ""}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => {
                  onSelect(hit.select);
                  onClose();
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "7px", marginBottom: "2px" }}>
                    <span style={{ fontSize: "10px", color: "var(--sage)", letterSpacing: "0.08em" }}>
                      {hit.kind}
                    </span>
                    <span style={{ color: "var(--ink-strong)", fontSize: "12px" }}>{hit.title}</span>
                  </div>
                  <div
                    style={{
                      fontSize: "10.5px",
                      color: "var(--stone)",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {hit.sub}
                  </div>
                </div>
                {hit.badge && <span className={`badge ${hit.badgeCls || ""}`}>{hit.badge}</span>}
              </button>
            ))
          )}
        </div>

        <div className="cmd-foot">
          <span>↑↓ navigate · ↵ open in workbench · esc close</span>
          <span>
            Local index: 392 claims · 59 people · 10 cases · 3 physics · 33 findings · 6 hearings · 227/16,555 records
          </span>
        </div>
      </div>
    </div>
  );
}
