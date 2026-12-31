import { Fragment, useMemo, useState } from "react";
import type { ClaimRecord, PersonDossier, TdpData, Verdict } from "../types";
import { VERDICT_META, VERDICT_ORDER, VerdictBar } from "./VerdictBar";

interface Props {
  data: TdpData;
  onInspectRecord: (slug: string) => void;
}

const VENUE_LABELS: Record<string, string> = {
  congressional_testimony: "Congressional testimony",
  interview: "Interview",
  article: "Article / press",
  hearing_qa: "Hearing Q&A",
  documentary: "Documentary",
  written_statement: "Written statement",
  speech: "Speech",
  book: "Book",
  x_post: "X post",
};

export function ChapterClaims({ data, onInspectRecord }: Props) {
  const [verdictFilter, setVerdictFilter] = useState<Verdict | "all">("all");
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [openFootnoteIds, setOpenFootnoteIds] = useState<Record<string, boolean>>({
    "david-grusch-2023-dopsr-cleared-statements": true,
  });
  const [showGapInline, setShowGapInline] = useState(false);

  const total = data.meta.claimsCount;
  const vc = data.claimsSummary.verdictCounts;
  const evc = data.claimsSummary.evidenceStateCounts;
  const gapClaim = data.claimsSummary.statusBasisGapClaim;

  const topClaimants = useMemo(() => {
    const withClaims = data.prosopography.people.filter((p) => p.claimsCount > 0);
    if (verdictFilter === "all") {
      return withClaims.slice(0, 12);
    }
    return [...withClaims]
      .filter((p) => p.mix[verdictFilter] > 0)
      .sort((a, b) => b.mix[verdictFilter] - a.mix[verdictFilter] || b.claimsCount - a.claimsCount)
      .slice(0, 12);
  }, [data.prosopography.people, verdictFilter]);

  const claimsForSelectedPerson = useMemo(() => {
    if (!selectedPersonId) return [];
    return data.claims
      .filter(
        (c) =>
          c.personId === selectedPersonId &&
          (verdictFilter === "all" || c.status === verdictFilter)
      )
      .slice(0, 6);
  }, [data.claims, selectedPersonId, verdictFilter]);

  const toggleFootnote = (id: string) => {
    setOpenFootnoteIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section id="chapter-1" className="chapter">
      <div className="chapter-folio">
        <span>
          <span className="folio-num">FOLIO I</span> — THE CLAIMS LEDGER
        </span>
        <span>
          {total} DISCRETE CLAIMS · {data.meta.claimEvidenceCount} EVIDENCE ROWS ·{" "}
          {data.meta.peopleWithClaimsCount} CLAIMANTS
        </span>
      </div>

      <h2>I. The State of the Claims</h2>

      <p className="chapter-prose">
        Public debate over Unidentified Anomalous Phenomena treats repetition as corroboration.
        When we isolate <strong>{total} discrete, sourced statements</strong> made across{" "}
        {data.meta.peopleWithClaimsCount} tracked officials, pilots, lawmakers, and journalists —
        applying strict primary-evidence rules where sworn testimony and press citations of unnamed
        sources do not self-corroborate — only{" "}
        <strong className="v-corroborated">
          {vc.corroborated} claims ({((vc.corroborated / total) * 100).toFixed(1)}%)
        </strong>{" "}
        stand on independent primary documentation. More than half,{" "}
        <strong>
          {vc.unverified} ({((vc.unverified / total) * 100).toFixed(1)}%)
        </strong>
        , remain unverified;{" "}
        <strong>
          {vc.unfalsifiable} ({((vc.unfalsifiable / total) * 100).toFixed(1)}%)
        </strong>{" "}
        are framed so public records cannot test them; and{" "}
        <strong className="v-contradicted">
          {vc.contradicted} ({((vc.contradicted / total) * 100).toFixed(1)}%)
        </strong>{" "}
        directly conflict with official findings or primary records.
      </p>

      <p className="chapter-prose">
        The evidentiary base is also narrower than the archive’s scale implies. Across all{" "}
        {data.meta.recordsCount.toLocaleString()} archived files,{" "}
        <strong>{data.meta.claimsLinkedToRecords} claims link to only {data.meta.recordsLinkedToClaims} archived records</strong>{" "}
        ({data.meta.claimRecordJoins} join rows). By evidence state, {evc.has_evidence} claims carry
        direct supporting, contradicting, or official-finding rows, {evc.contextual_only} carry
        contextual rows only, and {evc.none} have no primary evidence rows yet. The ledger also
        flags its own audit exceptions: exactly{" "}
        <strong>{data.claimsSummary.statusBasisGapCount} claim</strong> currently trips the{" "}
        <span className="mono">status_basis_gap</span> check{" "}
        <button
          type="button"
          className="fn-ref ochre"
          aria-expanded={showGapInline}
          onClick={() => setShowGapInline((v) => !v)}
          title="Inspect the 1 real status_basis_gap claim"
        >
          fn.1
        </button>{" "}
        because it is marked corroborated while its sole linked row is classified as contextual.
      </p>

      {showGapInline && gapClaim && (
        <div className="inline-footnote ochre">
          <div className="inline-fn-head">
            <span>
              <span className="tag ochre">STATUS_BASIS_GAP AUDIT FLAG</span>{" "}
              <span className="mono">{gapClaim.claimId}</span>
            </span>
            <button
              type="button"
              className="inline-fn-close"
              onClick={() => setShowGapInline(false)}
            >
              close ×
            </button>
          </div>
          <p className="chapter-prose" style={{ marginBottom: 8, fontSize: 14 }}>
            <strong>{gapClaim.personName}</strong> ({gapClaim.claimDate}, {gapClaim.venue}): “
            {gapClaim.quoteText}”
          </p>
          <div className="mono" style={{ fontSize: 11.5, color: "var(--mid)" }}>
            Verdict: <span className="v-corroborated">[✓] corroborated</span> · Evidence state:{" "}
            <span style={{ color: "var(--ochre)" }}>contextual_only (1 contextual row, 0 supports)</span>
            {gapClaim.linkedRecords.length > 0 && (
              <>
                {" "}
                · Linked record:{" "}
                <button
                  type="button"
                  className="fn-ref"
                  onClick={() => onInspectRecord(gapClaim.linkedRecords[0])}
                >
                  {gapClaim.linkedRecords[0]}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Full-width verdict distribution bar + 4-column ruled breakdown */}
      <div style={{ margin: "20px 0 6px" }}>
        <VerdictBar mix={vc} large />
      </div>
      <div className="verdict-grid">
        {VERDICT_ORDER.map((v) => {
          const n = vc[v];
          const pct = ((n / total) * 100).toFixed(1);
          return (
            <div key={v} className="verdict-stat">
              <div className="verdict-stat-top">
                <span className={`v-${v}`}>
                  <span className={`seg swatch v-${v}`} />
                  {VERDICT_META[v].label}
                </span>
                <span className="dim">{VERDICT_META[v].glyph}</span>
              </div>
              <div className="verdict-stat-val">
                {n}
                <span className="verdict-stat-pct">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Venue distribution strip */}
      <div
        className="mono"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "6px 18px",
          fontSize: 11,
          color: "var(--dim)",
          marginBottom: 8,
        }}
      >
        <span style={{ color: "var(--mid)", letterSpacing: "0.1em", textTransform: "uppercase" }}>
          Venues:
        </span>
        {data.claimsSummary.venueCounts.slice(0, 7).map((vn) => (
          <span key={vn.venue}>
            {VENUE_LABELS[vn.venue] || vn.venue}{" "}
            <strong style={{ color: "var(--ink)", fontWeight: 500 }}>{vn.count}</strong>
          </span>
        ))}
      </div>

      {/* Interactive Top-Claimant Verdict Chart */}
      <div className="subhead">
        <span>Top Claimants — Verdict Distribution</span>
        <span className="subhead-aside">
          Click any principal to inspect their real sourced claims
        </span>
      </div>

      <div className="filter-strip" role="group" aria-label="Filter top claimants by verdict">
        <button
          type="button"
          className={`filter-btn ${verdictFilter === "all" ? "active" : ""}`}
          onClick={() => setVerdictFilter("all")}
        >
          All claims ({total})
        </button>
        {VERDICT_ORDER.map((v) => (
          <button
            key={v}
            type="button"
            className={`filter-btn ${verdictFilter === v ? "sage-active" : ""}`}
            onClick={() => setVerdictFilter(v)}
          >
            {VERDICT_META[v].glyph} {VERDICT_META[v].label} ({vc[v]})
          </button>
        ))}
      </div>

      <div className="ledger-wrap">
        <table className="dossier-table">
          <thead>
            <tr>
              <th style={{ width: "26%" }}>Principal</th>
              <th className="r" style={{ width: "7%" }}>
                Claims
              </th>
              <th style={{ width: "39%" }}>Verdict Mix</th>
              <th className="r hide-sm" style={{ width: "7%" }}>
                ✓
              </th>
              <th className="r hide-sm" style={{ width: "7%" }}>
                ✗
              </th>
              <th className="r hide-sm" style={{ width: "7%" }}>
                ?
              </th>
              <th className="r hide-sm" style={{ width: "7%" }}>
                ~
              </th>
            </tr>
          </thead>
          <tbody>
            {topClaimants.map((person: PersonDossier) => {
              const isSelected = selectedPersonId === person.personId;
              return (
                <Fragment key={person.personId}>
                  <tr
                    className={`clickable ${isSelected ? "expanded-parent" : ""}`}
                    onClick={() =>
                      setSelectedPersonId(isSelected ? null : person.personId)
                    }
                  >
                    <td>
                      <span className="cell-primary">
                        {isSelected ? "− " : "+ "}
                        {person.name}
                      </span>
                      <span className="cell-sub">{person.affiliation}</span>
                    </td>
                    <td className="r cell-primary">{person.claimsCount}</td>
                    <td style={{ verticalAlign: "middle" }}>
                      <VerdictBar mix={person.mix} />
                    </td>
                    <td className="r hide-sm v-corroborated">
                      {person.mix.corroborated || "·"}
                    </td>
                    <td className="r hide-sm v-contradicted">
                      {person.mix.contradicted || "·"}
                    </td>
                    <td className="r hide-sm v-unverified">
                      {person.mix.unverified || "·"}
                    </td>
                    <td className="r hide-sm v-unfalsifiable">
                      {person.mix.unfalsifiable || "·"}
                    </td>
                  </tr>
                  {isSelected && (
                    <tr key={`${person.personId}-detail`} className="expanded-detail">
                      <td colSpan={7}>
                        <div
                          className="mono"
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "space-between",
                            gap: 8,
                            fontSize: 11,
                            color: "var(--dim)",
                            marginBottom: 10,
                          }}
                        >
                          <span>
                            SHOWING {claimsForSelectedPerson.length} OF{" "}
                            {verdictFilter === "all"
                              ? person.claimsCount
                              : person.mix[verdictFilter]}{" "}
                            SOURCED CLAIMS FOR {person.name.toUpperCase()}
                          </span>
                          <span>
                            Monetization:{" "}
                            <strong style={{ color: "var(--ink)" }}>
                              {person.monetizationStatus.replace(/_/g, " ")}
                            </strong>
                          </span>
                        </div>
                        <div style={{ display: "grid", gap: 10 }}>
                          {claimsForSelectedPerson.map((c: ClaimRecord) => (
                            <div
                              key={c.claimId}
                              style={{
                                borderLeft: "2px solid var(--rule-strong)",
                                paddingLeft: 12,
                              }}
                            >
                              <div
                                className="mono"
                                style={{
                                  fontSize: 11,
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: "4px 10px",
                                  marginBottom: 4,
                                }}
                              >
                                <span className={`v-${c.status}`}>
                                  {VERDICT_META[c.status].glyph} {c.status}
                                </span>
                                <span style={{ color: "var(--dim)" }}>
                                  {c.claimDate || "undated"} ·{" "}
                                  {VENUE_LABELS[c.venue || ""] || c.venue}
                                </span>
                                <span style={{ color: "var(--dim)" }}>
                                  {c.stats.total} evidence rows
                                </span>
                                {c.stats.statusBasisGap && (
                                  <span className="tag ochre">status_basis_gap</span>
                                )}
                              </div>
                              <div
                                style={{
                                  fontFamily: "var(--serif)",
                                  fontSize: 13.5,
                                  color: "var(--ink)",
                                  lineHeight: 1.55,
                                }}
                              >
                                “{c.quoteText}”
                              </div>
                              {c.linkedRecords.length > 0 && (
                                <div
                                  className="mono"
                                  style={{ fontSize: 10.5, color: "var(--dim)", marginTop: 4 }}
                                >
                                  Linked records:{" "}
                                  {c.linkedRecords.slice(0, 4).map((slug) => (
                                    <button
                                      key={slug}
                                      type="button"
                                      className="fn-ref"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onInspectRecord(slug);
                                      }}
                                    >
                                      {slug}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Expandable Real Claim Footnotes */}
      <div className="subhead">
        <span>Evidentiary Footnotes — Representative Sourced Claims</span>
        <span className="subhead-aside">
          Includes the 1 real <span className="mono">status_basis_gap</span> audit flag
        </span>
      </div>

      <div className="footnote-list">
        {data.claimsSummary.footnotes.slice(0, 6).map((c, idx) => {
          const isOpen = !!openFootnoteIds[c.claimId];
          return (
            <div
              key={c.claimId}
              className={`footnote-item ${c.stats.statusBasisGap ? "gap-highlight" : ""}`}
            >
              <button
                type="button"
                className="footnote-trigger"
                aria-expanded={isOpen}
                onClick={() => toggleFootnote(c.claimId)}
              >
                <span className="fn-idx">[{idx + 1}]</span>
                <span className={`mono fn-status-col v-${c.status}`} style={{ fontSize: 11 }}>
                  {VERDICT_META[c.status].glyph} {c.status}
                </span>
                <span className="fn-quote-preview">
                  <strong>{c.personName}:</strong> “
                  {c.quoteText.length > 155 ? c.quoteText.slice(0, 155) + "…" : c.quoteText}”
                  <span className="fn-quote-meta">
                    {c.claimDate} · {VENUE_LABELS[c.venue || ""] || c.venue} · {c.stats.total}{" "}
                    evidence row{c.stats.total === 1 ? "" : "s"} · {c.linkedRecords.length} linked
                    record{c.linkedRecords.length === 1 ? "" : "s"}
                    {c.stats.statusBasisGap ? " · [STATUS_BASIS_GAP]" : ""}
                  </span>
                </span>
                <span className="mono fn-toggle-col" style={{ fontSize: 11, color: "var(--dim)" }}>
                  {isOpen ? "hide −" : "inspect +"}
                </span>
              </button>

              {isOpen && (
                <div className="footnote-body">
                  {c.stats.statusBasisGap && (
                    <div
                      className="mono"
                      style={{
                        marginTop: 12,
                        padding: "8px 10px",
                        background: "var(--ochre-wash)",
                        borderLeft: "2px solid var(--ochre)",
                        fontSize: 11.5,
                        color: "var(--ochre)",
                      }}
                    >
                      AUDIT NOTE (status_basis_gap = 1): Marked corroborated in source DB, but its
                      only linked evidence row is classified as contextual (0 direct supports rows).
                      Preserved transparently rather than silently concealed.
                    </div>
                  )}
                  <blockquote className="claim-blockquote">“{c.quoteText}”</blockquote>
                  {c.verificationNotes && (
                    <p
                      className="sans"
                      style={{ fontSize: 13.5, color: "var(--mid)", margin: "0 0 10px" }}
                    >
                      <strong style={{ color: "var(--ink)" }}>Verification note:</strong>{" "}
                      {c.verificationNotes}
                    </p>
                  )}

                  {c.linkedRecords.length > 0 && (
                    <div
                      className="mono"
                      style={{ fontSize: 11, color: "var(--dim)", marginBottom: 10 }}
                    >
                      Archived copies:{" "}
                      {c.linkedRecords.map((slug) => (
                        <button
                          key={slug}
                          type="button"
                          className="fn-ref"
                          onClick={() => onInspectRecord(slug)}
                        >
                          {slug}
                        </button>
                      ))}
                    </div>
                  )}

                  {c.evidence.length > 0 && (
                    <ul className="ev-row-list">
                      {c.evidence.map((ev, i) => (
                        <li
                          key={i}
                          className={`ev-row-item ${
                            ev.relationship === "supports"
                              ? "supports"
                              : ev.relationship === "contradicts"
                              ? "contradicts"
                              : ""
                          }`}
                        >
                          <div className="ev-row-head">
                            <span
                              className={`tag ${
                                ev.relationship === "supports"
                                  ? "sage"
                                  : ev.relationship === "contradicts"
                                  ? "brick"
                                  : ""
                              }`}
                            >
                              {ev.relationship}
                            </span>
                            <span>{ev.sourceTitle || ev.sourceKind || "Primary source"}</span>
                            {ev.sourceDate && <span>{ev.sourceDate}</span>}
                          </div>
                          {ev.excerpt && <p className="ev-row-excerpt">“{ev.excerpt}”</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
