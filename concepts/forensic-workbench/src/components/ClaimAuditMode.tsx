import { useEffect, useMemo, useState } from "react";
import type {
  ClaimItem,
  EvidenceState,
  PersonItem,
  RecordItem,
  TdpDataset,
  VerificationStatus,
} from "../types";
import {
  EVIDENCE_REL_META,
  MONETIZATION_META,
  VERDICT_META,
  dateHygieneDesc,
  extractPageRef,
  formatBytes,
  formatVenue,
  mediaUrl,
  shortHash,
} from "../utils";

interface ClaimAuditModeProps {
  data: TdpDataset;
  selectedClaimId: string;
  onSelectClaim: (claimId: string) => void;
  onOpenRecord: (slug: string) => void;
  onOpenBreakdown: (breakdownId: string) => void;
  onOpenPerson: (personId: string) => void;
  recordMap: Map<string, RecordItem>;
  personMap: Map<string, PersonItem>;
  mobilePane: "queue" | "canvas" | "inspector";
  onMobileSelectCanvas: () => void;
}

export function ClaimAuditMode({
  data,
  selectedClaimId,
  onSelectClaim,
  onOpenRecord,
  onOpenBreakdown,
  onOpenPerson,
  recordMap,
  personMap,
  mobilePane,
  onMobileSelectCanvas,
}: ClaimAuditModeProps) {
  const [verdictFilter, setVerdictFilter] = useState<VerificationStatus | "all">("all");
  const [evidenceFilter, setEvidenceFilter] = useState<EvidenceState | "all" | "status_basis_gap">("all");
  const [queueQuery, setQueueQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(18);
  const [selectedEvidenceIdx, setSelectedEvidenceIdx] = useState(0);
  const [activeRecSlug, setActiveRecSlug] = useState<string | null>(null);
  const [pageAnchor, setPageAnchor] = useState<number>(1);

  const selectedClaim: ClaimItem = useMemo(
    () => data.claims.find((c) => c.claim_id === selectedClaimId) || data.claims[0],
    [data.claims, selectedClaimId]
  );

  useEffect(() => {
    setSelectedEvidenceIdx(0);
    const firstSlug = selectedClaim.record_slugs[0] || null;
    setActiveRecSlug(firstSlug);
    const evPage = extractPageRef(selectedClaim.evidence[0]?.source_title) || 1;
    setPageAnchor(evPage);
  }, [selectedClaim]);

  const counts = useMemo(() => {
    const v = { corroborated: 0, contradicted: 0, unverified: 0, unfalsifiable: 0 };
    for (const c of data.claims) {
      v[c.verification_status] += 1;
    }
    return v;
  }, [data.claims]);

  const filteredClaims = useMemo(() => {
    const q = queueQuery.trim().toLowerCase();
    return data.claims.filter((c) => {
      if (verdictFilter !== "all" && c.verification_status !== verdictFilter) return false;
      if (evidenceFilter === "status_basis_gap" && !c.status_basis_gap) return false;
      if (
        evidenceFilter !== "all" &&
        evidenceFilter !== "status_basis_gap" &&
        c.evidence_state !== evidenceFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${c.person_name} ${c.quote_text} ${c.venue} ${c.claim_id} ${c.claim_date || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.claims, verdictFilter, evidenceFilter, queueQuery]);

  const claimant = personMap.get(selectedClaim.person_id);
  const vm = VERDICT_META[selectedClaim.verification_status];
  const activeRecord = activeRecSlug ? recordMap.get(activeRecSlug) || null : null;
  const selectedEv = selectedClaim.evidence[selectedEvidenceIdx] || null;
  const linkedFinding = useMemo(() => {
    if (!activeRecord) return null;
    return data.findings.find((f) => f.record_slug === activeRecord.slug) || null;
  }, [data.findings, activeRecord]);

  const totalClaims = data.claims.length;

  return (
    <>
      {/* LEFT PANE: CLAIM AUDIT QUEUE */}
      <aside
        className={`pane pane-left ${mobilePane !== "queue" ? "pane-hidden-mobile" : ""}`}
        aria-label="Claim audit queue"
      >
        <div className="pane-left-sticky">
          <div className="pane-head">
            <div className="pane-head-row" style={{ marginBottom: "7px" }}>
              <span className="eyebrow">
                <span className="eyebrow-n">01</span> CLAIM VERIFICATION QUEUE
              </span>
              <span className="count-tag">
                {filteredClaims.length}/{totalClaims}
              </span>
            </div>
            <div className="verdict-bar" title="Claims verdict breakdown: 63 corroborated, 43 contradicted, 229 unverified, 57 unfalsifiable">
              <div className="vb-corrob" style={{ width: `${(counts.corroborated / totalClaims) * 100}%` }} />
              <div className="vb-contra" style={{ width: `${(counts.contradicted / totalClaims) * 100}%` }} />
              <div className="vb-unverif" style={{ width: `${(counts.unverified / totalClaims) * 100}%` }} />
              <div className="vb-unfals" style={{ width: `${(counts.unfalsifiable / totalClaims) * 100}%` }} />
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "10px",
                marginTop: "5px",
                color: "var(--stone)",
              }}
            >
              <span className="v-corroborated">[✓] {counts.corroborated}</span>
              <span className="v-contradicted">[✗] {counts.contradicted}</span>
              <span className="v-unverified">[?] {counts.unverified}</span>
              <span className="v-unfalsifiable">[~] {counts.unfalsifiable}</span>
            </div>
          </div>

          <div className="filter-block">
            <input
              type="search"
              className="queue-input"
              value={queueQuery}
              onChange={(e) => setQueueQuery(e.target.value)}
              placeholder="Filter claims, claimant, venue…"
              aria-label="Filter claim queue"
            />
            <div className="chip-row">
              {(["all", "corroborated", "contradicted", "unverified", "unfalsifiable"] as const).map(
                (st) => {
                  const isActive = verdictFilter === st;
                  const label =
                    st === "all"
                      ? `all (${totalClaims})`
                      : `${VERDICT_META[st].glyph} ${VERDICT_META[st].short} (${counts[st]})`;
                  return (
                    <button
                      key={st}
                      type="button"
                      className={`chip ${
                        isActive
                          ? st === "contradicted"
                            ? "active-contra"
                            : st === "unverified"
                              ? "active-amber"
                              : "active"
                          : ""
                      }`}
                      onClick={() => setVerdictFilter(st)}
                    >
                      {label}
                    </button>
                  );
                }
              )}
            </div>
            <div className="chip-row">
              <button
                type="button"
                className={`chip ${evidenceFilter === "all" ? "active" : ""}`}
                onClick={() => setEvidenceFilter("all")}
              >
                ev:all
              </button>
              <button
                type="button"
                className={`chip ${evidenceFilter === "has_evidence" ? "active" : ""}`}
                onClick={() => setEvidenceFilter("has_evidence")}
              >
                has_evidence ({data.meta.evidenceState.has_evidence})
              </button>
              <button
                type="button"
                className={`chip ${evidenceFilter === "contextual_only" ? "active" : ""}`}
                onClick={() => setEvidenceFilter("contextual_only")}
              >
                contextual ({data.meta.evidenceState.contextual_only})
              </button>
              <button
                type="button"
                className={`chip ${evidenceFilter === "none" ? "active" : ""}`}
                onClick={() => setEvidenceFilter("none")}
              >
                none ({data.meta.evidenceState.none})
              </button>
              <button
                type="button"
                className={`chip ${evidenceFilter === "status_basis_gap" ? "active-amber" : ""}`}
                onClick={() => setEvidenceFilter("status_basis_gap")}
              >
                gap ({data.meta.counts.statusBasisGap})
              </button>
            </div>
          </div>

          <div className="queue-list">
            {filteredClaims.slice(0, visibleCount).map((c) => {
              const cvm = VERDICT_META[c.verification_status];
              const isSelected = c.claim_id === selectedClaim.claim_id;
              return (
                <button
                  key={c.claim_id}
                  type="button"
                  className={`queue-item ${isSelected ? "selected" : ""}`}
                  onClick={() => {
                    onSelectClaim(c.claim_id);
                    onMobileSelectCanvas();
                  }}
                >
                  <div className="queue-item-top">
                    <span className={cvm.cls} style={{ fontWeight: 700 }}>
                      {cvm.glyph} {c.person_name}
                    </span>
                    <span className="dim">{c.claim_date || "undated"}</span>
                  </div>
                  <div className="queue-item-title">&ldquo;{c.quote_text}&rdquo;</div>
                  <div className="queue-item-meta">
                    <span>{formatVenue(c.venue)}</span>
                    <span>·</span>
                    <span>
                      ev:{c.n_total}
                      {c.n_supports > 0 ? ` +${c.n_supports}` : ""}
                      {c.n_contradicts > 0 ? ` −${c.n_contradicts}` : ""}
                      {c.n_official > 0 ? ` ★${c.n_official}` : ""}
                    </span>
                    {c.record_slugs.length > 0 && (
                      <>
                        <span>·</span>
                        <span style={{ color: "var(--sage)" }}>{c.record_slugs.length} rec</span>
                      </>
                    )}
                    {c.status_basis_gap && <span style={{ color: "var(--amber)" }}>· GAP</span>}
                  </div>
                </button>
              );
            })}
            {filteredClaims.length > visibleCount && (
              <div style={{ padding: "10px 12px" }}>
                <button
                  type="button"
                  className="action-btn"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={() => setVisibleCount((n) => n + 25)}
                >
                  Load more ({filteredClaims.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* CENTER STAGE: CLAIM VERIFICATION + SIDE-BY-SIDE PRIMARY RECORD READER */}
      <main
        className={`pane pane-center ${mobilePane !== "canvas" ? "pane-hidden-mobile" : ""}`}
        aria-label="Claim verification canvas"
      >
        <div className="canvas-pad">
          {/* CLAIM DOSSIER HEADER */}
          <section className="dossier-header">
            <div className="dossier-top-row">
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span
                  className={`badge ${
                    selectedClaim.verification_status === "corroborated"
                      ? "badge-sage"
                      : selectedClaim.verification_status === "contradicted"
                        ? "badge-contra"
                        : selectedClaim.verification_status === "unverified"
                          ? "badge-amber"
                          : "badge-muted"
                  }`}
                >
                  {vm.glyph} {vm.label.toUpperCase()}
                </span>
                <span className="badge badge-muted">EV:{selectedClaim.evidence_state.toUpperCase()}</span>
                <span className="badge badge-muted">{formatVenue(selectedClaim.venue)}</span>
                <span className="dim" style={{ fontSize: "11px" }}>
                  {selectedClaim.claim_id}
                </span>
              </div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {selectedClaim.breakdown_id && (
                  <button
                    type="button"
                    className="action-btn action-btn-sage"
                    onClick={() => onOpenBreakdown(selectedClaim.breakdown_id!)}
                  >
                    Open Physics Lab ({selectedClaim.breakdown_id}) →
                  </button>
                )}
                {activeRecord && (
                  <button
                    type="button"
                    className="action-btn"
                    onClick={() => onOpenRecord(activeRecord.slug)}
                  >
                    Full OCR Table →
                  </button>
                )}
              </div>
            </div>

            {selectedClaim.status_basis_gap && (
              <div className="alert-gap">
                <strong>STATUS BASIS GAP DETECTED:</strong> Claim status is marked{" "}
                <code>{selectedClaim.verification_status}</code> while linked evidence rows are currently{" "}
                <code>{selectedClaim.evidence_state}</code>. Flagged automatically by TDP&apos;s audit rules for
                additional primary-source verification.
              </div>
            )}

            {/* CLAIMANT DOSSIER BADGE */}
            {claimant && (
              <div className="claimant-strip">
                <div className="claimant-left">
                  {claimant.portrait ? (
                    <img
                      src={claimant.portrait}
                      alt={claimant.name}
                      className="portrait-sm"
                      width={34}
                      height={34}
                    />
                  ) : (
                    <span className="portrait-fallback" style={{ width: 34, height: 34 }}>
                      {claimant.name
                        .split(" ")
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join("")}
                    </span>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <strong style={{ color: "var(--ink-strong)", fontSize: "13px" }}>
                        {claimant.name}
                      </strong>
                      <span className={`badge ${MONETIZATION_META[claimant.monetization.status].cls}`}>
                        {MONETIZATION_META[claimant.monetization.status].short}
                      </span>
                      {claimant.monetization.publicFilings.length > 0 && (
                        <span className="badge badge-muted">
                          {claimant.monetization.publicFilings.length} FILING
                          {claimant.monetization.publicFilings.length > 1 ? "S" : ""}
                        </span>
                      )}
                    </div>
                    <div className="muted" style={{ fontSize: "11px" }}>
                      {claimant.affiliation || claimant.roles} · track record:{" "}
                      <span className="v-corroborated">✓{claimant.claimCounts.corroborated}</span>{" "}
                      <span className="v-contradicted">✗{claimant.claimCounts.contradicted}</span>{" "}
                      <span className="v-unverified">?{claimant.claimCounts.unverified}</span>{" "}
                      <span className="v-unfalsifiable">~{claimant.claimCounts.unfalsifiable}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => onOpenPerson(claimant.person_id)}
                >
                  Inspect Dossier →
                </button>
              </div>
            )}

            {/* VERBATIM QUOTE PLATE */}
            <blockquote
              className={`quote-plate ${
                selectedClaim.verification_status === "contradicted"
                  ? "is-contra"
                  : selectedClaim.verification_status === "unverified"
                    ? "is-unverif"
                    : selectedClaim.verification_status === "unfalsifiable"
                      ? "is-unfals"
                      : ""
              }`}
            >
              &ldquo;{selectedClaim.quote_text}&rdquo;
            </blockquote>

            <div className="quote-meta">
              <span>
                <strong style={{ color: "var(--ink)" }}>Date:</strong> {selectedClaim.claim_date || "undated"}
              </span>
              <span>
                <strong style={{ color: "var(--ink)" }}>Venue:</strong>{" "}
                {selectedClaim.venue_detail || formatVenue(selectedClaim.venue)}
              </span>
              <span>
                <strong style={{ color: "var(--ink)" }}>Quote type:</strong> {selectedClaim.quote_type}
              </span>
              <span>
                <strong style={{ color: "var(--ink)" }}>Primary source:</strong>{" "}
                <a href={selectedClaim.primary_source_url} target="_blank" rel="noreferrer">
                  {selectedClaim.primary_source_title || selectedClaim.primary_source_url}
                </a>
              </span>
            </div>

            {selectedClaim.verification_notes && (
              <div className="assessment-box">
                <div className="assessment-label">VERIFICATION BASIS &amp; EDITORIAL ASSESSMENT</div>
                {selectedClaim.verification_notes}
              </div>
            )}
          </section>

          {/* SIDE-BY-SIDE PRIMARY EVIDENCE LEDGER + INLINE RECORD READER (ZERO TAB-HOPPING) */}
          <div className="split-stage">
            {/* LEFT SUB-PANE: EVIDENCE LEDGER */}
            <section className="stage-card">
              <div className="stage-card-head">
                <span className="eyebrow">
                  <span className="eyebrow-n">A</span> LINKED EVIDENCE ({selectedClaim.evidence.length})
                </span>
                <span style={{ fontSize: "10.5px", color: "var(--stone)" }}>
                  <span className="rel-supports">+{selectedClaim.n_supports}</span>{" "}
                  <span className="rel-contradicts">−{selectedClaim.n_contradicts}</span>{" "}
                  <span className="rel-official">★{selectedClaim.n_official}</span>{" "}
                  <span className="rel-contextual">·{selectedClaim.n_contextual}</span>
                </span>
              </div>
              <div className="stage-card-body">
                {selectedClaim.evidence.length === 0 ? (
                  <div className="muted" style={{ fontSize: "11.5px", padding: "8px 0" }}>
                    No primary evidence rows are attached to this claim yet (<code>evidence_state: none</code>).
                    Under TDP&apos;s verification rules, sworn testimony or press reporting without primary records
                    remains unverified.
                  </div>
                ) : (
                  selectedClaim.evidence.map((ev, idx) => {
                    const rm = EVIDENCE_REL_META[ev.relationship] || EVIDENCE_REL_META.contextual;
                    const isSel = idx === selectedEvidenceIdx;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        className={`ev-card ${isSel ? "active" : ""}`}
                        onClick={() => {
                          setSelectedEvidenceIdx(idx);
                          const p = extractPageRef(ev.source_title) || extractPageRef(ev.notes) || 1;
                          setPageAnchor(p);
                          // Try matching a linked record slug if URL/title overlaps
                          const titleLower = (ev.source_title || "").toLowerCase();
                          const matchedSlug = selectedClaim.record_slugs.find((sl) => {
                            const r = recordMap.get(sl);
                            if (!r) return false;
                            return (
                              (r.official_url && ev.source_url && r.official_url === ev.source_url) ||
                              (titleLower.includes("aaro") && sl.includes("aaro")) ||
                              (titleLower.includes("nasa") && sl.includes("nasa")) ||
                              (titleLower.includes("sasc") && sl.includes("sasc"))
                            );
                          });
                          if (matchedSlug) setActiveRecSlug(matchedSlug);
                        }}
                      >
                        <div className="ev-card-top">
                          <span className={rm.cls} style={{ fontWeight: 700 }}>
                            {rm.glyph} {rm.label.toUpperCase()}
                          </span>
                          <span className="dim">{ev.source_date || ev.source_kind || "undated"}</span>
                        </div>
                        <div style={{ color: "var(--ink-strong)", fontSize: "11.5px", lineHeight: 1.4 }}>
                          {ev.source_title || ev.source_url}
                        </div>
                        {ev.excerpt && <div className="ev-excerpt">&ldquo;{ev.excerpt}&rdquo;</div>}
                        {ev.notes && (
                          <div style={{ fontSize: "10.5px", color: "var(--dim)" }}>{ev.notes}</div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* RIGHT SUB-PANE: INLINE PRIMARY RECORD / #page=N READER */}
            <section className="stage-card">
              <div className="stage-card-head">
                <span className="eyebrow">
                  <span className="eyebrow-n">B</span> INLINE ARCHIVAL SOURCE READER
                </span>
                {activeRecord?.media?.path && (
                  <a
                    href={mediaUrl(data.meta.mediaBaseUrl, activeRecord.media.path, pageAnchor) || "#"}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: "10.5px", color: "var(--sage)" }}
                  >
                    media.thedisclosureproblem.com/…#page={pageAnchor} ↗
                  </a>
                )}
              </div>

              <div className="stage-card-body">
                {selectedClaim.record_slugs.length > 0 ? (
                  <>
                    <div className="tab-strip">
                      {selectedClaim.record_slugs.map((slug) => {
                        const r = recordMap.get(slug);
                        return (
                          <button
                            key={slug}
                            type="button"
                            className={`tab-pill ${activeRecSlug === slug ? "active" : ""}`}
                            onClick={() => setActiveRecSlug(slug)}
                          >
                            {r?.type ? `[${r.type}] ` : ""}
                            {r?.record_key || slug}
                          </button>
                        );
                      })}
                    </div>

                    {activeRecord && (
                      <>
                        <div
                          style={{
                            border: "1px solid var(--rule)",
                            background: "var(--bg)",
                            padding: "10px 11px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "6px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "8px",
                              flexWrap: "wrap",
                            }}
                          >
                            <strong style={{ color: "var(--ink-strong)", fontSize: "12px" }}>
                              {activeRecord.title}
                            </strong>
                            <span className={`badge ${dateHygieneDesc(activeRecord.incident_date_status).cls}`}>
                              {dateHygieneDesc(activeRecord.incident_date_status).badge}
                            </span>
                          </div>
                          <div className="muted" style={{ fontSize: "11px" }}>
                            {activeRecord.agency || "Archive"} · {activeRecord.incident_date || "undated"} ·{" "}
                            {formatBytes(activeRecord.media?.bytes)} ·{" "}
                            {activeRecord.pdf_pages ? `${activeRecord.pdf_pages} pp.` : activeRecord.type}
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "8px",
                              flexWrap: "wrap",
                              fontSize: "10.5px",
                            }}
                          >
                            <span className="dim">SHA-256: {shortHash(activeRecord.media?.sha256, 22)}</span>
                            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                              <label htmlFor="page-anchor-input" className="dim">
                                #page=
                              </label>
                              <input
                                id="page-anchor-input"
                                type="number"
                                min={1}
                                max={activeRecord.pdf_pages || 999}
                                value={pageAnchor}
                                onChange={(e) => setPageAnchor(Math.max(1, Number(e.target.value) || 1))}
                                style={{
                                  width: "52px",
                                  background: "var(--panel)",
                                  border: "1px solid var(--rule-strong)",
                                  padding: "1px 5px",
                                  fontSize: "10.5px",
                                }}
                              />
                              <button
                                type="button"
                                className="chip"
                                onClick={() => onOpenRecord(activeRecord.slug)}
                              >
                                Inspect Full Record →
                              </button>
                            </div>
                          </div>
                        </div>

                        {linkedFinding && (
                          <div className="assessment-box" style={{ borderColor: "var(--sage-dim)" }}>
                            <div className="assessment-label" style={{ color: "var(--sage)" }}>
                              OFFICIAL FINDING · {linkedFinding.issuing_body} ({linkedFinding.document_date})
                            </div>
                            <strong>{linkedFinding.title}:</strong> {linkedFinding.summary}
                          </div>
                        )}

                        {activeRecord.links.some((l) => l.assessment) && (
                          <div className="assessment-box">
                            <div className="assessment-label">AARO LINKED ASSESSMENT</div>
                            {activeRecord.links.find((l) => l.assessment)?.assessment}
                          </div>
                        )}

                        {activeRecord.text_excerpt ? (
                          <div>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                fontSize: "10px",
                                color: "var(--dim)",
                                marginBottom: "5px",
                              }}
                            >
                              <span>EXTRACTED RECORD TEXT EXCERPT ({activeRecord.text_source})</span>
                              <span>{activeRecord.text_engine}</span>
                            </div>
                            <pre className="doc-excerpt-box">{activeRecord.text_excerpt}</pre>
                          </div>
                        ) : (
                          <div className="microfilm-plate">
                            <div className="muted" style={{ fontSize: "11.5px" }}>
                              Primary artifact is hosted as <code>{activeRecord.media?.kind || activeRecord.type}</code>{" "}
                              ({formatBytes(activeRecord.media?.bytes)}) without a text layer.
                            </div>
                            {activeRecord.description && (
                              <div style={{ fontSize: "11.5px", color: "var(--ink)" }}>
                                {activeRecord.description}
                              </div>
                            )}
                            {activeRecord.media?.path && (
                              <div>
                                <a
                                  href={mediaUrl(data.meta.mediaBaseUrl, activeRecord.media.path) || "#"}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="action-btn action-btn-sage"
                                >
                                  Open Hosted Artifact on R2 ↗
                                </a>
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </>
                ) : selectedEv ? (
                  <div className="assessment-box">
                    <div className="assessment-label">EXTERNAL PRIMARY CITATION (NO ARCHIVED COPY IN VAULT)</div>
                    <div style={{ marginBottom: "6px", color: "var(--ink-strong)" }}>
                      {selectedEv.source_title}
                    </div>
                    {selectedEv.excerpt && (
                      <div className="ev-excerpt" style={{ marginBottom: "8px" }}>
                        &ldquo;{selectedEv.excerpt}&rdquo;
                      </div>
                    )}
                    <a href={selectedEv.source_url} target="_blank" rel="noreferrer">
                      {selectedEv.source_url} ↗
                    </a>
                  </div>
                ) : (
                  <div className="muted" style={{ fontSize: "11.5px" }}>
                    No archived records or external citations linked to this claim yet.
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
