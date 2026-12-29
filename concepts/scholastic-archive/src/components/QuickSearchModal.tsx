import { useEffect, useMemo, useRef, useState } from "react";
import type { TdpData } from "../types";
import { VERDICT_META } from "../utils";

export type SearchHit =
  | { kind: "breakdown"; id: string; title: string; subtitle: string }
  | { kind: "case"; id: string; title: string; subtitle: string }
  | { kind: "person"; id: string; title: string; subtitle: string }
  | { kind: "claim"; id: string; personId: string; title: string; subtitle: string }
  | { kind: "hearing"; id: string; title: string; subtitle: string }
  | { kind: "record"; slug: string; title: string; subtitle: string };

export function QuickSearchModal({
  open,
  onClose,
  data,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  data: TdpData;
  onPick: (hit: SearchHit) => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery("");
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const out: SearchHit[] = [];

    if (!q) {
      // Curated quick jumps when empty
      out.push(
        { kind: "record", slug: "nara-uap-d001", title: "NARA-UAP-D001 (Scholium I)", subtitle: "Bush Library Hotmail email · deep editorial debunking" },
        { kind: "breakdown", id: "gofast-geometry", title: "GoFast: range geometry, altitude and speed", subtitle: "Kinematic Plate I · fits mundane" },
        { kind: "breakdown", id: "gimbal-geometry", title: "GIMBAL: bearings, range and rotation", subtitle: "Kinematic Plate II · not enough data" },
        { kind: "person", id: "luis-elizondo", title: "Luis Elizondo", subtitle: "39 claims · active commercial · public filings" },
        { kind: "person", id: "david-grusch", title: "David Grusch", subtitle: "22 claims · House Oversight 2023 sworn witness" }
      );
      return out;
    }

    for (const b of data.breakdowns) {
      if (`${b.title} ${b.verdict_line} ${b.id}`.toLowerCase().includes(q)) {
        out.push({ kind: "breakdown", id: b.id, title: b.title, subtitle: `Kinematic Plate · ${b.verdict}` });
      }
    }
    for (const c of data.cases) {
      if (`${c.title} ${c.place} ${c.summary}`.toLowerCase().includes(q)) {
        out.push({ kind: "case", id: c.id, title: c.title, subtitle: `Case · ${c.date ?? "undated"} · ${c.place}` });
      }
    }
    for (const p of data.people) {
      if (`${p.name} ${p.affiliation ?? ""} ${p.roles.join(" ")}`.toLowerCase().includes(q)) {
        out.push({
          kind: "person",
          id: p.personId,
          title: p.name,
          subtitle: `Principal · ${p.verdicts.total} claims · ${p.monetization.status.replace(/_/g, " ")}`,
        });
      }
    }
    for (const h of data.hearings) {
      if (`${h.title ?? ""} ${h.body ?? ""} ${h.hearingDate}`.toLowerCase().includes(q)) {
        out.push({ kind: "hearing", id: h.hearingId, title: h.title ?? h.hearingId, subtitle: `Hearing · ${h.hearingDate}` });
      }
    }
    for (const r of data.specimenRecords) {
      if (`${r.slug} ${r.title} ${r.agency ?? ""} ${r.collectionLabel} ${r.location ?? ""}`.toLowerCase().includes(q)) {
        out.push({
          kind: "record",
          slug: r.slug,
          title: r.title,
          subtitle: `Specimen · ${r.collectionShort} · ${r.slug}`,
        });
      }
    }
    for (const cl of data.claims) {
      if (`${cl.personName} ${cl.quoteText} ${cl.verificationNotes ?? ""}`.toLowerCase().includes(q)) {
        const vm = VERDICT_META[cl.verificationStatus];
        out.push({
          kind: "claim",
          id: cl.claimId,
          personId: cl.personId,
          title: `${vm.glyph} ${cl.personName}: "${cl.quoteText.slice(0, 96)}${cl.quoteText.length > 96 ? "…" : ""}"`,
          subtitle: `Claim · ${cl.claimDate ?? "undated"} · ${vm.label}`,
        });
      }
    }

    return out.slice(0, 20);
  }, [query, data]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Archive Quick Index">
      <div className="modal-panel plate-frame" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <span className="mono ochre-text">INDEX ›</span>
          <input
            ref={inputRef}
            type="search"
            className="modal-search-input"
            placeholder="Search 10 cases, 3 physics plates, 59 people, 392 claims, 125 specimen records…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="modal-esc mono" onClick={onClose}>
            ESC
          </button>
        </div>
        <div className="modal-results">
          {hits.map((h, i) => (
            <button
              key={`${h.kind}-${i}`}
              type="button"
              className="modal-hit"
              onClick={() => {
                onPick(h);
                onClose();
              }}
            >
              <span className="modal-hit-kind mono">{h.kind.toUpperCase()}</span>
              <span className="modal-hit-text">
                <strong>{h.title}</strong>
                <span className="micro-meta mono">{h.subtitle}</span>
              </span>
            </button>
          ))}
          {hits.length === 0 && (
            <div className="empty-state">No matching entries in the local specimen index.</div>
          )}
        </div>
      </div>
    </div>
  );
}
