import { useMemo, useState } from "react";
import type { SpecimenRecord, StratumId, TdpData } from "../types";
import {
  STRATUM_META,
  formatBytes,
  formatCount,
  formatRecordDate,
  pct,
  safeHost,
  shortSha,
} from "../utils";

export function ArchivaRoom({
  data,
  selectedStratum,
  onSelectStratum,
  selectedRecordSlug,
  onSelectRecordSlug,
}: {
  data: TdpData;
  selectedStratum: StratumId | "all";
  onSelectStratum: (s: StratumId | "all") => void;
  selectedRecordSlug: string;
  onSelectRecordSlug: (slug: string) => void;
}) {
  const { meta, strata, collections, decades, undatedByStratum, releases, specimenRecords, scholia, findings } = data;

  const [excludeBlueBookChart, setExcludeBlueBookChart] = useState(false);
  const [collectionFilter, setCollectionFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [onlyRedacted, setOnlyRedacted] = useState(false);
  const [onlyDateFixed, setOnlyDateFixed] = useState(false);
  const [vaultQuery, setVaultQuery] = useState("");
  const [showFindingsRegister, setShowFindingsRegister] = useState(false);

  const maxDecadeVal = useMemo(() => {
    return Math.max(
      1,
      ...decades.map((d) =>
        excludeBlueBookChart ? d.modern_us + d.foreign_parliaments + d.cold_war_us : d.total
      )
    );
  }, [decades, excludeBlueBookChart]);

  const availableCollections = useMemo(() => {
    if (selectedStratum === "all") return collections;
    return collections.filter((c) => c.stratum === selectedStratum);
  }, [collections, selectedStratum]);

  const specimenTypes = useMemo(() => {
    const s = new Set<string>();
    specimenRecords.forEach((r) => {
      if (r.type) s.add(r.type);
    });
    return Array.from(s).sort();
  }, [specimenRecords]);

  const filteredSpecimens = useMemo(() => {
    const q = vaultQuery.trim().toLowerCase();
    return specimenRecords.filter((r) => {
      if (selectedStratum !== "all" && r.stratum !== selectedStratum) return false;
      if (collectionFilter !== "all" && r.collection !== collectionFilter) return false;
      if (typeFilter !== "all" && r.type !== typeFilter) return false;
      if (onlyRedacted && !r.redacted) return false;
      if (onlyDateFixed && r.incidentDateStatus !== "pivot_fixed" && r.incidentDateStatus !== "corrected") {
        return false;
      }
      if (q) {
        const hay = `${r.slug} ${r.title} ${r.agency ?? ""} ${r.collectionLabel} ${r.location ?? ""} ${r.description ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [specimenRecords, selectedStratum, collectionFilter, typeFilter, onlyRedacted, onlyDateFixed, vaultQuery]);

  const activeRecord: SpecimenRecord =
    specimenRecords.find((r) => r.slug === selectedRecordSlug) ??
    filteredSpecimens[0] ??
    specimenRecords[0];

  const activeDate = formatRecordDate(activeRecord);
  const naraScholium = scholia[0];

  return (
    <div className="room-stack">
      <header className="room-header">
        <div className="folio-kicker mono">
          FOLIO IV · ΑΡΧΕΙΑ &amp; ΣΧΟΛΙΑ (ARCHIVA — STRATIFIED VAULT &amp; MARGINALIA)
        </div>
        <h1 className="room-h1">Stratified Primary Vault &amp; Scholarly Scholia</h1>
        <p className="room-lede">
          Project Blue Book&apos;s 10,749 Cold War microfilm files make up <strong>64.9%</strong> of the{" "}
          <strong>{formatCount(meta.totalRecords)}-record</strong> corpus. Here, modern disclosure releases (PURSUE
          T01–T09, AARO, Congress, and 13+ foreign parliaments) are architecturally separated from Cold War stacks so
          historical volume never obscures contemporary evidence.
        </p>
      </header>

      {/* 4 STRATA SELECTOR */}
      <section className="strata-selector-grid">
        <button
          type="button"
          className={`stratum-card stratum-all ${selectedStratum === "all" ? "active" : ""}`}
          onClick={() => {
            onSelectStratum("all");
            setCollectionFilter("all");
          }}
        >
          <div className="stratum-top mono">
            <span className="ochre-text">ALL STRATA</span>
            <span className="muted">{meta.collectionCount} COLLECTIONS</span>
          </div>
          <div className="stratum-title">Complete Primary Corpus</div>
          <div className="stratum-count mono">
            {formatCount(meta.totalRecords)} <span className="muted">(100%)</span>
          </div>
          <div className="stratum-foot mono">
            {formatCount(meta.hostedFiles)} hosted · {formatBytes(meta.hostedBytes)}
          </div>
        </button>

        {strata.map((st) => {
          const sm = STRATUM_META[st.id];
          const isActive = selectedStratum === st.id;
          return (
            <button
              key={st.id}
              type="button"
              className={`stratum-card stratum-${st.id} ${isActive ? "active" : ""}`}
              onClick={() => {
                onSelectStratum(st.id);
                setCollectionFilter("all");
              }}
            >
              <div className="stratum-top mono">
                <span className="ochre-text">STRATUM {sm.numeral}</span>
                <span className="muted">{st.collectionCount} col.</span>
              </div>
              <div className="stratum-title">{sm.short}</div>
              <div className="stratum-count mono">
                {formatCount(st.recordCount)}{" "}
                <span className="muted">({pct(st.recordCount, meta.totalRecords)})</span>
              </div>
              <div className="stratum-foot mono">{formatBytes(st.hostedBytes)} hosted</div>
            </button>
          );
        })}
      </section>

      {/* STRATIFIED DECADE & COLLECTION VISUALIZATION */}
      <section className="plate-frame stratigraphy-plate">
        <div className="section-head-row">
          <div>
            <div className="folio-kicker mono">CHRONOLOGICAL STRATIGRAPHY · 1940s–2020s</div>
            <h2 className="section-h2">Records by Incident Decade &amp; Stratum</h2>
          </div>
          <div className="chart-toggle-row">
            <button
              type="button"
              className={`filter-pill ${!excludeBlueBookChart ? "active" : ""}`}
              onClick={() => setExcludeBlueBookChart(false)}
            >
              All 16,555 Records
            </button>
            <button
              type="button"
              className={`filter-pill ${excludeBlueBookChart ? "active" : ""}`}
              onClick={() => setExcludeBlueBookChart(true)}
            >
              Exclude Blue Book (Modern &amp; Foreign Signal)
            </button>
          </div>
        </div>

        <div className="decade-legend mono">
          <span>
            <i className="leg-dot leg-modern" /> Modern U.S. (849)
          </span>
          <span>
            <i className="leg-dot leg-foreign" /> Foreign Parliaments (2,396)
          </span>
          <span>
            <i className="leg-dot leg-coldwar" /> U.S. Historical Agencies (2,561)
          </span>
          {!excludeBlueBookChart && (
            <span>
              <i className="leg-dot leg-bluebook" /> Project Blue Book (10,749)
            </span>
          )}
          <span className="muted">
            Undated: {formatCount(excludeBlueBookChart ? undatedByStratum.total - undatedByStratum.bluebook : undatedByStratum.total)}
          </span>
        </div>

        <div className="decade-bars-grid">
          {decades.map((d) => {
            const totalShown = excludeBlueBookChart
              ? d.modern_us + d.foreign_parliaments + d.cold_war_us
              : d.total;
            const totalH = (totalShown / maxDecadeVal) * 100;
            const denom = totalShown || 1;
            return (
              <div key={d.decade} className="decade-col">
                <div className="decade-val mono">{formatCount(totalShown)}</div>
                <div className="decade-bar-slot">
                  <div className="decade-bar-stack" style={{ height: `${Math.max(2, totalH)}%` }}>
                    <div
                      className="dseg leg-modern"
                      style={{ height: `${(d.modern_us / denom) * 100}%` }}
                      title={`Modern U.S.: ${d.modern_us}`}
                    />
                    <div
                      className="dseg leg-foreign"
                      style={{ height: `${(d.foreign_parliaments / denom) * 100}%` }}
                      title={`Foreign Parliaments: ${d.foreign_parliaments}`}
                    />
                    <div
                      className="dseg leg-coldwar"
                      style={{ height: `${(d.cold_war_us / denom) * 100}%` }}
                      title={`U.S. Historical: ${d.cold_war_us}`}
                    />
                    {!excludeBlueBookChart && (
                      <div
                        className="dseg leg-bluebook"
                        style={{ height: `${(d.bluebook / denom) * 100}%` }}
                        title={`Project Blue Book: ${d.bluebook}`}
                      />
                    )}
                  </div>
                </div>
                <div className="decade-lbl mono">{d.decade}s</div>
              </div>
            );
          })}
        </div>

        {/* PURSUE T01–T09 provenance & Date Hygiene strip */}
        <div className="provenance-strip">
          <div className="provenance-box">
            <div className="micro-kicker mono">PURSUE WAR.GOV TRANCHES (T01–T09 · 600 RECORDS · 0 MISSING)</div>
            <div className="tranche-chips mono">
              {releases.map((rel) => (
                <span key={rel.tranche} className="tranche-chip" title={`Released ${rel.releaseDate} · ${formatBytes(rel.hostedMediaBytes)}`}>
                  <strong>T0{rel.tranche}</strong> {rel.recordCount}
                </span>
              ))}
            </div>
          </div>
          <div className="provenance-box">
            <div className="micro-kicker mono">EXPLICIT DATE HYGIENE (PUBLISHED DATES PRESERVED)</div>
            <div className="hygiene-chips mono">
              <span><strong className="ochre-text">{meta.dateHygiene.pivot_fixed}</strong> century-pivot fixed (1945–67)</span>
              <span><strong>{meta.dateHygiene.corrected}</strong> hand-corrected</span>
              <span><strong>{meta.dateHygiene.estimated}</strong> Blue Book c. year</span>
              <span><strong>{meta.redactedCount}</strong> redacted</span>
            </div>
          </div>
        </div>
      </section>

      {/* EXPANDED SCHOLARLY READING TABLE (CURATED SPECIMEN SUBSET) */}
      <section className="vault-reading-section">
        <div className="specimen-disclosure-banner mono">
          <span className="ochre-text">TRANSPARENT SCOPE NOTICE:</span> {meta.specimenNote} Full 16,555-record live
          D1/FTS5 index &amp; 110k-page Blue Book OCR remain served on{" "}
          <span className="verdigris-text">thedisclosureproblem.com</span>.
        </div>

        <div className="plate-frame filter-toolbar">
          <div className="filter-controls-row">
            <select
              className="sch-select mono"
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              aria-label="Filter by collection"
            >
              <option value="all">
                All collections in stratum ({availableCollections.length})
              </option>
              {availableCollections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.short} — {formatCount(c.recordCount)} total
                </option>
              ))}
            </select>

            <select
              className="sch-select mono"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter by record type"
            >
              <option value="all">All types</option>
              {specimenTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <label className="check-toggle">
              <input
                type="checkbox"
                checked={onlyRedacted}
                onChange={(e) => setOnlyRedacted(e.target.checked)}
              />
              <span>Redacted only</span>
            </label>

            <label className="check-toggle">
              <input
                type="checkbox"
                checked={onlyDateFixed}
                onChange={(e) => setOnlyDateFixed(e.target.checked)}
              />
              <span>Date-corrected (*)</span>
            </label>

            <input
              type="search"
              className="sch-input"
              placeholder="Search specimen title, slug, agency, location…"
              value={vaultQuery}
              onChange={(e) => setVaultQuery(e.target.value)}
              aria-label="Search specimen records"
            />
          </div>
        </div>

        <div className="reading-desk-split">
          {/* LEFT: SPECIMEN TABLE */}
          <div className="plate-frame specimen-list-panel">
            <div className="register-count mono">
              SHOWING {filteredSpecimens.length} OF {meta.specimenRecordCount} CURATED SPECIMENS (FROM{" "}
              {formatCount(meta.totalRecords)} ARCHIVED)
            </div>
            <div className="specimen-rows">
              {filteredSpecimens.map((rec) => {
                const isSelected = rec.slug === activeRecord.slug;
                const dInfo = formatRecordDate(rec);
                return (
                  <button
                    key={rec.slug}
                    type="button"
                    className={`specimen-row ${isSelected ? "active" : ""}`}
                    onClick={() => onSelectRecordSlug(rec.slug)}
                  >
                    <div className="specimen-row-top mono">
                      <span className="pill-subtle">{rec.type ?? "REC"}</span>
                      <span className="ochre-text">{rec.collectionShort}</span>
                      <span className="muted">{dInfo.short}</span>
                      {rec.redacted && <span className="cinnabar-text">███ REDACTED</span>}
                    </div>
                    <div className="specimen-row-title">{rec.title}</div>
                    <div className="specimen-row-foot mono">
                      <span>{rec.agency ?? "—"}</span>
                      <span>{formatBytes(rec.bytes)}</span>
                      <span className="verdigris-text">{shortSha(rec.sha256, 10)}</span>
                    </div>
                  </button>
                );
              })}
              {filteredSpecimens.length === 0 && (
                <div className="empty-state">No curated specimens match the active filters.</div>
              )}
            </div>
          </div>

          {/* RIGHT: ILLUMINATED SCHOLARLY READING DESK */}
          <aside className="plate-frame reading-desk">
            <div className="folio-kicker mono">
              SPECIMEN READING DESK · SLUG <span className="ochre-text">{activeRecord.slug}</span>
              {activeRecord.releaseTranche != null && ` · PURSUE TRANCHE 0${activeRecord.releaseTranche}`}
            </div>
            <h2 className="reading-title">{activeRecord.title}</h2>

            <dl className="provenance-dl">
              <div>
                <dt>Collection &amp; Stratum</dt>
                <dd>
                  {activeRecord.collectionLabel}{" "}
                  <span className="mono ochre-text">({STRATUM_META[activeRecord.stratum].short})</span>
                </dd>
              </div>
              <div>
                <dt>Issuing Agency</dt>
                <dd>{activeRecord.agency ?? "—"}</dd>
              </div>
              <div>
                <dt>Incident / Document Date</dt>
                <dd>
                  <span className="mono">{activeDate.short}</span>
                  {activeDate.note && <div className="micro-meta">{activeDate.note}</div>}
                </dd>
              </div>
              <div>
                <dt>Location &amp; Classification</dt>
                <dd>
                  {activeRecord.location ?? "not stated"}{" "}
                  {activeRecord.redacted && <span className="mono cinnabar-text"> · ███ REDACTED</span>}
                </dd>
              </div>
              <div>
                <dt>File &amp; Page Count</dt>
                <dd className="mono">
                  {activeRecord.filename ?? "catalogue entry only"} · {formatBytes(activeRecord.bytes)}
                  {activeRecord.pageCount ? ` · ${activeRecord.pageCount} pp.` : ""}
                  {activeRecord.mediaStatus ? ` · ${activeRecord.mediaStatus}` : ""}
                </dd>
              </div>
              <div>
                <dt>SHA-256 Checksum</dt>
                <dd className="mono sha-full">{activeRecord.sha256 ?? "Not copied locally (catalogue link only)"}</dd>
              </div>
            </dl>

            {activeRecord.description && (
              <div className="reading-section">
                <div className="micro-kicker mono">OFFICIAL DESCRIPTION</div>
                <p className="reading-prose">{activeRecord.description}</p>
              </div>
            )}

            {activeRecord.textExcerpt && (
              <div className="reading-section">
                <div className="micro-kicker mono">INDEXED DOCUMENT TEXT EXCERPT</div>
                <blockquote className="reading-excerpt mono">{activeRecord.textExcerpt}</blockquote>
              </div>
            )}

            {activeRecord.links.length > 0 && (
              <div className="reading-section">
                <div className="micro-kicker mono">CROSS-REFERENCED RECORDS ({activeRecord.links.length})</div>
                {activeRecord.links.map((lk) => (
                  <div key={lk.toSlug} className="reading-link-item">
                    <div className="mono">
                      <span className="ochre-text">{lk.relation}</span> →{" "}
                      <button
                        type="button"
                        className="inline-slug-btn mono"
                        onClick={() => onSelectRecordSlug(lk.toSlug)}
                      >
                        {lk.toSlug}
                      </button>
                    </div>
                    {lk.toTitle && <div className="muted">{lk.toTitle}</div>}
                    {lk.assessment && <p className="aaro-assessment-note">{lk.assessment}</p>}
                  </div>
                ))}
              </div>
            )}

            <div className="reading-actions mono">
              {activeRecord.officialUrl && (
                <a href={activeRecord.officialUrl} target="_blank" rel="noreferrer" className="sch-btn small">
                  Official Source ({safeHost(activeRecord.officialUrl)}) ↗
                </a>
              )}
              <a
                href={`https://thedisclosureproblem.com/records/${activeRecord.slug}`}
                target="_blank"
                rel="noreferrer"
                className="sch-btn small"
              >
                Live Archive Permalink ↗
              </a>
            </div>
          </aside>
        </div>
      </section>

      {/* SCHOLIA / MARGINALIA FOLIO: REAL NARA-UAP-D001 EDITORIAL NOTE */}
      {naraScholium && (
        <section id="scholia-folio" className="plate-frame scholium-folio">
          <div className="scholium-header">
            <div>
              <div className="folio-kicker mono">
                SCHOLIA &amp; MARGINALIA · HAND-AUTHORED RESEARCH NOTE · DATED {naraScholium.date}
              </div>
              <h2 className="section-h2">
                Scholium I: Deconstructing <span className="mono ochre-text">NARA-UAP-D001</span>
              </h2>
              <p className="panel-lede">
                Editor&apos;s primary-source investigation from <span className="mono">site/src/lib/recordNotes.tsx</span>,
                kept strictly apart from the released document and its official government description.
              </p>
            </div>
            <div className="scholium-jumps">
              <button
                type="button"
                className="sch-btn small"
                onClick={() => onSelectRecordSlug("nara-uap-d001")}
              >
                Load NARA-UAP-D001 ↑
              </button>
              <button
                type="button"
                className="sch-btn small"
                onClick={() => onSelectRecordSlug("nara-uap-d002")}
              >
                Companion: NARA-UAP-D002 ↑
              </button>
              <button
                type="button"
                className="sch-btn small"
                onClick={() => onSelectRecordSlug("bluebook-302554913")}
              >
                Blue Book: Donnybrook 1966 ↑
              </button>
            </div>
          </div>

          <div className="scholium-columns">
            {naraScholium.paragraphs.map((p, idx) => (
              <div key={idx} className={`scholium-para ${p.dim ? "scholium-dim" : ""}`}>
                {p.heading && (
                  <h3 className="scholium-para-h">
                    <span className="mono ochre-text">§{idx + 1}</span> {p.heading}
                  </h3>
                )}
                <p>{p.text}</p>
                {p.links.length > 0 && (
                  <div className="scholium-refs mono">
                    {p.links.map((lk) =>
                      lk.href.startsWith("/records/") ? (
                        <button
                          key={lk.href}
                          type="button"
                          className="inline-slug-btn mono"
                          onClick={() => onSelectRecordSlug(lk.href.replace("/records/", ""))}
                        >
                          → {lk.label}
                        </button>
                      ) : (
                        <a key={lk.href} href={lk.href} target="_blank" rel="noreferrer" className="sch-link">
                          {lk.label} ({safeHost(lk.href)}) ↗
                        </a>
                      )
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* OFFICIAL GOVERNMENT FINDINGS REGISTER (ALL 33) */}
      <section className="plate-frame findings-appendix">
        <div className="section-head-row">
          <div>
            <div className="folio-kicker mono">APPENDIX · OFFICIAL GOVERNMENT FINDINGS ({findings.length})</div>
            <h2 className="section-h2">Formal Agency Resolutions &amp; Studies</h2>
          </div>
          <button
            type="button"
            className="sch-btn small"
            onClick={() => setShowFindingsRegister((v) => !v)}
          >
            {showFindingsRegister ? "Collapse Register −" : `Expand All ${findings.length} Findings +`}
          </button>
        </div>
        {showFindingsRegister && (
          <div className="findings-grid">
            {findings.map((f) => (
              <div key={f.findingId} className="finding-card">
                <div className="mono ochre-text">
                  {f.issuingBody ?? "Official"} · {f.documentDate ?? "undated"}
                </div>
                <div className="finding-card-title">{f.title}</div>
                {f.summary && <p className="finding-card-sum">{f.summary}</p>}
                <div className="finding-card-foot mono">
                  <a href={f.sourceUrl} target="_blank" rel="noreferrer" className="sch-link">
                    Source ({safeHost(f.sourceUrl)}) ↗
                  </a>
                  {f.recordSlug && (
                    <button
                      type="button"
                      className="inline-slug-btn mono"
                      onClick={() => onSelectRecordSlug(f.recordSlug!)}
                    >
                      record: {f.recordSlug}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
