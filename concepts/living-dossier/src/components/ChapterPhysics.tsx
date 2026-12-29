import { useState } from "react";
import type { BreakdownItem, BreakdownResult, TdpData } from "../types";

interface Props {
  data: TdpData;
  onInspectRecord: (slug: string) => void;
}

const BREAKDOWN_BADGE: Record<
  BreakdownItem["verdict"],
  { glyph: string; label: string; cls: string }
> = {
  fits_mundane: { glyph: "[o]", label: "fits a mundane object", cls: "sage" },
  not_enough_data: { glyph: "[ ]", label: "not enough data", cls: "ochre" },
  does_not_fit: { glyph: "[!]", label: "doesn't fit mundane", cls: "brick" },
};

function fmtVal(n: number) {
  if (Math.abs(n) >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(1);
}

function RangeErrorSvg({ results }: { results: BreakdownResult[] }) {
  const rowH = 44;
  const topPad = 14;
  const leftX = 165;
  const rightX = 435;
  const plotW = rightX - leftX;
  const svgW = 540;
  const svgH = topPad + results.length * rowH + 14;

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      width="100%"
      role="img"
      aria-label="Measured range and sensitivity error-bar diagram"
      style={{ display: "block", height: "auto" }}
    >
      {results.map((r, i) => {
        const cy = topPad + i * rowH + 18;
        const [minA, maxA] = r.axis;
        const span = Math.max(maxA - minA, 1e-6);
        const pct = (v: number) => Math.max(0, Math.min(1, (v - minA) / span));
        const xLow = leftX + pct(r.low) * plotW;
        const xHigh = leftX + pct(r.high) * plotW;
        const xVal = r.value !== null ? leftX + pct(r.value) * plotW : null;

        const rangeText =
          r.value !== null
            ? `${fmtVal(r.value)} ${r.unit}`
            : `${fmtVal(r.low)}–${fmtVal(r.high)} ${r.unit}`;
        const boundsText =
          r.value !== null ? `(${fmtVal(r.low)}–${fmtVal(r.high)})` : "interval";

        return (
          <g key={r.label}>
            {/* Hairline baseline */}
            <line
              x1={leftX}
              y1={cy}
              x2={rightX}
              y2={cy}
              stroke="#2a2a24"
              strokeWidth="1"
            />
            {/* Axis end ticks */}
            <line x1={leftX} y1={cy - 4} x2={leftX} y2={cy + 4} stroke="#3f3f37" strokeWidth="1" />
            <line x1={rightX} y1={cy - 4} x2={rightX} y2={cy + 4} stroke="#3f3f37" strokeWidth="1" />
            {/* Axis min/max micro labels */}
            <text
              x={leftX}
              y={cy + 15}
              fill="#6f6d64"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {fmtVal(minA)}
            </text>
            <text
              x={rightX}
              y={cy + 15}
              textAnchor="end"
              fill="#6f6d64"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {fmtVal(maxA)} {r.unit}
            </text>

            {/* Error/sensitivity bar */}
            <line
              x1={xLow}
              y1={cy}
              x2={Math.max(xHigh, xLow + 3)}
              y2={cy}
              stroke="#7fb37f"
              strokeWidth="4"
              strokeOpacity="0.45"
            />
            {/* Whiskers */}
            <line x1={xLow} y1={cy - 6} x2={xLow} y2={cy + 6} stroke="#7fb37f" strokeWidth="1.5" />
            <line
              x1={Math.max(xHigh, xLow + 3)}
              y1={cy - 6}
              x2={Math.max(xHigh, xLow + 3)}
              y2={cy + 6}
              stroke="#7fb37f"
              strokeWidth="1.5"
            />
            {/* Point estimate diamond/circle */}
            {xVal !== null && (
              <circle
                cx={xVal}
                cy={cy}
                r="4"
                fill="#e8e6de"
                stroke="#080807"
                strokeWidth="1.5"
              />
            )}

            {/* Left label */}
            <text
              x="0"
              y={cy + 3}
              fill="#c8c5ba"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {r.label}
            </text>

            {/* Right readout */}
            <text
              x={rightX + 12}
              y={cy + 1}
              fill="#e8e6de"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {rangeText}
            </text>
            <text
              x={rightX + 12}
              y={cy + 13}
              fill="#7c7970"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {boundsText}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function ChapterPhysics({ data, onInspectRecord }: Props) {
  const [activeId, setActiveId] = useState<string>(data.breakdowns[0]?.id || "gofast-geometry");
  const active =
    data.breakdowns.find((b) => b.id === activeId) || data.breakdowns[0];
  const badge = BREAKDOWN_BADGE[active.verdict];

  return (
    <section id="chapter-2" className="chapter">
      <div className="chapter-folio">
        <span>
          <span className="folio-num">FOLIO II</span> — SENSOR CASES &amp; FIRST-PRINCIPLES PHYSICS
        </span>
        <span>
          {data.meta.casesCount} CURATED CASES · {data.meta.breakdownsCount} REPRODUCIBLE ANALYSES
        </span>
      </div>

      <h2>II. What the Sensor Physics Actually Show</h2>

      <p className="chapter-prose">
        Ten curated military and law-enforcement video cases anchor modern UAP discussion, from the
        2004 USS Nimitz FLIR1 encounter to AARO’s 2024–2025 resolutions of Puerto Rico, Mt. Etna,
        and GoFast. On the flagship three Navy targeting-pod videos, TDP pairs official findings
        with <strong>independent, reproducible Python kinematics</strong> built from on-screen
        HUD telemetry, ERA5 atmospheric winds, Sitrec, and Sensor Forensics Lab measurements.
      </p>

      <p className="chapter-prose">
        The quantitative result is stark: on <strong>GoFast</strong>, where range is displayed on
        screen (4.4 to 3.3 nm), line-of-sight geometry places the object at ~13,300–13,900 ft
        moving 2–51 m/s through the air —{" "}
        <strong className="v-corroborated">fitting a mundane object</strong> such as a balloon or
        slow flier, closely matching AARO’s 2025 resolution. On <strong>GIMBAL</strong> and{" "}
        <strong>FLIR1</strong>, the decisive variable — measured range — is absent from the screen,
        yielding <strong style={{ color: "var(--ochre)" }}>not enough data</strong> rather than
        proof of either exotic propulsion or certainty of a mundane glare.
      </p>

      {/* Physics Breakdown Selector Tabs */}
      <div className="subhead">
        <span>Reproducible Kinematic Plates (Site Analysis — Kept Apart from Official Findings)</span>
        <span className="subhead-aside">
          Analysed {active.analysed} · Python stdlib scripts in <span className="mono">scripts/physics/</span>
        </span>
      </div>

      <div className="physics-tabs" role="tablist" aria-label="Select physics breakdown plate">
        {data.breakdowns.map((b, i) => {
          const bd = BREAKDOWN_BADGE[b.verdict];
          const isAct = b.id === active.id;
          return (
            <button
              key={b.id}
              type="button"
              role="tab"
              aria-selected={isAct}
              className={`physics-tab ${isAct ? "active" : ""}`}
              onClick={() => setActiveId(b.id)}
            >
              <div className="physics-tab-k">
                <span>PLATE 0{i + 1}</span>
                <span className={`tag ${bd.cls}`}>{bd.glyph} {b.verdict}</span>
              </div>
              <div className="physics-tab-title">{b.title}</div>
            </button>
          );
        })}
      </div>

      {/* Active Physics Plate */}
      <div className="physics-plate">
        <div className="plate-header">
          <div>
            <div className="mono" style={{ fontSize: 10.5, color: "var(--dim)", marginBottom: 4 }}>
              ▚ SITE ANALYSIS · CASE: {active.case.toUpperCase()} · SCRIPT: {active.script}
            </div>
            <h3 className="plate-title">{active.title}</h3>
          </div>
          <span className={`tag ${badge.cls}`}>
            {badge.glyph} {badge.label}
          </span>
        </div>

        <p className="plate-verdict-line">
          <strong className="mono" style={{ fontSize: 11, color: "var(--sage)", marginRight: 8 }}>
            FINDING:
          </strong>
          {active.verdict_line}
        </p>

        <div className="plate-grid">
          {/* Print-style SVG Error Bar Diagram */}
          <div className="svg-plate-box">
            <div className="svg-plate-caption">
              <span>Range &amp; Sensitivity Intervals</span>
              <span>● point est · ⊢⊣ bounds</span>
            </div>
            <RangeErrorSvg results={active.results} />
          </div>

          {/* Side-by-side Comparisons & Official Line */}
          <div>
            <div
              className="mono"
              style={{
                fontSize: 10.5,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "var(--dim)",
                marginBottom: 8,
              }}
            >
              Official Position ({active.official.body})
            </div>
            <div
              className="mono"
              style={{
                fontSize: 12,
                color: "var(--ink)",
                background: "#090908",
                border: "1px solid var(--rule)",
                padding: "9px 12px",
                marginBottom: 14,
              }}
            >
              {active.official.line}
            </div>

            <div
              className="mono"
              style={{
                fontSize: 10.5,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "var(--dim)",
                marginBottom: 8,
              }}
            >
              Independent &amp; Witness Comparisons
            </div>
            <table className="dossier-table" style={{ fontSize: 11.5 }}>
              <thead>
                <tr>
                  <th>Analyst / Witness</th>
                  <th>Reading</th>
                  <th>Call</th>
                </tr>
              </thead>
              <tbody>
                {active.comparisons.map((cmp) => (
                  <tr key={cmp.who}>
                    <td className="cell-primary">{cmp.who}</td>
                    <td>{cmp.reading}</td>
                    <td style={{ color: "var(--ink)" }}>{cmp.verdict}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div
              className="mono"
              style={{ fontSize: 11, color: "var(--dim)", marginTop: 12 }}
            >
              Archived video record:{" "}
              {active.records.map((slug) => (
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
          </div>
        </div>

        {/* Expandable Methodology, Inputs, Math & Script Footnote */}
        <details className="plate-details">
          <summary>
            [ + ] Inspect measured inputs ({active.inputs.length}), equations, sensitivity checks
            &amp; falsification criteria ({active.script})
          </summary>

          <div className="plate-details-grid">
            <div>
              <div className="mono" style={{ fontSize: 10.5, color: "var(--dim)", letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 6 }}>
                Governing Equations
              </div>
              <pre className="math-block">{active.math.join("\n")}</pre>

              <div className="mono" style={{ fontSize: 10.5, color: "var(--dim)", letterSpacing: "0.14em", textTransform: "uppercase", margin: "16px 0 6px" }}>
                Sensitivity Runs
              </div>
              <ul className="mono" style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: "var(--mid)", display: "grid", gap: 4 }}>
                {active.sensitivity.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>

              <div className="mono" style={{ fontSize: 10.5, color: "var(--ochre)", letterSpacing: "0.14em", textTransform: "uppercase", margin: "16px 0 6px" }}>
                What Would Change This Verdict
              </div>
              <ul className="mono" style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: "var(--prose)", display: "grid", gap: 4 }}>
                {active.would_change.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="mono" style={{ fontSize: 10.5, color: "var(--dim)", letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 6 }}>
                Measured &amp; Assumed Inputs
              </div>
              <table className="dossier-table" style={{ fontSize: 11 }}>
                <thead>
                  <tr>
                    <th>Parameter</th>
                    <th>Value</th>
                    <th>Kind</th>
                  </tr>
                </thead>
                <tbody>
                  {active.inputs.map((inp) => (
                    <tr key={inp.name}>
                      <td className="cell-primary">{inp.name}</td>
                      <td>
                        {inp.value}
                        <span className="cell-sub">{inp.source}</span>
                      </td>
                      <td>
                        <span className={`tag ${inp.kind === "assumed" ? "ochre" : ""}`}>
                          {inp.kind}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </details>
      </div>

      {/* All 10 Curated Sensor Cases */}
      <div className="subhead">
        <span>All 10 Curated Sensor &amp; Video Cases</span>
        <span className="subhead-aside">
          Click linked record slugs to open metadata in the Appendix Drawer
        </span>
      </div>

      <div className="ledger-wrap">
        <table className="dossier-table">
          <thead>
            <tr>
              <th>Case &amp; Location</th>
              <th>Date</th>
              <th className="hide-sm">Official Findings</th>
              <th>Physics</th>
              <th>Primary Record</th>
            </tr>
          </thead>
          <tbody>
            {data.cases.map((cs) => {
              const b = data.breakdowns.find((x) => x.id === cs.breakdownId);
              return (
                <tr key={cs.id}>
                  <td>
                    <span className="cell-primary">{cs.title}</span>
                    <span className="cell-sub">{cs.place}</span>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>{cs.date || "undated"}</td>
                  <td className="hide-sm">
                    {cs.findings.length > 0 ? (
                      cs.findings.map((f) => (
                        <div key={f.findingId} style={{ fontSize: 11 }}>
                          {f.issuingBody}: {f.title}
                        </div>
                      ))
                    ) : (
                      <span style={{ color: "var(--dim)" }}>None published (unofficial)</span>
                    )}
                  </td>
                  <td>
                    {b ? (
                      <button
                        type="button"
                        className="fn-ref"
                        onClick={() => setActiveId(b.id)}
                      >
                        {BREAKDOWN_BADGE[b.verdict].glyph} {b.verdict}
                      </button>
                    ) : (
                      <span style={{ color: "var(--dim)" }}>—</span>
                    )}
                  </td>
                  <td>
                    {cs.records[0] && (
                      <button
                        type="button"
                        className="fn-ref"
                        onClick={() => onInspectRecord(cs.records[0])}
                      >
                        {cs.records[0]}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
