import { useMemo, useState } from "react";
import type { RecordItem, RecordStratum, TdpDataset } from "../types";
import {
  STRATUM_META,
  dateHygieneDesc,
  formatBytes,
  formatNum,
  mediaUrl,
  shortHash,
} from "../utils";

interface DocumentOcrModeProps {
  data: TdpDataset;
  selectedRecordSlug: string;
  onSelectRecord: (slug: string) => void;
  mobilePane: "queue" | "canvas" | "inspector";
  onMobileSelectCanvas: () => void;
}

const STRATA_ORDER: RecordStratum[] = [
  "modern-pursue",
  "us-agency-nara",
  "foreign-gov",
  "cold-war-bluebook",
];

export function DocumentOcrMode({
  data,
  selectedRecordSlug,
  onSelectRecord,
  mobilePane,
  onMobileSelectCanvas,
}: DocumentOcrModeProps) {
  const [stratumFilter, setStratumFilter] = useState<RecordStratum | "all">("all");
  const [hygieneFilter, setHygieneFilter] = useState<string>("all");
  const [onlyNotesOrScans, setOnlyNotesOrScans] = useState<"all" | "ocr" | "scans" | "notes">("all");
  const [queueQuery, setQueueQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(18);
  const [viewMode, setViewMode] = useState<"split" | "scan" | "ocr">("split");
  const [imgFailed, setImgFailed] = useState(false);

  const selectedRecord: RecordItem = useMemo(
    () => data.records.find((r) => r.slug === selectedRecordSlug) || data.records[0],
    [data.records, selectedRecordSlug]
  );

  const editorialNote = data.recordNotes[selectedRecord.slug] || null;
  const dh = dateHygieneDesc(selectedRecord.incident_date_status);

  const filteredRecords = useMemo(() => {
    const q = queueQuery.trim().toLowerCase();
    return data.records.filter((r) => {
      if (stratumFilter !== "all" && r.stratum !== stratumFilter) return false;
      if (hygieneFilter !== "all" && r.incident_date_status !== hygieneFilter) return false;
      if (onlyNotesOrScans === "ocr" && !r.text_excerpt) return false;
      if (onlyNotesOrScans === "scans" && r.media_pages_count === 0) return false;
      if (onlyNotesOrScans === "notes" && !r.has_editorial_note) return false;
      if (q) {
        const hay = `${r.slug} ${r.record_key || ""} ${r.title} ${r.agency || ""} ${r.collection || ""} ${r.location || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.records, stratumFilter, hygieneFilter, onlyNotesOrScans, queueQuery]);

  const hostedLink = mediaUrl(data.meta.mediaBaseUrl, selectedRecord.media?.path);
  const previewLink = selectedRecord.thumbnail_url
    ? `${data.meta.mediaBaseUrl}/${selectedRecord.thumbnail_url.replace(/^\/+/, "")}`
    : null;

  return (
    <>
      {/* LEFT PANE: STRATIFIED RECORD VAULT */}
      <aside
        className={`pane pane-left ${mobilePane !== "queue" ? "pane-hidden-mobile" : ""}`}
        aria-label="Stratified record vault"
      >
        <div className="pane-left-sticky">
          <div className="pane-head">
            <div className="pane-head-row" style={{ marginBottom: "5px" }}>
              <span className="eyebrow">
                <span className="eyebrow-n">03</span> STRATIFIED RECORD VAULT
              </span>
              <span className="count-tag">
                {filteredRecords.length} / {data.meta.counts.recordsSampled}
              </span>
            </div>
            <div style={{ fontSize: "10px", color: "var(--dim)", lineHeight: 1.45 }}>
              Stratified workbench sample ({data.meta.counts.recordsSampled} of{" "}
              <strong style={{ color: "var(--stone)" }}>{formatNum(data.meta.counts.records)}</strong> full
              corpus records; {formatNum(data.meta.counts.mediaPages)} page scans indexed).
            </div>
          </div>

          <div className="filter-block">
            <input
              type="search"
              className="queue-input"
              value={queueQuery}
              onChange={(e) => setQueueQuery(e.target.value)}
              placeholder="Filter slug, agency, location, Blue Book…"
              aria-label="Filter record vault"
            />

            {/* Stratified corpus buckets separating modern disclosures from Cold War Blue Book */}
            <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
              <button
                type="button"
                className={`chip ${stratumFilter === "all" ? "active" : ""}`}
                style={{ justifyContent: "space-between", width: "100%" }}
                onClick={() => setStratumFilter("all")}
              >
                <span>ALL STRATA</span>
                <span className="dim">
                  {data.meta.counts.recordsSampled} / {formatNum(data.meta.counts.records)}
                </span>
              </button>
              {STRATA_ORDER.map((st) => {
                const sm = STRATUM_META[st];
                return (
                  <button
                    key={st}
                    type="button"
                    className={`chip ${stratumFilter === st ? "active" : ""}`}
                    style={{ justifyContent: "space-between", width: "100%" }}
                    onClick={() => setStratumFilter(st)}
                    title={sm.desc}
                  >
                    <span>
                      {sm.code} {sm.label}
                    </span>
                    <span className="dim">
                      {data.meta.strataSampled[st]}/{formatNum(data.meta.strataTotals[st])}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="chip-row">
              {(["all", "ocr", "scans", "notes"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`chip ${onlyNotesOrScans === f ? "active" : ""}`}
                  onClick={() => setOnlyNotesOrScans(f)}
                >
                  {f === "all"
                    ? "all"
                    : f === "ocr"
                      ? "has text/OCR"
                      : f === "scans"
                        ? "multi-scan pages"
                        : "editorial note (1)"}
                </button>
              ))}
            </div>

            <div className="chip-row">
              {(["all", "ok", "partial", "pivot_fixed"] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  className={`chip ${
                    hygieneFilter === h ? (h === "pivot_fixed" ? "active-amber" : "active") : ""
                  }`}
                  onClick={() => setHygieneFilter(h)}
                >
                  date:{h}
                </button>
              ))}
            </div>
          </div>

          <div className="queue-list">
            {filteredRecords.slice(0, visibleCount).map((r) => {
              const isSel = r.slug === selectedRecord.slug;
              const rdh = dateHygieneDesc(r.incident_date_status);
              return (
                <button
                  key={r.slug}
                  type="button"
                  className={`queue-item ${isSel ? "selected" : ""}`}
                  onClick={() => {
                    onSelectRecord(r.slug);
                    setImgFailed(false);
                    onMobileSelectCanvas();
                  }}
                >
                  <div className="queue-item-top">
                    <span style={{ color: "var(--ink-strong)", fontWeight: 600 }}>
                      [{r.type || "FILE"}] {r.record_key || r.slug}
                    </span>
                    <span className="dim">{r.incident_date || "undated"}</span>
                  </div>
                  <div className="queue-item-title">{r.title}</div>
                  <div className="queue-item-meta">
                    <span>{r.collection || (r.release_tranche ? `T0${r.release_tranche}` : "archive")}</span>
                    {r.has_editorial_note && <span style={{ color: "var(--sage)" }}>· EDITORIAL NOTE</span>}
                    {r.media_pages_count > 0 && <span>· {r.media_pages_count} scans</span>}
                    {r.incident_date_status === "pivot_fixed" && (
                      <span className={rdh.cls} style={{ border: 0, background: "transparent", padding: 0 }}>
                        · PIVOT_FIXED
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
            {filteredRecords.length > visibleCount && (
              <div style={{ padding: "10px 12px" }}>
                <button
                  type="button"
                  className="action-btn"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={() => setVisibleCount((n) => n + 25)}
                >
                  Load more ({filteredRecords.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* CENTER STAGE: FULL-WIDTH ARCHIVAL DOCUMENT & OCR READER TABLE */}
      <main
        className={`pane pane-center ${mobilePane !== "canvas" ? "pane-hidden-mobile" : ""}`}
        aria-label="Archival document and OCR inspection table"
      >
        <div className="canvas-pad">
          {/* DOCUMENT METADATA HEADER */}
          <section className="dossier-header">
            <div className="dossier-top-row">
              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                <span className="badge badge-muted">{STRATUM_META[selectedRecord.stratum].code}</span>
                <span className="badge badge-muted">{selectedRecord.type || "FILE"}</span>
                <span className={`badge ${dh.cls}`}>{dh.badge}</span>
                {selectedRecord.redacted && <span className="badge badge-contra">███ REDACTED</span>}
                {selectedRecord.has_editorial_note && (
                  <span className="badge badge-sage">EDITORIAL RESEARCH NOTE</span>
                )}
              </div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {hostedLink && (
                  <a
                    href={hostedLink}
                    target="_blank"
                    rel="noreferrer"
                    className="action-btn action-btn-sage"
                  >
                    Open on media.thedisclosureproblem.com ↗
                  </a>
                )}
                {selectedRecord.official_url && (
                  <a
                    href={selectedRecord.official_url}
                    target="_blank"
                    rel="noreferrer"
                    className="action-btn"
                  >
                    Official Source ↗
                  </a>
                )}
              </div>
            </div>

            <h1 className="dossier-title">{selectedRecord.title}</h1>

            <div className="quote-meta">
              <span>
                <strong style={{ color: "var(--ink)" }}>Slug:</strong> {selectedRecord.slug}
              </span>
              <span>
                <strong style={{ color: "var(--ink)" }}>Agency:</strong> {selectedRecord.agency || "—"}
              </span>
              <span>
                <strong style={{ color: "var(--ink)" }}>Collection:</strong>{" "}
                {selectedRecord.collection ||
                  (selectedRecord.release_tranche ? `PURSUE Tranche 0${selectedRecord.release_tranche}` : "—")}
              </span>
              <span>
                <strong style={{ color: "var(--ink)" }}>Incident date:</strong>{" "}
                {selectedRecord.incident_date || "undated"}
                {selectedRecord.incident_date_published &&
                selectedRecord.incident_date_published !== selectedRecord.incident_date
                  ? ` (source printed: ${selectedRecord.incident_date_published})`
                  : ""}
              </span>
              <span>
                <strong style={{ color: "var(--ink)" }}>Size / Pages:</strong>{" "}
                {formatBytes(selectedRecord.media?.bytes)}
                {selectedRecord.pdf_pages ? ` · ${selectedRecord.pdf_pages} pages` : ""}
              </span>
            </div>

            {selectedRecord.description && (
              <div className="assessment-box">
                <div className="assessment-label">OFFICIAL ARCHIVAL DESCRIPTION</div>
                {selectedRecord.description}
              </div>
            )}
          </section>

          {/* EDITORIAL RESEARCH NOTE (NARA-UAP-D001) */}
          {editorialNote && (
            <section className="editorial-note">
              <div className="dossier-top-row">
                <span className="eyebrow" style={{ color: "var(--sage)" }}>
                  <span className="eyebrow-n">NOTE</span> TDP EDITORIAL RESEARCH NOTE — {editorialNote.slug}
                </span>
                <span className="dim" style={{ fontSize: "10.5px" }}>
                  published {editorialNote.date} · verbatim from site/src/lib/recordNotes.tsx
                </span>
              </div>
              {editorialNote.paragraphs.map((p, i) => (
                <p key={i} className={p.dim ? "dim-p" : ""}>
                  {p.heading && (
                    <strong style={{ color: "var(--ink-strong)" }}>{p.heading} </strong>
                  )}
                  {p.text}
                </p>
              ))}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", paddingTop: "4px" }}>
                <span className="dim" style={{ fontSize: "10.5px", alignSelf: "center" }}>
                  Cross-referenced records in note:
                </span>
                {["nara-uap-d002", "bluebook-302554913"].map((sl) => (
                  <button
                    key={sl}
                    type="button"
                    className="action-btn action-btn-sage"
                    onClick={() => {
                      onSelectRecord(sl);
                      setImgFailed(false);
                    }}
                  >
                    Inspect {sl} →
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* SYNCHRONIZED SCAN VS. OCR INSPECTION TABLE */}
          <section className="stage-card">
            <div className="stage-card-head">
              <span className="eyebrow">
                <span className="eyebrow-n">TABLE</span> SYNCHRONIZED SCAN VS. OCR INSPECTION
              </span>
              <div className="tab-strip">
                <button
                  type="button"
                  className={`tab-pill ${viewMode === "split" ? "active" : ""}`}
                  onClick={() => setViewMode("split")}
                >
                  Side-by-Side
                </button>
                <button
                  type="button"
                  className={`tab-pill ${viewMode === "scan" ? "active" : ""}`}
                  onClick={() => setViewMode("scan")}
                >
                  Scan / Plate Only
                </button>
                <button
                  type="button"
                  className={`tab-pill ${viewMode === "ocr" ? "active" : ""}`}
                  onClick={() => setViewMode("ocr")}
                >
                  Raw OCR / Text Only
                </button>
              </div>
            </div>

            <div className="stage-card-body">
              <div className={viewMode === "split" ? "split-stage" : ""}>
                {/* SCAN / MICROFILM PLATE */}
                {(viewMode === "split" || viewMode === "scan") && (
                  <div className="microfilm-plate">
                    <div className="microfilm-corners">
                      <span>SCAN / MICROFILM PLATE</span>
                      <span>
                        {selectedRecord.media?.status === "hosted"
                          ? `R2 HOSTED · ${selectedRecord.media.path}`
                          : "CATALOGUE ENTRY"}
                      </span>
                    </div>

                    <div className="microfilm-frame">
                      {previewLink && !imgFailed ? (
                        <img
                          src={previewLink}
                          alt={`Preview scan for ${selectedRecord.title}`}
                          className="microfilm-preview-img"
                          onError={() => setImgFailed(true)}
                        />
                      ) : (
                        <>
                          <div style={{ fontSize: "10.5px", color: "var(--sage)", letterSpacing: "0.14em" }}>
                            [ ARCHIVAL DOCUMENT PLATE — OFFLINE PREVIEW PLACEHOLDER ]
                          </div>
                          <div style={{ color: "var(--ink-strong)", fontSize: "12.5px", maxWidth: "420px" }}>
                            {selectedRecord.title}
                          </div>
                          <div className="dim" style={{ fontSize: "11px" }}>
                            Full 70.04 GB PDF/scan corpus streams from{" "}
                            <code>media.thedisclosureproblem.com</code> via HTTP range requests.
                          </div>
                          <div className="muted" style={{ fontSize: "10.5px" }}>
                            SHA-256: {shortHash(selectedRecord.media?.sha256, 32)}
                          </div>
                          {hostedLink && (
                            <a
                              href={hostedLink}
                              target="_blank"
                              rel="noreferrer"
                              className="action-btn action-btn-sage"
                              style={{ marginTop: "4px" }}
                            >
                              Stream Original File ({formatBytes(selectedRecord.media?.bytes)}) ↗
                            </a>
                          )}
                        </>
                      )}
                    </div>

                    <div style={{ fontSize: "10.5px", color: "var(--stone)", lineHeight: 1.5 }}>
                      <strong style={{ color: "var(--ink)" }}>Why side-by-side verification matters:</strong>{" "}
                      1940s–1960s microfilm scans (especially Project Blue Book T1206 rolls) contain skewed forms,
                      handwritten margins, and carbon-copy bleed that cause raw Tesseract OCR to misread dates,
                      bearings, and observer fields. Always verify extracted text against the page image.
                    </div>
                  </div>
                )}

                {/* EXTRACTED TEXT / RAW OCR PLATE */}
                {(viewMode === "split" || viewMode === "ocr") && (
                  <div className="microfilm-plate">
                    <div className="microfilm-corners">
                      <span>EXTRACTED TEXT / RAW OCR</span>
                      <span>{selectedRecord.text_engine || "NO REPO TEXT LAYER"}</span>
                    </div>

                    {selectedRecord.ocr_noise && (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "8px",
                          flexWrap: "wrap",
                          padding: "6px 9px",
                          background: "var(--bg)",
                          border: "1px solid var(--rule)",
                          fontSize: "10.5px",
                        }}
                      >
                        <span
                          className={`badge ${
                            selectedRecord.ocr_noise.grade === "clean_text"
                              ? "badge-sage"
                              : selectedRecord.ocr_noise.grade === "moderate_noise"
                                ? "badge-amber"
                                : "badge-contra"
                          }`}
                        >
                          OCR DIAGNOSTIC: {selectedRecord.ocr_noise.grade.toUpperCase()}
                        </span>
                        <span className="muted">
                          garbled tokens: {selectedRecord.ocr_noise.garbledTokenPct}% · non-ASCII/noise chars:{" "}
                          {selectedRecord.ocr_noise.weirdCharPct}%
                        </span>
                      </div>
                    )}

                    {selectedRecord.text_excerpt ? (
                      <>
                        <pre className="doc-excerpt-box">{selectedRecord.text_excerpt}</pre>
                        <div className="dim" style={{ fontSize: "10px" }}>
                          Source: {selectedRecord.text_source} (excerpt capped at 3,600 chars in workbench bundle).
                        </div>
                      </>
                    ) : selectedRecord.stratum === "cold-war-bluebook" ? (
                      <div className="assessment-box">
                        <div className="assessment-label">EXTERNAL BLUE BOOK OCR INDEX (BB D1)</div>
                        Live Project Blue Book page-by-page Tesseract OCR (110k+ indexed pages) lives in the
                        separate <code>BB</code> Cloudflare D1 database built outside this git repository. In this
                        offline workbench, the real per-page NARA scan provenance rows from{" "}
                        <code>media_pages</code> ({formatNum(selectedRecord.media_pages_count)} pages for this file
                        out of <strong>{formatNum(data.meta.counts.mediaPages)}</strong> total) are shown below.
                      </div>
                    ) : (
                      <div className="assessment-box">
                        <div className="assessment-label">NO TEXT LAYER IN LOCAL REPO</div>
                        This artifact ({selectedRecord.type || "FILE"}) has no bundled OCR excerpt in{" "}
                        <code>site.db</code> or <code>ocr_text.jsonl</code>. Inspect the original hosted file on{" "}
                        <code>media.thedisclosureproblem.com</code>.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* PAGE-LEVEL MEDIA_PAGES PROVENANCE TABLE (BLUE BOOK / ARCHIVES NZ) */}
              {selectedRecord.media_pages_sample.length > 0 && (
                <div className="stage-card" style={{ marginTop: "4px" }}>
                  <div className="stage-card-head">
                    <span className="eyebrow">
                      <span className="eyebrow-n">MP</span> PAGE-LEVEL SCAN PROVENANCE (SHOWING{" "}
                      {selectedRecord.media_pages_sample.length} OF {selectedRecord.media_pages_count} PAGES ·{" "}
                      {formatNum(data.meta.counts.mediaPages)} CORPUS TOTAL)
                    </span>
                  </div>
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Page</th>
                          <th>Official NARA / Archive Scan Path</th>
                          <th>Bytes</th>
                          <th>Page SHA-256</th>
                          <th>Deep Link</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedRecord.media_pages_sample.map((mp) => (
                          <tr key={mp.page}>
                            <td style={{ color: "var(--ink-strong)" }}>p.{mp.page}</td>
                            <td className="mono-wrap" style={{ fontSize: "10.5px", color: "var(--stone)" }}>
                              {mp.url}
                            </td>
                            <td style={{ whiteSpace: "nowrap" }}>{formatBytes(mp.bytes)}</td>
                            <td className="dim">{shortHash(mp.sha256, 16)}</td>
                            <td style={{ whiteSpace: "nowrap" }}>
                              {selectedRecord.media?.path && (
                                <a
                                  href={mediaUrl(data.meta.mediaBaseUrl, selectedRecord.media.path, mp.page) || "#"}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ color: "var(--sage)" }}
                                >
                                  #page={mp.page} ↗
                                </a>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* CORPUS STRATA & PROVENANCE FOOTER BAR */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "8px",
                  padding: "8px 10px",
                  background: "var(--bg)",
                  border: "1px solid var(--rule)",
                  fontSize: "10.5px",
                  color: "var(--dim)",
                }}
              >
                <span>
                  Corpus archive: <strong style={{ color: "var(--stone)" }}>{formatNum(data.meta.counts.records)}</strong>{" "}
                  records · <strong style={{ color: "var(--stone)" }}>{formatNum(data.meta.counts.hostedMedia)}</strong>{" "}
                  hosted files ({formatBytes(data.meta.counts.hostedMediaBytes)})
                </span>
                <span>
                  Multi-scan provenance:{" "}
                  <strong style={{ color: "var(--stone)" }}>{formatNum(data.meta.counts.mediaPages)}</strong>{" "}
                  <code>media_pages</code> across {formatNum(data.meta.counts.multiScanPdfs)} PDFs
                </span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
