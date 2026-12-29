import { useMemo, useState } from "react";
import type { MonetizationStatus, PersonItem, TdpData, VerdictKey } from "../types";
import {
  EVIDENCE_REL_META,
  MONETIZATION_META,
  VENUE_LABELS,
  VERDICT_META,
  pct,
  safeHost,
} from "../utils";
import { PortraitAvatar } from "./AstrolabeWatermark";

export type TestimoniaSubTab = "prosopography" | "claims" | "hearings";

export function TestimoniaRoom({
  data,
  activeSubTab,
  onChangeSubTab,
  selectedPersonId,
  onSelectPerson,
  verdictFilter,
  onChangeVerdictFilter,
  onOpenRecordInArchiva,
}: {
  data: TdpData;
  activeSubTab: TestimoniaSubTab;
  onChangeSubTab: (t: TestimoniaSubTab) => void;
  selectedPersonId: string;
  onSelectPerson: (id: string) => void;
  verdictFilter: VerdictKey | "all";
  onChangeVerdictFilter: (v: VerdictKey | "all") => void;
  onOpenRecordInArchiva: (slug: string) => void;
}) {
  const { people, claims, hearings, meta } = data;

  // Prosopography filters
  const [monFilter, setMonFilter] = useState<MonetizationStatus | "all">("all");
  const [onlyFilings, setOnlyFilings] = useState(false);
  const [onlyControversies, setOnlyControversies] = useState(false);
  const [onlyAgeOfDisclosure, setOnlyAgeOfDisclosure] = useState(false);
  const [personQuery, setPersonQuery] = useState("");
  const [personSort, setPersonSort] = useState<"claims" | "contradicted" | "corroborated" | "filings" | "name">("claims");

  // Claims filters
  const [claimVenue, setClaimVenue] = useState<string>("all");
  const [claimEvidenceState, setClaimEvidenceState] = useState<string>("all");
  const [claimPersonFilter, setClaimPersonFilter] = useState<string>("all");
  const [claimQuery, setClaimQuery] = useState("");
  const [expandedClaimIds, setExpandedClaimIds] = useState<Record<string, boolean>>({});
  const [claimsLimit, setClaimsLimit] = useState(25);

  const filteredPeople = useMemo(() => {
    const q = personQuery.trim().toLowerCase();
    const list = people.filter((p) => {
      if (monFilter !== "all" && p.monetization.status !== monFilter) return false;
      if (onlyFilings && p.monetization.publicFilings.length === 0) return false;
      if (onlyControversies && p.controversies.length === 0) return false;
      if (onlyAgeOfDisclosure && !p.inAgeOfDisclosure) return false;
      if (q) {
        const hay = `${p.name} ${p.affiliation ?? ""} ${p.roles.join(" ")} ${p.summary ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (personSort === "contradicted") return b.verdicts.contradicted - a.verdicts.contradicted || b.verdicts.total - a.verdicts.total;
      if (personSort === "corroborated") return b.verdicts.corroborated - a.verdicts.corroborated || b.verdicts.total - a.verdicts.total;
      if (personSort === "filings") return b.monetization.publicFilings.length - a.monetization.publicFilings.length || b.verdicts.total - a.verdicts.total;
      if (personSort === "name") return a.name.localeCompare(b.name);
      return b.verdicts.total - a.verdicts.total || a.name.localeCompare(b.name);
    });
    return sorted;
  }, [people, monFilter, onlyFilings, onlyControversies, onlyAgeOfDisclosure, personQuery, personSort]);

  const activePerson: PersonItem =
    people.find((p) => p.personId === selectedPersonId) ?? filteredPeople[0] ?? people[0];

  const activePersonClaims = useMemo(
    () => claims.filter((c) => c.personId === activePerson.personId),
    [claims, activePerson.personId]
  );

  const filteredClaims = useMemo(() => {
    const q = claimQuery.trim().toLowerCase();
    return claims.filter((c) => {
      if (verdictFilter !== "all" && c.verificationStatus !== verdictFilter) return false;
      if (claimVenue !== "all" && c.venue !== claimVenue) return false;
      if (claimEvidenceState !== "all" && c.evidenceState !== claimEvidenceState) return false;
      if (claimPersonFilter !== "all" && c.personId !== claimPersonFilter) return false;
      if (q) {
        const hay = `${c.personName} ${c.quoteText} ${c.verificationNotes ?? ""} ${c.venueDetail ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [claims, verdictFilter, claimVenue, claimEvidenceState, claimPersonFilter, claimQuery]);

  const toggleClaim = (id: string) =>
    setExpandedClaimIds((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="room-stack">
      <header className="room-header">
        <div className="folio-kicker mono">
          FOLIO III · ΜΑΡΤΥΡΙΑΙ &amp; ΠΡΟΣΩΠΟΓΡΑΦΙΑ (TESTIMONIA &amp; PROSOPOGRAPHY)
        </div>
        <h1 className="room-h1">People, Sworn Hearings, Claims &amp; Commercial Incentives</h1>
        <p className="room-lede">
          Comparative prosopography of all <strong>{meta.totalPeople} tracked principals</strong> — surfacing commercial
          ventures ({meta.monetizationCounts.active_commercial}), public financial filings ({meta.peopleWithFilings}),
          and controversies ({meta.peopleWithControversies}) alongside all{" "}
          <strong>{meta.totalClaims} sourced claims</strong> ({meta.totalClaimEvidence} primary evidence rows) and{" "}
          <strong>{meta.totalHearings} congressional hearings</strong>.
        </p>

        {/* Sub-register switcher */}
        <div className="subtab-bar" role="tablist" aria-label="Testimonia sub-registers">
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === "prosopography"}
            className={`subtab-btn ${activeSubTab === "prosopography" ? "active" : ""}`}
            onClick={() => onChangeSubTab("prosopography")}
          >
            <span className="mono">III.A</span> Prosopography &amp; Monetization ({meta.totalPeople})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === "claims"}
            className={`subtab-btn ${activeSubTab === "claims" ? "active" : ""}`}
            onClick={() => onChangeSubTab("claims")}
          >
            <span className="mono">III.B</span> Claims &amp; Evidence Ledger ({meta.totalClaims})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === "hearings"}
            className={`subtab-btn ${activeSubTab === "hearings" ? "active" : ""}`}
            onClick={() => onChangeSubTab("hearings")}
          >
            <span className="mono">III.C</span> Congressional Hearings ({meta.totalHearings})
          </button>
        </div>
      </header>

      {/* SUB-TAB A: PROSOPOGRAPHY & MONETIZATION */}
      {activeSubTab === "prosopography" && (
        <section className="prosopography-section">
          {/* Comparative Filter Toolbar */}
          <div className="plate-frame filter-toolbar">
            <div className="filter-group">
              <span className="micro-kicker mono">MONETIZATION STATUS</span>
              <div className="pill-row">
                <button
                  type="button"
                  className={`filter-pill ${monFilter === "all" ? "active" : ""}`}
                  onClick={() => setMonFilter("all")}
                >
                  All ({meta.totalPeople})
                </button>
                {(["active_commercial", "partial_media", "nonprofit_salaried", "none_found"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`filter-pill ${monFilter === st ? "active" : ""}`}
                    onClick={() => setMonFilter(st)}
                  >
                    {MONETIZATION_META[st].short} ({meta.monetizationCounts[st]})
                  </button>
                ))}
              </div>
            </div>

            <div className="filter-controls-row">
              <label className="check-toggle">
                <input
                  type="checkbox"
                  checked={onlyFilings}
                  onChange={(e) => setOnlyFilings(e.target.checked)}
                />
                <span>Public filings ({meta.peopleWithFilings})</span>
              </label>
              <label className="check-toggle">
                <input
                  type="checkbox"
                  checked={onlyControversies}
                  onChange={(e) => setOnlyControversies(e.target.checked)}
                />
                <span>Controversies ({meta.peopleWithControversies})</span>
              </label>
              <label className="check-toggle">
                <input
                  type="checkbox"
                  checked={onlyAgeOfDisclosure}
                  onChange={(e) => setOnlyAgeOfDisclosure(e.target.checked)}
                />
                <span>In &ldquo;The Age of Disclosure&rdquo;</span>
              </label>

              <div className="filter-search-sort">
                <input
                  type="search"
                  className="sch-input"
                  placeholder="Filter name, agency, role…"
                  value={personQuery}
                  onChange={(e) => setPersonQuery(e.target.value)}
                  aria-label="Filter people"
                />
                <select
                  className="sch-select mono"
                  value={personSort}
                  onChange={(e) => setPersonSort(e.target.value as typeof personSort)}
                  aria-label="Sort people"
                >
                  <option value="claims">Sort: Claims ↓</option>
                  <option value="contradicted">Sort: Contradicted ↓</option>
                  <option value="corroborated">Sort: Corroborated ↓</option>
                  <option value="filings">Sort: Public Filings ↓</option>
                  <option value="name">Sort: A–Z</option>
                </select>
              </div>
            </div>
          </div>

          <div className="prosopography-split">
            {/* LEFT: 59-PERSON COMPARATIVE REGISTER */}
            <div className="people-register plate-frame">
              <div className="register-count mono">
                SHOWING {filteredPeople.length} OF {meta.totalPeople} PRINCIPALS · {meta.portraitCount} B&amp;W PORTRAITS
              </div>
              <div className="people-list">
                {filteredPeople.map((p) => {
                  const isSelected = p.personId === activePerson.personId;
                  const monInfo = MONETIZATION_META[p.monetization.status];
                  const tot = p.verdicts.total || 1;
                  return (
                    <button
                      key={p.personId}
                      type="button"
                      className={`person-row ${isSelected ? "active" : ""}`}
                      onClick={() => onSelectPerson(p.personId)}
                    >
                      <PortraitAvatar name={p.name} spriteIndex={p.spriteIndex} size={40} />
                      <div className="person-row-main">
                        <div className="person-row-top">
                          <span className="person-row-name">{p.name}</span>
                          <span className={`mon-badge tone-${monInfo.tone} mono`}>{monInfo.short}</span>
                        </div>
                        <div className="person-row-affil">{p.affiliation ?? p.roles.join(", ")}</div>
                        <div className="person-row-metrics">
                          <div className="mini-vbar" aria-hidden="true">
                            {p.verdicts.total > 0 ? (
                              <>
                                <span
                                  className="vbar-verdigris"
                                  style={{ width: `${(p.verdicts.corroborated / tot) * 100}%` }}
                                />
                                <span
                                  className="vbar-cinnabar"
                                  style={{ width: `${(p.verdicts.contradicted / tot) * 100}%` }}
                                />
                                <span
                                  className="vbar-stone"
                                  style={{ width: `${(p.verdicts.unverified / tot) * 100}%` }}
                                />
                                <span
                                  className="vbar-ochre"
                                  style={{ width: `${(p.verdicts.unfalsifiable / tot) * 100}%` }}
                                />
                              </>
                            ) : (
                              <span className="vbar-empty" style={{ width: "100%" }} />
                            )}
                          </div>
                          <span className="person-row-nums mono">
                            <strong>{p.verdicts.total}</strong>{" "}
                            <span className="verdigris-text">✓{p.verdicts.corroborated}</span>{" "}
                            <span className="cinnabar-text">✗{p.verdicts.contradicted}</span>{" "}
                            <span className="muted">?{p.verdicts.unverified}</span>{" "}
                            <span className="ochre-text">~{p.verdicts.unfalsifiable}</span>
                            {p.monetization.publicFilings.length > 0 && (
                              <span className="ochre-text"> · {p.monetization.publicFilings.length}F</span>
                            )}
                            {p.controversies.length > 0 && (
                              <span className="cinnabar-text"> · {p.controversies.length}C</span>
                            )}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
                {filteredPeople.length === 0 && (
                  <div className="empty-state">No principals match the current incentive and text filters.</div>
                )}
              </div>
            </div>

            {/* RIGHT: FULL PROSOPOGRAPHICAL DOSSIER */}
            <aside className="plate-frame person-dossier">
              <div className="dossier-head">
                <PortraitAvatar name={activePerson.name} spriteIndex={activePerson.spriteIndex} size={68} />
                <div>
                  <div className="folio-kicker mono">
                    PROSOPOGRAPHICAL DOSSIER · {activePerson.personId.toUpperCase()}
                    {activePerson.lastResearched && ` · RESEARCHED ${activePerson.lastResearched}`}
                  </div>
                  <h2 className="dossier-name">{activePerson.name}</h2>
                  <div className="dossier-affil">{activePerson.affiliation}</div>
                  <div className="dossier-tags mono">
                    {activePerson.roles.map((r) => (
                      <span key={r} className="pill-subtle">
                        {r.replace(/_/g, " ")}
                      </span>
                    ))}
                    {activePerson.inAgeOfDisclosure && (
                      <span className="pill-ochre-inline">The Age of Disclosure</span>
                    )}
                    {activePerson.xHandle && (
                      <span className="muted">{activePerson.xHandle}</span>
                    )}
                  </div>
                </div>
              </div>

              {activePerson.summary && <p className="dossier-summary">{activePerson.summary}</p>}

              {/* Verdict tally for this person */}
              <div className="dossier-verdict-strip mono">
                <div>
                  <span className="muted">CLAIMS</span> <strong>{activePerson.verdicts.total}</strong>
                </div>
                <div className="verdigris-text">
                  [✓] {activePerson.verdicts.corroborated}
                </div>
                <div className="cinnabar-text">
                  [✗] {activePerson.verdicts.contradicted}
                </div>
                <div className="muted">
                  [?] {activePerson.verdicts.unverified}
                </div>
                <div className="ochre-text">
                  [~] {activePerson.verdicts.unfalsifiable}
                </div>
              </div>

              {/* Monetization & Public Filings */}
              <section className="dossier-block">
                <div className="dossier-block-head">
                  <h3 className="subpanel-h">
                    <span className="mono ochre-text">§1</span> Commercial Incentives &amp; Public Filings
                  </h3>
                  <span
                    className={`mon-badge tone-${MONETIZATION_META[activePerson.monetization.status].tone} mono`}
                  >
                    {MONETIZATION_META[activePerson.monetization.status].label}
                  </span>
                </div>
                {activePerson.monetization.summary && (
                  <p className="dossier-prose">{activePerson.monetization.summary}</p>
                )}

                {activePerson.monetization.publicFilings.length > 0 && (
                  <div className="filings-box">
                    <div className="micro-kicker mono">
                      DOCUMENTED PUBLIC FILINGS ({activePerson.monetization.publicFilings.length})
                    </div>
                    {activePerson.monetization.publicFilings.map((f, idx) => (
                      <div key={idx} className="filing-row">
                        <div className="filing-top mono">
                          <span className="ochre-text">{f.filing}</span>
                          <strong>{f.amount}</strong>
                        </div>
                        <div className="filing-entity">
                          {f.entity} <span className="mono muted">({f.period})</span>
                        </div>
                        <div className="filing-detail">{f.detail}</div>
                      </div>
                    ))}
                  </div>
                )}

                {activePerson.monetization.revenueChannels.length > 0 && (
                  <div className="channels-box">
                    <div className="micro-kicker mono">
                      REVENUE &amp; MEDIA CHANNELS ({activePerson.monetization.revenueChannels.length})
                    </div>
                    <ul className="channels-list">
                      {activePerson.monetization.revenueChannels.map((ch, idx) => (
                        <li key={idx}>
                          <span className="mono pill-subtle">{ch.category.replace(/_/g, " ")}</span>{" "}
                          <strong>{ch.item}</strong>{" "}
                          <span className="mono muted">({ch.period})</span> — {ch.detail}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* Controversies & Legal */}
              {(activePerson.controversies.length > 0 || activePerson.legal.length > 0) && (
                <section className="dossier-block">
                  <h3 className="subpanel-h">
                    <span className="mono ochre-text">§2</span> Documented Controversies &amp; Disputed Points (
                    {activePerson.controversies.length + activePerson.legal.length})
                  </h3>
                  <ul className="controversy-list">
                    {activePerson.controversies.map((ct, idx) => (
                      <li key={`c-${idx}`}>
                        {ct.title && <strong>{ct.title}: </strong>}
                        {ct.detail}
                      </li>
                    ))}
                    {activePerson.legal.map((lg, idx) => (
                      <li key={`l-${idx}`} className="legal-item">
                        <span className="mono cinnabar-text">LEGAL · {lg.case}:</span> {lg.detail}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Hearing Appearances */}
              {activePerson.appearances.length > 0 && (
                <section className="dossier-block">
                  <h3 className="subpanel-h">
                    <span className="mono ochre-text">§3</span> Congressional Hearing Appearances (
                    {activePerson.appearances.length})
                  </h3>
                  <ul className="plain-sch-list">
                    {activePerson.appearances.map((ap, i) => (
                      <li key={i}>
                        <span className="mono ochre-text">{ap.hearingDate}</span> ·{" "}
                        {ap.hearingTitle ?? ap.hearingId}{" "}
                        <span className="mono pill-subtle">
                          {ap.sworn ? "SWORN" : ap.sworn === false ? "UNSWORN" : "APPEARANCE"}
                        </span>{" "}
                        {ap.role && <span className="muted">({ap.role})</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Person's Claims Preview */}
              <section className="dossier-block">
                <div className="dossier-block-head">
                  <h3 className="subpanel-h">
                    <span className="mono ochre-text">§4</span> Claims on Record ({activePersonClaims.length})
                  </h3>
                  {activePersonClaims.length > 0 && (
                    <button
                      type="button"
                      className="sch-btn small"
                      onClick={() => {
                        setClaimPersonFilter(activePerson.personId);
                        onChangeVerdictFilter("all");
                        onChangeSubTab("claims");
                      }}
                    >
                      Inspect All in Claims Ledger →
                    </button>
                  )}
                </div>
                {activePersonClaims.length === 0 ? (
                  <p className="muted" style={{ fontSize: "14px" }}>
                    No discrete claims logged on the board for this principal.
                  </p>
                ) : (
                  <div className="dossier-claims-list">
                    {activePersonClaims.slice(0, 5).map((cl) => {
                      const vm = VERDICT_META[cl.verificationStatus];
                      return (
                        <div key={cl.claimId} className="dossier-claim-card">
                          <div className="dossier-claim-top mono">
                            <span className={`tone-text-${vm.tone}`}>
                              {vm.glyph} {vm.label.toUpperCase()}
                            </span>
                            <span className="muted">
                              {cl.claimDate ?? "undated"} · {VENUE_LABELS[cl.venue] ?? cl.venue}
                            </span>
                          </div>
                          <p className="dossier-claim-quote">&ldquo;{cl.quoteText}&rdquo;</p>
                          {cl.verificationNotes && (
                            <p className="dossier-claim-note">{cl.verificationNotes}</p>
                          )}
                        </div>
                      );
                    })}
                    {activePersonClaims.length > 5 && (
                      <div className="micro-meta mono">
                        + {activePersonClaims.length - 5} more claims in the full Claims Ledger.
                      </div>
                    )}
                  </div>
                )}
              </section>
            </aside>
          </div>
        </section>
      )}

      {/* SUB-TAB B: CLAIMS & EVIDENCE LEDGER (ALL 392 CLAIMS) */}
      {activeSubTab === "claims" && (
        <section className="claims-section">
          <div className="plate-frame filter-toolbar">
            <div className="filter-group">
              <span className="micro-kicker mono">VERDICT FILTER</span>
              <div className="pill-row">
                <button
                  type="button"
                  className={`filter-pill ${verdictFilter === "all" ? "active" : ""}`}
                  onClick={() => onChangeVerdictFilter("all")}
                >
                  All ({meta.totalClaims})
                </button>
                {(["corroborated", "contradicted", "unverified", "unfalsifiable"] as const).map((vk) => {
                  const vm = VERDICT_META[vk];
                  return (
                    <button
                      key={vk}
                      type="button"
                      className={`filter-pill ${verdictFilter === vk ? "active" : ""}`}
                      onClick={() => onChangeVerdictFilter(vk)}
                    >
                      <span className={`mono tone-text-${vm.tone}`}>{vm.glyph}</span> {vm.label} (
                      {meta.verdictCounts[vk]})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="filter-controls-row">
              <select
                className="sch-select mono"
                value={claimVenue}
                onChange={(e) => setClaimVenue(e.target.value)}
                aria-label="Filter by venue"
              >
                <option value="all">All venues (9)</option>
                {meta.venueCounts.map((vc) => (
                  <option key={vc.venue} value={vc.venue}>
                    {VENUE_LABELS[vc.venue] ?? vc.venue} ({vc.count})
                  </option>
                ))}
              </select>

              <select
                className="sch-select mono"
                value={claimEvidenceState}
                onChange={(e) => setClaimEvidenceState(e.target.value)}
                aria-label="Filter by evidence state"
              >
                <option value="all">All evidence states</option>
                <option value="has_evidence">Has evidence rows ({meta.evidenceStateCounts.has_evidence})</option>
                <option value="contextual_only">Context only ({meta.evidenceStateCounts.contextual_only})</option>
                <option value="none">No rows yet ({meta.evidenceStateCounts.none})</option>
              </select>

              <select
                className="sch-select mono"
                value={claimPersonFilter}
                onChange={(e) => setClaimPersonFilter(e.target.value)}
                aria-label="Filter by claimant"
              >
                <option value="all">All 58 claimants</option>
                {people
                  .filter((p) => p.verdicts.total > 0)
                  .map((p) => (
                    <option key={p.personId} value={p.personId}>
                      {p.name} ({p.verdicts.total})
                    </option>
                  ))}
              </select>

              <input
                type="search"
                className="sch-input"
                placeholder="Search quotes, notes, venues…"
                value={claimQuery}
                onChange={(e) => setClaimQuery(e.target.value)}
                aria-label="Search claims"
              />
            </div>
          </div>

          <div className="plate-frame claims-ledger-frame">
            <div className="register-count mono">
              SHOWING {Math.min(claimsLimit, filteredClaims.length)} OF {filteredClaims.length} MATCHING CLAIMS (
              {pct(filteredClaims.length, meta.totalClaims)} OF 392)
            </div>

            <div className="claims-stack">
              {filteredClaims.slice(0, claimsLimit).map((cl) => {
                const vm = VERDICT_META[cl.verificationStatus];
                const isOpen = Boolean(expandedClaimIds[cl.claimId]);
                return (
                  <article key={cl.claimId} className={`claim-entry ${isOpen ? "open" : ""}`}>
                    <div className="claim-entry-head">
                      <span className={`claim-verdict-badge tone-${vm.tone} mono`}>
                        {vm.glyph} {vm.label}
                        {cl.statusBasisGap ? " ⚑" : ""}
                      </span>
                      <button
                        type="button"
                        className="claim-speaker-btn"
                        onClick={() => {
                          onSelectPerson(cl.personId);
                          onChangeSubTab("prosopography");
                        }}
                      >
                        {cl.personName}
                      </button>
                      <span className="mono muted">
                        {cl.claimDate ?? "undated"} · {VENUE_LABELS[cl.venue] ?? cl.venue} · {cl.quoteType}
                      </span>
                      <button
                        type="button"
                        className="claim-expand-btn mono"
                        onClick={() => toggleClaim(cl.claimId)}
                      >
                        {isOpen ? "Hide evidence −" : `Evidence (${cl.evidenceCounts.total}) +`}
                      </button>
                    </div>

                    <p className="claim-quote-text">&ldquo;{cl.quoteText}&rdquo;</p>

                    {cl.verificationNotes && (
                      <p className="claim-notes-text">
                        <span className="mono ochre-text">NOTE:</span> {cl.verificationNotes}
                      </p>
                    )}

                    {isOpen && (
                      <div className="claim-evidence-drawer">
                        <div className="claim-source-line mono">
                          <span className="muted">PRIMARY SOURCE:</span>{" "}
                          <a href={cl.primarySourceUrl} target="_blank" rel="noreferrer" className="sch-link">
                            {cl.primarySourceTitle || safeHost(cl.primarySourceUrl)} ↗
                          </a>
                        </div>

                        {cl.linkedRecords.length > 0 && (
                          <div className="claim-linked-recs">
                            <span className="mono muted">ARCHIVED RECORDS CITED:</span>
                            {cl.linkedRecords.map((lr) => (
                              <button
                                key={lr.slug}
                                type="button"
                                className="record-slug-chip mono"
                                onClick={() => onOpenRecordInArchiva(lr.slug)}
                              >
                                {lr.slug}
                              </button>
                            ))}
                          </div>
                        )}

                        {cl.evidence.length === 0 ? (
                          <div className="empty-evidence mono">
                            No independent evidence rows on file yet for this claim.
                          </div>
                        ) : (
                          <div className="evidence-rows">
                            {cl.evidence.map((ev) => {
                              const rm = EVIDENCE_REL_META[ev.relationship] ?? {
                                label: ev.relationship,
                                glyph: "·",
                                tone: "stone",
                              };
                              return (
                                <div key={ev.id} className="evidence-row">
                                  <div className="evidence-row-top mono">
                                    <span className={`tone-text-${rm.tone}`}>
                                      [{rm.glyph}] {rm.label.toUpperCase()}
                                    </span>
                                    <span className="muted">{ev.sourceDate ?? "undated"}</span>
                                    <a href={ev.sourceUrl} target="_blank" rel="noreferrer" className="sch-link">
                                      {ev.sourceTitle || safeHost(ev.sourceUrl)} ↗
                                    </a>
                                  </div>
                                  {ev.excerpt && <p className="evidence-excerpt">{ev.excerpt}</p>}
                                  {ev.notes && <p className="evidence-note">{ev.notes}</p>}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {filteredClaims.length > claimsLimit && (
              <div className="load-more-row">
                <button
                  type="button"
                  className="sch-btn"
                  onClick={() => setClaimsLimit((n) => n + 35)}
                >
                  Show more claims ({filteredClaims.length - claimsLimit} remaining)
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* SUB-TAB C: CONGRESSIONAL HEARINGS (ALL 6 HEARINGS, 19 APPEARANCES) */}
      {activeSubTab === "hearings" && (
        <section className="hearings-grid">
          {hearings.map((h, idx) => (
            <article key={h.hearingId} className="plate-frame hearing-card">
              <div className="folio-kicker mono">
                HEARING {String(idx + 1).padStart(2, "0")} · {h.hearingDate} ·{" "}
                {(h.hearingType ?? "public").toUpperCase()}
              </div>
              <h2 className="hearing-title">{h.title}</h2>
              <div className="hearing-body-name">{h.body}</div>
              {h.notes && <p className="hearing-notes">{h.notes}</p>}

              <div className="hearing-links mono">
                {h.officialPageUrl && (
                  <a href={h.officialPageUrl} target="_blank" rel="noreferrer" className="sch-link">
                    Official Committee Page ↗
                  </a>
                )}
                {h.transcriptUrl && (
                  <a href={h.transcriptUrl} target="_blank" rel="noreferrer" className="sch-link">
                    Transcript ↗
                  </a>
                )}
                {h.videoUrl && (
                  <a href={h.videoUrl} target="_blank" rel="noreferrer" className="sch-link">
                    Video Recording ↗
                  </a>
                )}
              </div>

              <div className="micro-kicker mono" style={{ marginTop: "16px", marginBottom: "8px" }}>
                WITNESS &amp; OFFICIAL ROSTER ({h.appearances.length})
              </div>
              <div className="witness-list">
                {h.appearances.map((ap, i) => (
                  <div key={`${ap.personId}-${i}`} className="witness-row">
                    <div>
                      <button
                        type="button"
                        className="witness-name-btn"
                        onClick={() => {
                          onSelectPerson(ap.personId);
                          onChangeSubTab("prosopography");
                        }}
                      >
                        {ap.personName}
                      </button>
                      {ap.role && <span className="muted"> — {ap.role}</span>}
                    </div>
                    <div className="witness-badges mono">
                      <span className={ap.sworn ? "pill-verdigris-inline" : "pill-subtle"}>
                        {ap.sworn ? "SWORN" : ap.sworn === false ? "UNSWORN" : "WITNESS"}
                      </span>
                      {ap.openingStatementUrl && (
                        <a
                          href={ap.openingStatementUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="sch-link"
                        >
                          Statement ↗
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
