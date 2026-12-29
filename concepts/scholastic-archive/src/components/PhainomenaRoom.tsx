import type { CaseItem, TdpData } from "../types";
import { BREAKDOWN_VERDICT_META, formatBytes, safeHost, shortSha } from "../utils";
import { KinematicPlate } from "./KinematicPlate";

const PLATE_NUMERALS = ["I", "II", "III"];

export function PhainomenaRoom({
  data,
  selectedBreakdownId,
  onSelectBreakdown,
  selectedCaseId,
  onSelectCase,
  onOpenRecordInArchiva,
  onOpenPersonInTestimonia,
  onOpenHearingsInTestimonia,
}: {
  data: TdpData;
  selectedBreakdownId: string;
  onSelectBreakdown: (id: string) => void;
  selectedCaseId: string;
  onSelectCase: (id: string) => void;
  onOpenRecordInArchiva: (slug: string) => void;
  onOpenPersonInTestimonia: (personId: string) => void;
  onOpenHearingsInTestimonia: () => void;
}) {
  const { breakdowns, cases, hearings } = data;
  const activeBreakdownIndex = Math.max(
    0,
    breakdowns.findIndex((b) => b.id === selectedBreakdownId)
  );
  const activeBreakdown = breakdowns[activeBreakdownIndex] ?? breakdowns[0];
  const activeCase: CaseItem = cases.find((c) => c.id === selectedCaseId) ?? cases[0];

  const hearingLookup = Object.fromEntries(hearings.map((h) => [h.hearingId, h]));

  return (
    <div className="room-stack">
      {/* ROOM HEADER */}
      <header className="room-header">
        <div className="folio-kicker mono">FOLIO II · ΦΑΙΝΟΜΕΝΑ (PHAINOMENA) · OBSERVED SENSOR CASES &amp; KINEMATIC PLATES</div>
        <h1 className="room-h1">Cases &amp; Reproducible Sensor Physics</h1>
        <p className="room-lede">
          Ten flagship military and border-patrol video cases united with three reproducible first-principles physics
          breakdowns (<span className="mono">scripts/physics/*.py</span>). Where official telemetry is incomplete,
          sensitivity bounds and missing inputs are stated explicitly rather than smoothed over.
        </p>
      </header>

      {/* KINEMATIC PLATE SELECTOR */}
      <section className="kinematic-switcher-section">
        <div className="switcher-label-row">
          <div className="micro-kicker mono">THREE REPRODUCIBLE KINEMATIC PLATES (SELECT TO INSPECT)</div>
        </div>
        <div className="plate-selector-grid">
          {breakdowns.map((b, idx) => {
            const vm = BREAKDOWN_VERDICT_META[b.verdict];
            const isSelected = b.id === activeBreakdown.id;
            return (
              <button
                key={b.id}
                type="button"
                className={`plate-selector-card ${isSelected ? "active" : ""}`}
                onClick={() => {
                  onSelectBreakdown(b.id);
                  onSelectCase(b.case);
                }}
              >
                <div className="ps-top mono">
                  <span className="ochre-text">PLATE {PLATE_NUMERALS[idx]}</span>
                  <span className={`tone-text-${vm.tone}`}>
                    {vm.glyph} {vm.label}
                  </span>
                </div>
                <div className="ps-title">{b.title}</div>
                <div className="ps-official mono">
                  {b.official.body}: {b.official.line}
                </div>
              </button>
            );
          })}
        </div>

        <KinematicPlate
          breakdown={activeBreakdown}
          plateNumeral={PLATE_NUMERALS[activeBreakdownIndex] ?? "I"}
          onJumpToPerson={onOpenPersonInTestimonia}
        />
      </section>

      {/* ALL 10 OBSERVED SENSOR CASES */}
      <section className="cases-cabinet-section">
        <div className="section-head-row">
          <div>
            <div className="folio-kicker mono">CABINET OF SENSOR CASES · ALL {cases.length} CURATED INCIDENTS</div>
            <h2 className="section-h2">Observed Video Cases ({cases.length})</h2>
          </div>
          <div className="mono muted" style={{ fontSize: "12px" }}>
            Select any case folio below to inspect linked records, SHA-256 hashes &amp; AARO assessments.
          </div>
        </div>

        <div className="cases-layout">
          <div className="cases-list-grid">
            {cases.map((c, idx) => {
              const isSelected = c.id === activeCase.id;
              const hasPlate = Boolean(c.breakdownId);
              const isUnofficial = c.records.some((r) => r.startsWith("corbell-"));
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`case-card ${isSelected ? "active" : ""}`}
                  onClick={() => {
                    onSelectCase(c.id);
                    if (c.breakdownId) onSelectBreakdown(c.breakdownId);
                  }}
                >
                  <div className="case-card-top mono">
                    <span className="ochre-text">CASE {String(idx + 1).padStart(2, "0")}</span>
                    <span className="muted">{c.date ?? "date undisclosed"}</span>
                  </div>
                  <div className="case-card-title">{c.title}</div>
                  <div className="case-card-place">{c.place}</div>
                  <div className="case-card-badges mono">
                    <span>{c.records.length} {c.records.length === 1 ? "record" : "records"}</span>
                    {c.findings.length > 0 && (
                      <span className="verdigris-text">{c.findings.length} finding{c.findings.length > 1 ? "s" : ""}</span>
                    )}
                    {hasPlate && <span className="pill-ochre-inline">PHYSICS PLATE</span>}
                    {isUnofficial && <span className="pill-cinnabar-inline">UNOFFICIAL RELEASE</span>}
                  </div>
                </button>
              );
            })}
          </div>

          {/* ACTIVE CASE FOLIO INSPECTOR */}
          <aside className="plate-frame case-inspector">
            <div className="folio-kicker mono">
              CASE FOLIO · {activeCase.id.toUpperCase()} · {activeCase.date ?? "UNDATED"}
            </div>
            <h3 className="inspector-title">{activeCase.title}</h3>
            <div className="inspector-place mono muted">{activeCase.place}</div>
            <p className="inspector-prose">{activeCase.summary}</p>

            {activeCase.breakdownId && (
              <div className="inspector-plate-callout">
                <span className="mono ochre-text">REPRODUCIBLE KINEMATIC AUDIT AVAILABLE</span>
                <button
                  type="button"
                  className="sch-btn small"
                  onClick={() => {
                    onSelectBreakdown(activeCase.breakdownId!);
                    window.scrollTo({ top: 140, behavior: "smooth" });
                  }}
                >
                  Jump to Plate ↑
                </button>
              </div>
            )}

            <div className="inspector-block">
              <div className="micro-kicker mono">ARCHIVED PRIMARY RECORDS ({activeCase.recordDetails.length})</div>
              <div className="inspector-records">
                {activeCase.recordDetails.map((rec) => {
                  const aaroNotes = rec.links.filter((l) => l.assessment);
                  return (
                    <div key={rec.slug} className="inspector-rec-item">
                      <div className="inspector-rec-head">
                        <span className="mono pill-subtle">{rec.type ?? "REC"}</span>
                        <button
                          type="button"
                          className="rec-title-btn"
                          onClick={() => onOpenRecordInArchiva(rec.slug)}
                        >
                          {rec.title}
                        </button>
                      </div>
                      <div className="inspector-rec-meta mono">
                        <span>{rec.agency ?? "—"}</span>
                        <span>{formatBytes(rec.bytes)}</span>
                        <span>SHA-256 {shortSha(rec.sha256, 12)}</span>
                        {rec.officialUrl && (
                          <a href={rec.officialUrl} target="_blank" rel="noreferrer" className="sch-link">
                            {safeHost(rec.officialUrl)} ↗
                          </a>
                        )}
                      </div>
                      {aaroNotes.length > 0 && (
                        <div className="aaro-assessment-note">
                          <span className="mono ochre-text">LINKED AARO ASSESSMENT:</span>{" "}
                          {aaroNotes[0].assessment}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {activeCase.findingDetails.length > 0 && (
              <div className="inspector-block">
                <div className="micro-kicker mono">OFFICIAL FINDINGS ({activeCase.findingDetails.length})</div>
                {activeCase.findingDetails.map((f) => (
                  <div key={f.findingId} className="finding-mini-item">
                    <div className="mono ochre-text">
                      {f.issuingBody} · {f.documentDate ?? "undated"}
                    </div>
                    <div className="finding-mini-title">{f.title}</div>
                    {f.summary && <p className="finding-mini-sum">{f.summary}</p>}
                  </div>
                ))}
              </div>
            )}

            {activeCase.hearings.length > 0 && (
              <div className="inspector-block">
                <div className="micro-kicker mono">CONGRESSIONAL HEARINGS</div>
                {activeCase.hearings.map((hid) => {
                  const h = hearingLookup[hid];
                  return (
                    <button
                      key={hid}
                      type="button"
                      className="hearing-link-chip"
                      onClick={onOpenHearingsInTestimonia}
                    >
                      <span className="mono ochre-text">{h?.hearingDate ?? hid}</span>
                      <span>{h?.title ?? hid}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
}
