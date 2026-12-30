import { useState } from "react";
import type { RoomId, TdpData, VerdictKey } from "../types";
import {
  BREAKDOWN_VERDICT_META,
  MONETIZATION_META,
  STRATUM_META,
  VERDICT_META,
  formatBytes,
  formatCount,
  pct,
  shortSha,
} from "../utils";
import { AstrolabeWatermark, PortraitAvatar } from "./AstrolabeWatermark";

type SpecimenTab = "scholium" | "gofast" | "gimbal" | "flir1";

export function FrontispieceRoom({
  data,
  onNavigate,
  onOpenBreakdown,
  onOpenClaimsWithVerdict,
  onOpenPerson,
  onOpenScholium,
  onOpenArchivaStratum,
}: {
  data: TdpData;
  onNavigate: (room: RoomId) => void;
  onOpenBreakdown: (breakdownId: string) => void;
  onOpenClaimsWithVerdict: (verdict: VerdictKey) => void;
  onOpenPerson: (personId: string) => void;
  onOpenScholium: () => void;
  onOpenArchivaStratum: (stratum: "modern_us" | "foreign_parliaments" | "cold_war_us" | "bluebook") => void;
}) {
  const [activeSpecimen, setActiveSpecimen] = useState<SpecimenTab>("scholium");

  const { meta, scholia, breakdowns, people, strata } = data;
  const naraScholium = scholia[0];
  const gofast = breakdowns.find((b) => b.id === "gofast-geometry")!;
  const gimbal = breakdowns.find((b) => b.id === "gimbal-geometry")!;
  const flir1 = breakdowns.find((b) => b.id === "flir1-geometry")!;

  const verdictOrder: VerdictKey[] = ["unverified", "corroborated", "unfalsifiable", "contradicted"];

  // Highlight top active commercial / high-claimant figures for the Incentive Pulse preview
  const featuredCommercial = people
    .filter((p) => p.monetization.status === "active_commercial")
    .slice(0, 6);

  const bluebookShare = pct(
    strata.find((s) => s.id === "bluebook")?.recordCount ?? 0,
    meta.totalRecords
  );

  return (
    <div className="room-stack">
      {/* HERO FRONTISPIECE */}
      <section className="frontispiece-hero plate-frame">
        <AstrolabeWatermark />
        <div className="frontispiece-hero-inner">
          <div className="folio-kicker mono">
            FOLIO I · PROLEGOMENA · INDEPENDENT ARCHIVAL LEDGER · SOURCE DB{" "}
            <span className="ochre-text">{shortSha(meta.sourceDbSha256, 10)}</span>
          </div>
          <h1 className="frontispiece-h1">
            The Disclosure Problem
            <span className="frontispiece-subtitle">
              A Cabinet of Primary Specimens, Sensor Physics &amp; Verified Claims
            </span>
          </h1>
          <p className="frontispiece-thesis">
            Government UAP releases arrive scattered across military tranches, parliamentary minutes, and Cold War
            microfilm — then harden into talking points online before anyone checks the primary file. This archive
            places <strong>{formatCount(meta.totalRecords)} official records</strong> ({formatBytes(meta.hostedBytes)}{" "}
            hosted across {meta.collectionCount} collections and {meta.distinctAgencies} agencies) side by side with{" "}
            <strong>{formatCount(meta.totalClaims)} discrete public claims</strong>,{" "}
            <strong>{meta.totalPeople} commercial-incentive dossiers</strong>, and{" "}
            <strong>{breakdowns.length} reproducible sensor physics audits</strong>.
          </p>

          <div className="frontispiece-stat-strip">
            <div className="stat-cell">
              <div className="stat-num mono">{formatCount(meta.totalRecords)}</div>
              <div className="stat-label">Archived Official Records</div>
              <div className="stat-sub mono">{formatCount(meta.hostedFiles)} hosted · {formatBytes(meta.hostedBytes)}</div>
            </div>
            <div className="stat-cell">
              <div className="stat-num mono verdigris-text">
                {pct(meta.verdictCounts.corroborated, meta.totalClaims)}
              </div>
              <div className="stat-label">Claims Corroborated</div>
              <div className="stat-sub mono">
                {meta.verdictCounts.corroborated} of {meta.totalClaims} · {meta.totalClaimEvidence} evidence rows
              </div>
            </div>
            <div className="stat-cell">
              <div className="stat-num mono ochre-text">
                {meta.monetizationCounts.active_commercial} / {meta.totalPeople}
              </div>
              <div className="stat-label">Active Commercial Ventures</div>
              <div className="stat-sub mono">{meta.peopleWithFilings} public financial filings</div>
            </div>
            <div className="stat-cell">
              <div className="stat-num mono">{formatCount(meta.mediaPages)}</div>
              <div className="stat-label">Page-Level Scan Hashes</div>
              <div className="stat-sub mono">SHA-256 verified · {meta.recordLinks} cross-links</div>
            </div>
          </div>

          <div className="frontispiece-nav-cues">
            <button type="button" className="sch-btn primary" onClick={() => onNavigate("phainomena")}>
              II. Inspect Sensor Cases &amp; Physics Plates →
            </button>
            <button type="button" className="sch-btn" onClick={() => onNavigate("testimonia")}>
              III. Prosopography &amp; 392 Claims
            </button>
            <button type="button" className="sch-btn" onClick={() => onNavigate("archiva")}>
              IV. Enter Stratified Vault
            </button>
          </div>
        </div>
      </section>

      {/* CURATED SPECIMEN PLATE (Replaces random-record roulette) */}
      <section className="specimen-showcase plate-frame">
        <div className="section-head-row">
          <div>
            <div className="folio-kicker mono">CABINET DISPLAY · CURATED PRIMARY SPECIMENS</div>
            <h2 className="section-h2">Selected Specimen Plates</h2>
          </div>
          <div className="specimen-tabs" role="tablist" aria-label="Curated specimen plates">
            <button
              type="button"
              role="tab"
              aria-selected={activeSpecimen === "scholium"}
              className={`spec-tab ${activeSpecimen === "scholium" ? "active" : ""}`}
              onClick={() => setActiveSpecimen("scholium")}
            >
              <span className="mono">I.</span> NARA-UAP-D001 Scholium
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSpecimen === "gofast"}
              className={`spec-tab ${activeSpecimen === "gofast" ? "active" : ""}`}
              onClick={() => setActiveSpecimen("gofast")}
            >
              <span className="mono">II.</span> GoFast Parallax
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSpecimen === "gimbal"}
              className={`spec-tab ${activeSpecimen === "gimbal" ? "active" : ""}`}
              onClick={() => setActiveSpecimen("gimbal")}
            >
              <span className="mono">III.</span> GIMBAL Pod Roll
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSpecimen === "flir1"}
              className={`spec-tab ${activeSpecimen === "flir1" ? "active" : ""}`}
              onClick={() => setActiveSpecimen("flir1")}
            >
              <span className="mono">IV.</span> FLIR1 Horizon
            </button>
          </div>
        </div>

        {activeSpecimen === "scholium" && naraScholium && (
          <div className="specimen-body specimen-two-col">
            <div className="specimen-main">
              <div className="specimen-tag-row mono">
                <span className="pill-ochre">SCHOLIUM · EDITORIAL INVESTIGATION</span>
                <span className="muted">TRANCHE 09 · RELEASED {naraScholium.record?.releaseDate}</span>
                <span className="muted">SHA-256 {shortSha(naraScholium.record?.sha256, 12)}</span>
              </div>
              <h3 className="specimen-title">
                {naraScholium.record?.title ?? "NARA-UAP-D001, Informal Correspondence Concerning UFO Recovery"}
              </h3>
              <p className="specimen-prose">
                <strong>{naraScholium.paragraphs[0]?.heading}</strong> {naraScholium.paragraphs[0]?.text}
              </p>
              <p className="specimen-prose">
                <strong>{naraScholium.paragraphs[2]?.heading}</strong> {naraScholium.paragraphs[2]?.text}
              </p>
              <div className="specimen-actions">
                <button type="button" className="sch-btn primary" onClick={onOpenScholium}>
                  Read Complete 6-Part Scholium in Archiva →
                </button>
              </div>
            </div>
            <aside className="specimen-marginalia">
              <div className="marginalia-label mono">MARGINALIA · ARCHIVAL PROVENANCE</div>
              <dl className="marginalia-dl">
                <dt>Record Slug</dt>
                <dd className="mono">nara-uap-d001</dd>
                <dt>Custodian</dt>
                <dd>George W. Bush Presidential Library (NARA)</dd>
                <dt>Origin Date</dt>
                <dd className="mono">2006-03-28 (Personal Hotmail)</dd>
                <dt>Cross-Check</dt>
                <dd>
                  Blue Book ND 1963–68 shows no crash; closest match is Donnybrook Aug 1966 (
                  <span className="mono">bluebook-302554913</span>).
                </dd>
                <dt>Earlier Folkloric Motif</dt>
                <dd>Forest Crawford (1991), tracing to a 1989 St. Louis UFO conference near Troy, IL.</dd>
              </dl>
            </aside>
          </div>
        )}

        {activeSpecimen !== "scholium" &&
          (() => {
            const b = activeSpecimen === "gofast" ? gofast : activeSpecimen === "gimbal" ? gimbal : flir1;
            const vm = BREAKDOWN_VERDICT_META[b.verdict];
            return (
              <div className="specimen-body specimen-two-col">
                <div className="specimen-main">
                  <div className="specimen-tag-row mono">
                    <span className={`pill-${vm.tone}`}>
                      {vm.glyph} {vm.label.toUpperCase()}
                    </span>
                    <span className="muted">REPRODUCIBLE SCRIPT: {b.script}</span>
                  </div>
                  <h3 className="specimen-title">{b.title}</h3>
                  <p className="specimen-prose">{b.verdict_line}</p>
                  <div className="mini-results-grid">
                    {b.results.slice(0, 4).map((r) => (
                      <div key={r.label} className="mini-result-box">
                        <div className="micro-meta mono">{r.label}</div>
                        <div className="mini-result-val mono">
                          {r.value != null ? `${r.value.toLocaleString("en-US")} ${r.unit}` : `${r.low}–${r.high} ${r.unit}`}
                        </div>
                        <div className="micro-meta mono">
                          bounds {r.low.toLocaleString("en-US")}–{r.high.toLocaleString("en-US")} {r.unit}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="specimen-actions">
                    <button
                      type="button"
                      className="sch-btn primary"
                      onClick={() => onOpenBreakdown(b.id)}
                    >
                      Inspect Full Engraved Kinematic Plate &amp; Math →
                    </button>
                  </div>
                </div>
                <aside className="specimen-marginalia">
                  <div className="marginalia-label mono">COMPARATIVE VERDICTS</div>
                  <ul className="marginalia-comp-list">
                    {b.comparisons.map((cmp) => (
                      <li key={cmp.who}>
                        <div className="mono ochre-text">{cmp.who}</div>
                        <div>{cmp.reading}</div>
                        <div className="micro-meta mono">→ {cmp.verdict}</div>
                      </li>
                    ))}
                  </ul>
                </aside>
              </div>
            );
          })()}
      </section>

      {/* TWO-COLUMN CORE LEDGERS: VERDICT LEDGER + COMMERCIAL INCENTIVE PULSE */}
      <div className="frontispiece-ledgers-grid">
        {/* 392-CLAIM VERDICT LEDGER */}
        <section className="plate-frame ledger-panel">
          <div className="folio-kicker mono">APORIA &amp; TESTIMONIA · EPISTEMIC ACCOUNTING</div>
          <h2 className="section-h2">The 392-Claim Verdict Ledger</h2>
          <p className="panel-lede">
            Every statement on file is rated against independent primary evidence — never the speaker&apos;s own
            interview or sworn assertion. Click any verdict to audit its claims and evidence rows.
          </p>

          {/* Stacked proportional bar */}
          <div className="verdict-stacked-bar" aria-label="Verdict distribution across 392 claims">
            {verdictOrder.map((k) => {
              const n = meta.verdictCounts[k] ?? 0;
              const width = (n / meta.totalClaims) * 100;
              return (
                <button
                  key={k}
                  type="button"
                  title={`${VERDICT_META[k].label}: ${n} (${pct(n, meta.totalClaims)})`}
                  className={`vbar-seg vbar-${VERDICT_META[k].tone}`}
                  style={{ width: `${width}%` }}
                  onClick={() => onOpenClaimsWithVerdict(k)}
                />
              );
            })}
          </div>

          <div className="verdict-rows">
            {verdictOrder.map((k) => {
              const vm = VERDICT_META[k];
              const n = meta.verdictCounts[k] ?? 0;
              return (
                <button
                  key={k}
                  type="button"
                  className="verdict-row-btn"
                  onClick={() => onOpenClaimsWithVerdict(k)}
                >
                  <div className="vrow-left">
                    <span className={`mono vglyph tone-text-${vm.tone}`}>{vm.glyph}</span>
                    <div>
                      <div className="vrow-title">
                        {vm.label} <span className="greek-inline">{vm.greek}</span>
                      </div>
                      <div className="vrow-def">{vm.definition}</div>
                    </div>
                  </div>
                  <div className="vrow-right mono">
                    <strong>{n}</strong>
                    <span className="muted">{pct(n, meta.totalClaims)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="axioms-box">
            <div className="micro-kicker mono">EVIDENCE COVERAGE &amp; METHODOLOGICAL AXIOMS</div>
            <div className="evidence-state-pills mono">
              <span>Has evidence: <strong>{meta.evidenceStateCounts.has_evidence}</strong></span>
              <span>Context only: <strong>{meta.evidenceStateCounts.contextual_only}</strong></span>
              <span>No rows yet: <strong>{meta.evidenceStateCounts.none}</strong></span>
              <span>Basis gap ⚑: <strong>{meta.statusBasisGap}</strong></span>
            </div>
            <p className="axioms-note">
              Only <strong>{meta.distinctCitedRecords} archived records</strong> underpin all{" "}
              <strong>{meta.claimsWithRecords} record-linked claims</strong>. Sworn testimony is still a claim; press
              quoting unnamed sources is never primary evidence; official silence is never corroboration.
            </p>
          </div>
        </section>

        {/* 59-PERSON COMMERCIAL INCENTIVE PULSE */}
        <section className="plate-frame ledger-panel">
          <div className="folio-kicker mono">PROSOPOGRAPHY · INCENTIVES &amp; FILINGS</div>
          <h2 className="section-h2">59-Person Incentive Pulse</h2>
          <p className="panel-lede">
            Every tracked official, whistleblower, pilot, lawmaker, and journalist carries a researched dossier covering
            commercial ventures, public financial filings, and documented controversies.
          </p>

          <div className="incentive-bars">
            {(["active_commercial", "partial_media", "nonprofit_salaried", "none_found"] as const).map((status) => {
              const count = meta.monetizationCounts[status] ?? 0;
              const info = MONETIZATION_META[status];
              return (
                <div key={status} className="incentive-bar-row">
                  <div className="incentive-bar-head">
                    <span>{info.label}</span>
                    <span className="mono">
                      <strong>{count}</strong> <span className="muted">({pct(count, meta.totalPeople)})</span>
                    </span>
                  </div>
                  <div className="incentive-track">
                    <div
                      className={`incentive-fill tone-bg-${info.tone}`}
                      style={{ width: `${(count / meta.totalPeople) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="incentive-callout-strip mono">
            <div>
              <strong>{meta.peopleWithFilings}</strong> Public Financial / Corporate Filings
            </div>
            <div>
              <strong>{meta.peopleWithControversies}</strong> Documented Controversies
            </div>
            <div>
              <strong>{meta.peopleWithLegal}</strong> Public Legal Records
            </div>
          </div>

          <div className="micro-kicker mono" style={{ marginTop: "16px", marginBottom: "8px" }}>
            HIGHEST-CLAIM COMMERCIAL PRINCIPALS (CLICK TO OPEN DOSSIER)
          </div>
          <div className="commercial-mini-grid">
            {featuredCommercial.map((p) => (
              <button
                key={p.personId}
                type="button"
                className="commercial-mini-card"
                onClick={() => onOpenPerson(p.personId)}
              >
                <PortraitAvatar name={p.name} spriteIndex={p.spriteIndex} size={34} />
                <div className="commercial-mini-info">
                  <div className="commercial-mini-name">{p.name}</div>
                  <div className="commercial-mini-meta mono">
                    {p.verdicts.total} claims ·{" "}
                    <span className="verdigris-text">✓{p.verdicts.corroborated}</span>{" "}
                    <span className="cinnabar-text">✗{p.verdicts.contradicted}</span>{" "}
                    <span className="muted">?{p.verdicts.unverified}</span>
                    {p.monetization.publicFilings.length > 0 && (
                      <span className="ochre-text">
                        {" "}· {p.monetization.publicFilings.length}{" "}
                        {p.monetization.publicFilings.length === 1 ? "filing" : "filings"}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="panel-footer-action">
            <button type="button" className="sch-btn" onClick={() => onNavigate("testimonia")}>
              Open Full 59-Person Comparative Register →
            </button>
          </div>
        </section>
      </div>

      {/* STRATIFIED ARCHIVE PREVIEW */}
      <section className="plate-frame strata-preview">
        <div className="section-head-row">
          <div>
            <div className="folio-kicker mono">ARCHIVAL STRATIGRAPHY · PREVENTING BLUE BOOK DILUTION</div>
            <h2 className="section-h2">Four Strata of the 16,555-Record Vault</h2>
          </div>
          <div className="mono muted" style={{ fontSize: "12px" }}>
            Blue Book alone is {bluebookShare} of total rows — separated cleanly in Archiva.
          </div>
        </div>
        <div className="strata-cards-grid">
          {strata.map((st) => {
            const sm = STRATUM_META[st.id];
            return (
              <button
                key={st.id}
                type="button"
                className={`stratum-card stratum-${st.id}`}
                onClick={() => onOpenArchivaStratum(st.id)}
              >
                <div className="stratum-top mono">
                  <span className="ochre-text">STRATUM {sm.numeral}</span>
                  <span className="muted">{sm.greek}</span>
                </div>
                <div className="stratum-title">{sm.short}</div>
                <div className="stratum-count mono">
                  {formatCount(st.recordCount)}{" "}
                  <span className="muted">({pct(st.recordCount, meta.totalRecords)})</span>
                </div>
                <p className="stratum-desc">{sm.desc}</p>
                <div className="stratum-foot mono">
                  {st.collectionCount} {st.collectionCount === 1 ? "collection" : "collections"} ·{" "}
                  {formatBytes(st.hostedBytes)}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
