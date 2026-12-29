import { useMemo, useState } from "react";
import type { BreakdownItem, CaseItem, RecordItem, TdpDataset } from "../types";
import { formatBytes, mediaUrl, shortHash } from "../utils";

interface CasePhysicsLabModeProps {
  data: TdpDataset;
  selectedCaseId: string;
  onSelectCase: (caseId: string) => void;
  onOpenRecord: (slug: string) => void;
  onOpenClaim: (claimId: string) => void;
  recordMap: Map<string, RecordItem>;
  mobilePane: "queue" | "canvas" | "inspector";
  onMobileSelectCanvas: () => void;
}

function PhysicsErrorBarSvg({
  breakdown,
  activeResultIdx,
  onSelectResult,
}: {
  breakdown: BreakdownItem;
  activeResultIdx: number;
  onSelectResult: (i: number) => void;
}) {
  const rowH = 54;
  const topPad = 24;
  const leftCol = 196;
  const rightCol = 144;
  const plotW = 380;
  const totalW = leftCol + plotW + rightCol;
  const totalH = topPad + breakdown.results.length * rowH + 16;

  return (
    <div className="svg-frame">
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        width="100%"
        style={{ display: "block", minWidth: "560px", height: "auto", fontFamily: "var(--mono)" }}
        role="img"
        aria-label={`${breakdown.title} sensitivity and uncertainty error-bar plot`}
      >
        {/* Header rule */}
        <text x={8} y={14} fill="#8f8e87" fontSize="9.5" letterSpacing="1.2">
          DERIVED QUANTITY
        </text>
        <text x={leftCol} y={14} fill="#8f8e87" fontSize="9.5" letterSpacing="1.2">
          SENSITIVITY RANGE [LOW — POINT ESTIMATE — HIGH]
        </text>
        <text x={leftCol + plotW + 12} y={14} fill="#8f8e87" fontSize="9.5" letterSpacing="1.2">
          INTERVAL
        </text>
        <line x1={0} y1={20} x2={totalW} y2={20} stroke="#1f1f1c" strokeWidth={1} />

        {breakdown.results.map((res, i) => {
          const y0 = topPad + i * rowH;
          const cy = y0 + 24;
          const [axMin, axMax] = res.axis;
          const span = Math.max(axMax - axMin, 1e-6);
          const toX = (v: number) =>
            leftCol + Math.max(0, Math.min(1, (v - axMin) / span)) * plotW;

          const xLow = toX(res.low);
          const xHigh = toX(res.high);
          const xVal = res.value !== null ? toX(res.value) : null;
          const isSel = i === activeResultIdx;

          const ticks = [0, 0.25, 0.5, 0.75, 1];
          return (
            <g
              key={res.label}
              onClick={() => onSelectResult(i)}
              style={{ cursor: "pointer" }}
            >
              <rect
                x={0}
                y={y0}
                width={totalW}
                height={rowH}
                fill={isSel ? "#0f0f0d" : "transparent"}
              />
              {isSel && <rect x={0} y={y0} width={2} height={rowH} fill="#7fb37f" />}

              {/* Label */}
              <text x={10} y={cy + 3} fill={isSel ? "#f3f3ee" : "#e4e4df"} fontSize="11">
                {res.label}
              </text>
              <text x={10} y={cy + 16} fill="#63625c" fontSize="9.5">
                axis: {axMin}–{axMax.toLocaleString()} {res.unit}
              </text>

              {/* Axis track & ticks */}
              <line x1={leftCol} y1={cy} x2={leftCol + plotW} y2={cy} stroke="#282824" strokeWidth={1} />
              {ticks.map((t) => {
                const tx = leftCol + t * plotW;
                const tv = axMin + t * span;
                const lbl = tv >= 1000 ? `${(tv / 1000).toFixed(tv % 1000 === 0 ? 0 : 1)}k` : `${Number(tv.toFixed(1))}`;
                return (
                  <g key={t}>
                    <line x1={tx} y1={cy - 4} x2={tx} y2={cy + 4} stroke="#2f2f2a" strokeWidth={1} />
                    <text
                      x={tx}
                      y={cy + 16}
                      textAnchor={t === 0 ? "start" : t === 1 ? "end" : "middle"}
                      fill="#63625c"
                      fontSize="8.5"
                    >
                      {lbl}
                    </text>
                  </g>
                );
              })}

              {/* Uncertainty bar [low, high] */}
              <rect
                x={xLow}
                y={cy - 6}
                width={Math.max(xHigh - xLow, 4)}
                height={12}
                fill={isSel ? "rgba(127, 179, 127, 0.28)" : "rgba(127, 179, 127, 0.16)"}
                stroke="#7fb37f"
                strokeWidth={1}
              />
              {/* End caps */}
              <line x1={xLow} y1={cy - 9} x2={xLow} y2={cy + 9} stroke="#7fb37f" strokeWidth={1.4} />
              <line x1={xHigh} y1={cy - 9} x2={xHigh} y2={cy + 9} stroke="#7fb37f" strokeWidth={1.4} />

              {/* Point estimate diamond */}
              {xVal !== null && (
                <polygon
                  points={`${xVal},${cy - 7} ${xVal + 6},${cy} ${xVal},${cy + 7} ${xVal - 6},${cy}`}
                  fill="#e4e4df"
                  stroke="#030303"
                  strokeWidth={1}
                />
              )}

              {/* Numeric readout */}
              <text x={leftCol + plotW + 12} y={cy + 2} fill="#e4e4df" fontSize="11" fontWeight="600">
                {res.value !== null ? `${res.value.toLocaleString()} ${res.unit}` : `${res.low}–${res.high} ${res.unit}`}
              </text>
              <text x={leftCol + plotW + 12} y={cy + 15} fill="#8f8e87" fontSize="9.5">
                [{res.low.toLocaleString()} .. {res.high.toLocaleString()}]
              </text>

              <line
                x1={0}
                y1={y0 + rowH}
                x2={totalW}
                y2={y0 + rowH}
                stroke="#181816"
                strokeWidth={1}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function CasePhysicsLabMode({
  data,
  selectedCaseId,
  onSelectCase,
  onOpenRecord,
  onOpenClaim,
  recordMap,
  mobilePane,
  onMobileSelectCanvas,
}: CasePhysicsLabModeProps) {
  const [activeResultIdx, setActiveResultIdx] = useState(0);
  const [selectedSensIdx, setSelectedSensIdx] = useState<number | null>(0);
  const [inputFilter, setInputFilter] = useState<string>("all");

  const selectedCase: CaseItem = useMemo(
    () => data.cases.find((c) => c.id === selectedCaseId) || data.cases[1] || data.cases[0],
    [data.cases, selectedCaseId]
  );

  const activeBreakdown: BreakdownItem | null = useMemo(
    () => data.breakdowns.find((b) => b.case === selectedCase.id) || null,
    [data.breakdowns, selectedCase.id]
  );

  const caseRecords = useMemo(
    () => selectedCase.records.map((sl) => recordMap.get(sl)).filter(Boolean) as RecordItem[],
    [selectedCase.records, recordMap]
  );

  const caseFindings = useMemo(
    () => data.findings.filter((f) => selectedCase.findings.includes(f.finding_id)),
    [data.findings, selectedCase.findings]
  );

  const caseHearings = useMemo(
    () => data.hearings.filter((h) => selectedCase.hearings.includes(h.hearing_id)),
    [data.hearings, selectedCase.hearings]
  );

  const filteredInputs = useMemo(() => {
    if (!activeBreakdown) return [];
    if (inputFilter === "all") return activeBreakdown.inputs;
    return activeBreakdown.inputs.filter((inp) => inp.kind === inputFilter);
  }, [activeBreakdown, inputFilter]);

  return (
    <>
      {/* LEFT PANE: PHYSICS BREAKDOWNS (3) + CURATED CASES (10) */}
      <aside
        className={`pane pane-left ${mobilePane !== "queue" ? "pane-hidden-mobile" : ""}`}
        aria-label="Cases and physics breakdowns index"
      >
        <div className="pane-left-sticky">
          <div className="pane-head">
            <div className="pane-head-row">
              <span className="eyebrow">
                <span className="eyebrow-n">02</span> CASE &amp; PHYSICS INDEX
              </span>
              <span className="count-tag">
                {data.breakdowns.length} LAB · {data.cases.length} CASES
              </span>
            </div>
          </div>

          <div className="queue-list">
            <div className="queue-section-label">
              <span>PHYSICS BREAKDOWNS</span>
              <span>{data.breakdowns.length} SCRIPTS</span>
            </div>
            {data.breakdowns.map((bd) => {
              const isSel = selectedCase.id === bd.case;
              return (
                <button
                  key={bd.id}
                  type="button"
                  className={`queue-item ${isSel ? "selected" : ""}`}
                  onClick={() => {
                    onSelectCase(bd.case);
                    setActiveResultIdx(0);
                    setSelectedSensIdx(0);
                    onMobileSelectCanvas();
                  }}
                >
                  <div className="queue-item-top">
                    <span
                      style={{
                        color: bd.verdict === "fits_mundane" ? "var(--sage)" : "var(--amber)",
                        fontWeight: 700,
                      }}
                    >
                      {bd.verdict === "fits_mundane" ? "[✓] FITS MUNDANE" : "[?] NOT ENOUGH DATA"}
                    </span>
                    <span className="dim">{bd.analysed}</span>
                  </div>
                  <div className="queue-item-title">{bd.title}</div>
                  <div className="queue-item-meta">
                    <span>{bd.script}</span>
                    <span>·</span>
                    <span>{bd.results.length} plots</span>
                    <span>·</span>
                    <span>{bd.comparisons.length} comps</span>
                  </div>
                </button>
              );
            })}

            <div className="queue-section-label">
              <span>ALL CURATED SENSOR CASES</span>
              <span>{data.cases.length} CASES</span>
            </div>
            {data.cases.map((cs) => {
              const isSel = selectedCase.id === cs.id;
              return (
                <button
                  key={cs.id}
                  type="button"
                  className={`queue-item ${isSel ? "selected" : ""}`}
                  onClick={() => {
                    onSelectCase(cs.id);
                    setActiveResultIdx(0);
                    setSelectedSensIdx(0);
                    onMobileSelectCanvas();
                  }}
                >
                  <div className="queue-item-top">
                    <strong style={{ color: "var(--ink-strong)", fontSize: "11.5px" }}>
                      {cs.title}
                    </strong>
                    <span className="dim">{cs.date || "undated"}</span>
                  </div>
                  <div className="queue-item-meta">
                    <span>{cs.place}</span>
                  </div>
                  <div className="queue-item-meta">
                    <span>{cs.records.length} rec</span>
                    <span>·</span>
                    <span>{cs.findings.length} findings</span>
                    {cs.breakdown_id && (
                      <>
                        <span>·</span>
                        <span style={{ color: "var(--sage)" }}>PHYSICS LAB</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* CENTER STAGE: CASE DOSSIER + INTERACTIVE PHYSICS WORKBENCH */}
      <main
        className={`pane pane-center ${mobilePane !== "canvas" ? "pane-hidden-mobile" : ""}`}
        aria-label="Case and physics laboratory canvas"
      >
        <div className="canvas-pad">
          {/* CASE DOSSIER HEADER */}
          <section className="dossier-header">
            <div className="dossier-top-row">
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span className="badge badge-muted">CASE:{selectedCase.id.toUpperCase()}</span>
                <span className="badge badge-muted">{selectedCase.date || "undated"}</span>
                {activeBreakdown && (
                  <span
                    className={`badge ${
                      activeBreakdown.verdict === "fits_mundane" ? "badge-sage" : "badge-amber"
                    }`}
                  >
                    {activeBreakdown.verdict === "fits_mundane"
                      ? "[✓] FITS MUNDANE"
                      : "[?] NOT ENOUGH DATA"}
                  </span>
                )}
              </div>
              <span className="muted" style={{ fontSize: "11px" }}>
                {selectedCase.place}
              </span>
            </div>

            <h1 className="dossier-title">{selectedCase.title}</h1>
            <p style={{ margin: 0, color: "var(--ink)", fontSize: "12.5px", lineHeight: 1.6 }}>
              {selectedCase.summary}
            </p>

            {/* Quick Case Artifact Strip */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {caseRecords.map((r) => (
                <button
                  key={r.slug}
                  type="button"
                  className="action-btn"
                  onClick={() => onOpenRecord(r.slug)}
                >
                  [{r.type || "REC"}] {r.record_key || r.slug}
                </button>
              ))}
              {caseHearings.map((h) => (
                <span key={h.hearing_id} className="badge badge-muted">
                  HEARING: {h.hearing_date} ({h.appearances.length} witnesses)
                </span>
              ))}
            </div>
          </section>

          {/* PHYSICS BREAKDOWN WORKBENCH (FOR GOFAST, GIMBAL, FLIR1) */}
          {activeBreakdown ? (
            <section className="physics-plate">
              <div className="dossier-top-row">
                <span className="eyebrow">
                  <span className="eyebrow-n">LAB</span> {activeBreakdown.title}
                </span>
                <span className="badge badge-sage">SCRIPT: {activeBreakdown.script}</span>
              </div>

              {/* AARO vs SITE CALCULATION COMPARISON */}
              <div className="split-stage">
                <div className="assessment-box" style={{ borderColor: "var(--sage-dim)" }}>
                  <div className="assessment-label" style={{ color: "var(--sage)" }}>
                    TDP REPRODUCIBLE CALCULATION ({activeBreakdown.analysed})
                  </div>
                  {activeBreakdown.verdict_line}
                </div>
                <div className="assessment-box">
                  <div className="assessment-label">
                    OFFICIAL ASSESSMENT ({activeBreakdown.official.body})
                  </div>
                  {activeBreakdown.official.line}
                </div>
              </div>

              {/* CUSTOM SVG SENSITIVITY / ERROR-BAR PLOT */}
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "6px",
                    flexWrap: "wrap",
                    gap: "6px",
                  }}
                >
                  <span className="eyebrow">
                    <span className="eyebrow-n">01</span> SENSITIVITY &amp; UNCERTAINTY ERROR-BAR PLATE
                  </span>
                  <span className="dim" style={{ fontSize: "10.5px" }}>
                    Click any row to inspect exact bounds · ◆ point estimate · ├═┤ [low, high]
                  </span>
                </div>
                <PhysicsErrorBarSvg
                  breakdown={activeBreakdown}
                  activeResultIdx={activeResultIdx}
                  onSelectResult={setActiveResultIdx}
                />
              </div>

              {/* INTERACTIVE SENSITIVITY SCENARIOS & GOVERNING EQUATIONS */}
              <div className="split-stage">
                <div className="stage-card">
                  <div className="stage-card-head">
                    <span className="eyebrow">
                      <span className="eyebrow-n">02</span> SENSITIVITY TESTS &amp; FALSIFICATION
                    </span>
                  </div>
                  <div className="stage-card-body">
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      {activeBreakdown.sensitivity.map((s, idx) => (
                        <button
                          key={s}
                          type="button"
                          className={`ev-card ${selectedSensIdx === idx ? "active" : ""}`}
                          onClick={() => setSelectedSensIdx(idx)}
                        >
                          <div className="ev-card-top">
                            <span style={{ color: "var(--sage)" }}>TEST 0{idx + 1}</span>
                            <span className="dim">perturbation</span>
                          </div>
                          <div style={{ color: "var(--ink-strong)", fontSize: "11.5px" }}>{s}</div>
                        </button>
                      ))}
                    </div>

                    <div style={{ marginTop: "4px" }}>
                      <div className="assessment-label">WHAT WOULD CHANGE THE VERDICT</div>
                      <ul style={{ margin: "4px 0 0", paddingLeft: "18px", color: "var(--stone)", fontSize: "11.5px" }}>
                        {activeBreakdown.would_change.map((w) => (
                          <li key={w} style={{ marginBottom: "3px" }}>
                            {w}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="stage-card">
                  <div className="stage-card-head">
                    <span className="eyebrow">
                      <span className="eyebrow-n">03</span> GOVERNING EQUATIONS &amp; ASSUMPTIONS
                    </span>
                  </div>
                  <div className="stage-card-body">
                    <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                      {activeBreakdown.math.map((eq, i) => (
                        <div
                          key={eq}
                          style={{
                            padding: "6px 8px",
                            background: "var(--bg)",
                            border: "1px solid var(--rule)",
                            fontSize: "11.5px",
                            color: "var(--ink-strong)",
                          }}
                        >
                          <span className="dim" style={{ marginRight: "8px" }}>
                            eq.{i + 1}
                          </span>
                          {eq}
                        </div>
                      ))}
                    </div>
                    <div style={{ marginTop: "4px" }}>
                      <div className="assessment-label">EXPLICIT MODEL ASSUMPTIONS</div>
                      <ul style={{ margin: "4px 0 0", paddingLeft: "18px", color: "var(--stone)", fontSize: "11.5px" }}>
                        {activeBreakdown.assumptions.map((a) => (
                          <li key={a} style={{ marginBottom: "3px" }}>
                            {a}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              {/* AARO vs SITE vs INDEPENDENT COMPARISONS */}
              <div className="stage-card">
                <div className="stage-card-head">
                  <span className="eyebrow">
                    <span className="eyebrow-n">04</span> MULTI-ANALYST COMPARISON (AARO · SITE · WITNESSES)
                  </span>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Analyst / Source</th>
                        <th>Published Reading</th>
                        <th>Verdict</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeBreakdown.comparisons.map((cmp) => (
                        <tr key={cmp.who}>
                          <td style={{ color: "var(--ink-strong)", whiteSpace: "nowrap" }}>{cmp.who}</td>
                          <td>{cmp.reading}</td>
                          <td>
                            <span
                              className={`badge ${
                                cmp.verdict.includes("anomalous") && !cmp.verdict.includes("not anomalous")
                                  ? "badge-contra"
                                  : cmp.verdict.includes("matches") || cmp.verdict.includes("mundane") || cmp.verdict.includes("not anomalous")
                                    ? "badge-sage"
                                    : "badge-amber"
                              }`}
                            >
                              {cmp.verdict}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* INPUT TELEMETRY TABLE */}
              <div className="stage-card">
                <div className="stage-card-head">
                  <span className="eyebrow">
                    <span className="eyebrow-n">05</span> INSPECTABLE TELEMETRY INPUTS ({filteredInputs.length}/
                    {activeBreakdown.inputs.length})
                  </span>
                  <div className="chip-row">
                    {["all", "on-screen", "measured", "official", "derived", "assumed"].map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={`chip ${inputFilter === k ? "active" : ""}`}
                        onClick={() => setInputFilter(k)}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Parameter</th>
                        <th>Value</th>
                        <th>Provenance</th>
                        <th>Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredInputs.map((inp) => (
                        <tr key={inp.name}>
                          <td style={{ color: "var(--ink-strong)", whiteSpace: "nowrap" }}>{inp.name}</td>
                          <td>{inp.value}</td>
                          <td>
                            <span
                              className={`badge ${
                                inp.kind === "assumed"
                                  ? "badge-amber"
                                  : inp.kind === "on-screen" || inp.kind === "official"
                                    ? "badge-sage"
                                    : "badge-muted"
                              }`}
                            >
                              {inp.kind}
                            </span>
                          </td>
                          <td className="muted">{inp.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* LINKED CLAIMS JUMP ROW */}
              {activeBreakdown.claims.length > 0 && (
                <div className="stage-card">
                  <div className="stage-card-head">
                    <span className="eyebrow">
                      <span className="eyebrow-n">06</span> CLAIMS TESTED BY THIS PHYSICS BREAKDOWN (
                      {activeBreakdown.claims.length})
                    </span>
                  </div>
                  <div className="stage-card-body">
                    {activeBreakdown.claims.map((cid) => {
                      const cl = data.claims.find((c) => c.claim_id === cid);
                      if (!cl) return null;
                      return (
                        <button
                          key={cid}
                          type="button"
                          className="link-btn-row"
                          onClick={() => onOpenClaim(cid)}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                            <strong style={{ color: "var(--ink-strong)" }}>{cl.person_name}</strong>
                            <span className="muted">
                              {cl.verification_status} · {cl.claim_date}
                            </span>
                          </div>
                          <div className="muted" style={{ fontSize: "11.5px" }}>
                            &ldquo;{cl.quote_text}&rdquo;
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          ) : (
            /* CASE WITHOUT DEDICATED PHYSICS SCRIPT: SHOW AARO ASSESSMENTS + FINDINGS + LINKED RECORDS */
            <section className="physics-plate">
              <div className="dossier-top-row">
                <span className="eyebrow">
                  <span className="eyebrow-n">CASE</span> OFFICIAL CASE RESOLUTION &amp; LINKED ARTIFACTS
                </span>
                <span className="badge badge-muted">NO STANDALONE PHYSICS SCRIPT YET</span>
              </div>

              {caseFindings.map((f) => (
                <div key={f.finding_id} className="assessment-box" style={{ borderColor: "var(--sage-dim)" }}>
                  <div className="assessment-label" style={{ color: "var(--sage)" }}>
                    {f.issuing_body} · {f.document_date} · {f.document_type}
                  </div>
                  <div style={{ color: "var(--ink-strong)", marginBottom: "4px" }}>{f.title}</div>
                  <div>{f.summary}</div>
                </div>
              ))}

              <div className="stage-card">
                <div className="stage-card-head">
                  <span className="eyebrow">ARCHIVED CASE RECORDS ({caseRecords.length})</span>
                </div>
                <div className="stage-card-body">
                  {caseRecords.map((r) => {
                    const assess = r.links.find((l) => l.assessment)?.assessment;
                    return (
                      <div key={r.slug} className="insp-card">
                        <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                          <strong style={{ color: "var(--ink-strong)", fontSize: "12px" }}>
                            [{r.type}] {r.title}
                          </strong>
                          <button
                            type="button"
                            className="action-btn"
                            onClick={() => onOpenRecord(r.slug)}
                          >
                            Inspect in OCR Table →
                          </button>
                        </div>
                        <div className="muted" style={{ fontSize: "11px" }}>
                          {r.agency} · {formatBytes(r.media?.bytes)} · SHA-256: {shortHash(r.media?.sha256, 18)}
                        </div>
                        {assess && (
                          <div className="ev-excerpt" style={{ color: "var(--ink)" }}>
                            AARO assessment: {assess}
                          </div>
                        )}
                        {r.media?.path && (
                          <div>
                            <a
                              href={mediaUrl(data.meta.mediaBaseUrl, r.media.path) || "#"}
                              target="_blank"
                              rel="noreferrer"
                              style={{ fontSize: "11px", color: "var(--sage)" }}
                            >
                              {data.meta.mediaBaseUrl}/{r.media.path} ↗
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
