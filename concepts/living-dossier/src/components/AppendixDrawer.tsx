import { useEffect, useMemo, useState } from "react";
import type { AppendixRecord, TdpData } from "../types";

interface Props {
  data: TdpData;
  isOpen: boolean;
  selectedSlug: string | null;
  initialQuery: string;
  onSelectSlug: (slug: string | null) => void;
  onClose: () => void;
}

function formatBytes(n: number) {
  if (!n) return "catalogue-only (hosted at source archive)";
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} GB`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} MB`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)} KB`;
  return `${n} B`;
}

export function AppendixDrawer({
  data,
  isOpen,
  selectedSlug,
  initialQuery,
  onSelectSlug,
  onClose,
}: Props) {
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const activeRecord: AppendixRecord | null = useMemo(() => {
    if (!selectedSlug) return null;
    return data.appendixRecords.find((r) => r.slug === selectedSlug) || null;
  }, [data.appendixRecords, selectedSlug]);

  const matchingRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.appendixRecords.slice(0, 30);
    return data.appendixRecords
      .filter((r) =>
        `${r.slug} ${r.recordKey || ""} ${r.title} ${r.agency} ${r.collectionLabel} ${r.location} ${r.description}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 40);
  }, [data.appendixRecords, query]);

  if (!isOpen) return null;

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Evidentiary Lookup Appendix Drawer"
      onClick={onClose}
    >
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <div style={{ fontSize: 10, letterSpacing: "0.18em", color: "var(--sage)" }}>
              EVIDENTIARY LOOKUP APPENDIX
            </div>
            <div style={{ fontSize: 12, color: "var(--ink)", marginTop: 2 }}>
              {activeRecord
                ? `RECORD DOSSIER: ${activeRecord.recordKey || activeRecord.slug}`
                : `${data.appendixRecords.length} Curated Specimens (of ${data.meta.recordsCount.toLocaleString()} Total)`}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {activeRecord && (
              <button
                type="button"
                className="inline-fn-close"
                onClick={() => onSelectSlug(null)}
              >
                ← all records
              </button>
            )}
            <button type="button" className="inline-fn-close" onClick={onClose}>
              close [ESC]
            </button>
          </div>
        </div>

        <div className="drawer-body">
          {activeRecord ? (
            <div style={{ display: "grid", gap: 16 }}>
              <div>
                <div className="mono" style={{ fontSize: 11, color: "var(--dim)", marginBottom: 6 }}>
                  <span className="tag sage">{activeRecord.type}</span>{" "}
                  {activeRecord.redacted && <span className="tag ochre">REDACTED</span>}{" "}
                  {activeRecord.releaseTranche && (
                    <span className="tag">PURSUE T0{activeRecord.releaseTranche}</span>
                  )}
                </div>
                <h3
                  style={{
                    fontFamily: "var(--display)",
                    fontSize: 21,
                    fontWeight: 400,
                    lineHeight: 1.25,
                    margin: "8px 0 0",
                    color: "var(--ink)",
                  }}
                >
                  {activeRecord.title}
                </h3>
              </div>

              <table className="dossier-table" style={{ fontSize: 11.5 }}>
                <tbody>
                  <tr>
                    <th style={{ width: "32%" }}>Canonical Slug</th>
                    <td className="cell-primary">{activeRecord.slug}</td>
                  </tr>
                  <tr>
                    <th>Originating Agency</th>
                    <td>{activeRecord.agency || "—"}</td>
                  </tr>
                  <tr>
                    <th>Collection</th>
                    <td>{activeRecord.collectionLabel}</td>
                  </tr>
                  <tr>
                    <th>Incident Date</th>
                    <td>
                      {activeRecord.incidentDate || "undated"}{" "}
                      {activeRecord.incidentDateStatus && (
                        <span className="tag" style={{ marginLeft: 6 }}>
                          {activeRecord.incidentDateStatus}
                        </span>
                      )}
                      {activeRecord.incidentDateStatus === "pivot_fixed" &&
                        activeRecord.incidentDatePublished && (
                          <span className="cell-sub">
                            Published typo preserved: {activeRecord.incidentDatePublished}
                          </span>
                        )}
                    </td>
                  </tr>
                  {activeRecord.location && (
                    <tr>
                      <th>Location</th>
                      <td>{activeRecord.location}</td>
                    </tr>
                  )}
                  <tr>
                    <th>R2 Media Copy</th>
                    <td>
                      {activeRecord.mediaStatus} · {formatBytes(activeRecord.mediaBytes)}
                    </td>
                  </tr>
                  {activeRecord.sha256 && (
                    <tr>
                      <th>SHA-256</th>
                      <td style={{ wordBreak: "break-all", fontSize: 10.5, color: "var(--dim)" }}>
                        {activeRecord.sha256}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <th>Permanent Citation</th>
                    <td style={{ wordBreak: "break-all", color: "var(--sage)" }}>
                      https://thedisclosureproblem.com/records/{activeRecord.slug}
                    </td>
                  </tr>
                </tbody>
              </table>

              {activeRecord.description && (
                <div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 10.5,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      color: "var(--dim)",
                      marginBottom: 6,
                    }}
                  >
                    Official Description / Excerpt
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontFamily: "var(--serif)",
                      fontSize: 14,
                      lineHeight: 1.66,
                      color: "var(--prose)",
                    }}
                  >
                    {activeRecord.description}
                  </p>
                </div>
              )}

              {activeRecord.slug === "nara-uap-d001" && (
                <div className="inline-footnote" style={{ margin: 0 }}>
                  <div className="mono" style={{ fontSize: 11, color: "var(--sage)", marginBottom: 6 }}>
                    EDITORIAL RESEARCH NOTE ATTACHED ({data.recordNoteD001.date})
                  </div>
                  <p style={{ margin: 0, fontSize: 13.5, color: "var(--prose)" }}>
                    {data.recordNoteD001.paragraphs[0]?.text}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div>
              <input
                type="search"
                className="filter-input"
                style={{ width: "100%", maxWidth: "none", marginBottom: 14 }}
                placeholder="Filter curated appendix records by slug, agency, title, location..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
              />
              <div className="mono" style={{ fontSize: 11, color: "var(--dim)", marginBottom: 10 }}>
                Showing {matchingRecords.length} matching specimens (click any row to view SHA-256
                provenance &amp; metadata)
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {matchingRecords.map((rec) => (
                  <div key={rec.slug} className="appendix-hit">
                    <button
                      type="button"
                      className="appendix-hit-btn"
                      style={{ gridTemplateColumns: "6.5ch minmax(0, 1fr)" }}
                      onClick={() => onSelectSlug(rec.slug)}
                    >
                      <span style={{ color: "var(--sage)" }}>[{rec.type}]</span>
                      <span>
                        <span style={{ color: "var(--ink)" }}>{rec.title}</span>
                        <span className="cell-sub">
                          {rec.slug} · {rec.agency} · {rec.incidentDate || rec.releaseDate || "undated"}
                        </span>
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
