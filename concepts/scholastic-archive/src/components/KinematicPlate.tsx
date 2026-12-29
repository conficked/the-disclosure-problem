import type { BreakdownItem, BreakdownResult } from "../types";
import { BREAKDOWN_VERDICT_META, VERDICT_META, safeHost } from "../utils";

function GoFastEngraving() {
  return (
    <svg viewBox="0 0 640 270" className="kinematic-svg" role="img" aria-label="GoFast slant-range parallax geometry plate">
      <defs>
        <pattern id="seaHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#3b6b5a" strokeWidth="0.6" opacity="0.35" />
        </pattern>
      </defs>
      {/* Plate border & registration */}
      <rect x="6" y="6" width="628" height="258" fill="#090f12" stroke="#3b6b5a" strokeWidth="0.7" strokeOpacity="0.55" />
      <rect x="11" y="11" width="618" height="248" fill="none" stroke="#eae3d2" strokeWidth="0.4" strokeOpacity="0.16" />

      {/* Altitude reference lines */}
      <line x1="58" y1="54" x2="596" y2="54" stroke="#eae3d2" strokeOpacity="0.12" strokeDasharray="3 4" />
      <line x1="58" y1="138" x2="596" y2="138" stroke="#5d9b84" strokeOpacity="0.22" strokeDasharray="3 4" />
      <rect x="58" y="218" width="538" height="24" fill="url(#seaHatch)" />
      <line x1="58" y1="218" x2="596" y2="218" stroke="#5d9b84" strokeWidth="1" strokeOpacity="0.65" />

      {/* Left altitude axis ticks */}
      <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#9b9484">
        <text x="18" y="57">25.6k ft</text>
        <text x="18" y="141" fill="#5d9b84">13.9k ft</text>
        <text x="26" y="221">0 ft</text>
      </g>

      {/* Jet position */}
      <g transform="translate(106, 54)">
        <circle cx="0" cy="0" r="16" fill="none" stroke="#c49a52" strokeWidth="0.6" strokeDasharray="2 3" opacity="0.6" />
        <polygon points="-9,-3 10,0 -9,3 -5,0" fill="#eae3d2" />
        <text x="18" y="-12" fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#eae3d2">F/A-18F · Mach 0.61–0.62</text>
        <text x="18" y="1" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#9b9484">25,594 ft true (ERA5) · bank 12°–14°</text>
      </g>

      {/* Sightline: Jet -> Real Object (4.0 nm) -> Apparent sea-surface projection (8.5 nm) */}
      <line x1="106" y1="54" x2="294" y2="138" stroke="#5d9b84" strokeWidth="1.5" />
      <line x1="294" y1="138" x2="472" y2="218" stroke="#c49a52" strokeWidth="1.1" strokeDasharray="4 4" opacity="0.85" />

      {/* Elevation angle arc (-29 deg) */}
      <path d="M 164 54 A 58 58 0 0 1 157 77" fill="none" stroke="#c49a52" strokeWidth="1" />
      <text x="108" y="96" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#c49a52">el −22° to −36° (mid −29°)</text>

      {/* Measured Object at 4.0 nm */}
      <g transform="translate(294, 138)">
        <circle cx="0" cy="0" r="18" fill="none" stroke="#5d9b84" strokeWidth="0.8" strokeDasharray="2 2" />
        <circle cx="0" cy="0" r="4" fill="#5d9b84" />
        <line x1="0" y1="0" x2="0" y2="80" stroke="#5d9b84" strokeWidth="0.7" strokeDasharray="2 3" opacity="0.55" />
        <text x="24" y="-18" fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#eae3d2">MEASURED OBJECT · R = 4.0 nm</text>
        <text x="24" y="-5" fontFamily="JetBrains Mono, monospace" fontSize="8.8" fill="#5d9b84">h = 13,880 ft (12,900–13,970) · ≤ 1.3 m</text>
        <text x="24" y="8" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#9b9484">airspeed 2–51 m/s · jet air mass 26 m/s</text>
      </g>

      {/* Parallax Sea-Surface Projection at 8.5 nm */}
      <g transform="translate(472, 218)">
        <circle cx="0" cy="0" r="5" fill="none" stroke="#c49a52" strokeWidth="1.2" />
        <line x1="-8" y1="0" x2="8" y2="0" stroke="#c49a52" strokeWidth="0.8" />
        <line x1="0" y1="-8" x2="0" y2="8" stroke="#c49a52" strokeWidth="0.8" />
        <text x="-4" y="-14" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#c49a52">
          WATER ILLUSION (8.5 nm)
        </text>
        <text x="-4" y="18" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#c49a52">
          apparent speed 175 m/s (parallax)
        </text>
      </g>

      {/* Wind shear callout box */}
      <g transform="translate(432, 32)">
        <rect x="0" y="0" width="176" height="58" fill="#0d1316" stroke="#eae3d2" strokeOpacity="0.16" strokeWidth="0.7" />
        <text x="10" y="16" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#c49a52">WIND SHEAR (ERA5)</text>
        <text x="10" y="32" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#eae3d2">jet 25k: 51.0 m/s @ 261°</text>
        <text x="10" y="46" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#5d9b84">obj 14k: 29.7 m/s @ 262°</text>
      </g>

      {/* Plate caption */}
      <text x="20" y="250" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#9b9484">
        PLATE I · SLANT-RANGE TRIANGULATION · h = h_jet + R·sin(el) + (R·cos el)² / 2R_earth
      </text>
    </svg>
  );
}

function GimbalEngraving() {
  return (
    <svg viewBox="0 0 640 270" className="kinematic-svg" role="img" aria-label="GIMBAL pod-roll and glare rotation geometry plate">
      <rect x="6" y="6" width="628" height="258" fill="#090f12" stroke="#c49a52" strokeWidth="0.7" strokeOpacity="0.5" />
      <rect x="11" y="11" width="618" height="248" fill="none" stroke="#eae3d2" strokeWidth="0.4" strokeOpacity="0.16" />

      {/* Left: Astrolabe / Pod Roll Dial */}
      <g transform="translate(158, 134)">
        <circle cx="0" cy="0" r="88" fill="none" stroke="#eae3d2" strokeOpacity="0.15" strokeWidth="0.8" />
        <circle cx="0" cy="0" r="68" fill="none" stroke="#5d9b84" strokeOpacity="0.28" strokeDasharray="2 3" />
        <circle cx="0" cy="0" r="46" fill="none" stroke="#c49a52" strokeOpacity="0.3" />
        <line x1="-96" y1="0" x2="96" y2="0" stroke="#eae3d2" strokeOpacity="0.12" />
        <line x1="0" y1="-96" x2="0" y2="96" stroke="#eae3d2" strokeOpacity="0.12" />

        {/* Pod roll required arc: 117 deg (114-121) */}
        <path d="M 0 -68 A 68 68 0 0 1 60.5 31" fill="none" stroke="#5d9b84" strokeWidth="3" />
        {/* Observed object turn arc: 115 deg (114-115) */}
        <path d="M 0 -46 A 46 46 0 0 1 41.5 19.6" fill="none" stroke="#c49a52" strokeWidth="2.5" />

        {/* Glare ellipse rotating */}
        <ellipse cx="0" cy="0" rx="19" ry="7" transform="rotate(-32)" fill="#eae3d2" fillOpacity="0.14" stroke="#eae3d2" strokeWidth="0.9" />
        <circle cx="0" cy="0" r="3" fill="#c49a52" />

        <text x="0" y="-96" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#9b9484">0° DEROTATION AXIS</text>
        <text x="72" y="-34" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#5d9b84">POD ROLL 117°</text>
        <text x="52" y="42" fontFamily="JetBrains Mono, monospace" fontSize="9" fill="#c49a52">OBJECT 115°</text>
      </g>

      {/* Right: Bearing Sweep & Range Ambiguity */}
      <g transform="translate(328, 36)">
        <text x="0" y="12" fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#eae3d2">
          RANGE AMBIGUITY · NO RANGE READOUT ON SCREEN
        </text>
        <text x="0" y="28" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#9b9484">
          Jet 25,000 ft · Mach 0.58–0.59 · el −2° · az 54L → 7R · bank 22.6°–38°–29.9°
        </text>

        {/* Sightline fan from jet */}
        <g transform="translate(14, 152)">
          <circle cx="0" cy="0" r="3.5" fill="#eae3d2" />
          <text x="-8" y="16" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#9b9484">JET (ψ Δ65.8°)</text>
          <line x1="0" y1="0" x2="255" y2="-92" stroke="#5d9b84" strokeWidth="0.9" strokeOpacity="0.6" />
          <line x1="0" y1="0" x2="262" y2="-46" stroke="#5d9b84" strokeWidth="0.9" strokeOpacity="0.7" />
          <line x1="0" y1="0" x2="265" y2="0" stroke="#5d9b84" strokeWidth="0.9" strokeOpacity="0.6" />

          {/* Close hypothesis: 8-10 nm */}
          <path d="M 96 -34 Q 108 -18 98 0" fill="none" stroke="#c49a52" strokeWidth="1.5" strokeDasharray="3 2" />
          <circle cx="96" cy="-34" r="3" fill="#c49a52" />
          <text x="68" y="-44" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#c49a52">8–10 nm (maneuver req.)</text>
          <text x="68" y="16" fontFamily="JetBrains Mono, monospace" fontSize="8" fill="#9b9484">straight err 0.52°</text>

          {/* Distant hypothesis: 30 nm */}
          <line x1="224" y1="-81" x2="232" y2="0" stroke="#5d9b84" strokeWidth="1.8" />
          <circle cx="228" cy="-40" r="3.5" fill="#5d9b84" />
          <text x="174" y="-88" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#5d9b84">30 nm (straight + glare)</text>
          <text x="184" y="16" fontFamily="JetBrains Mono, monospace" fontSize="8" fill="#5d9b84">err 0.11° · 19.4k ft</text>
        </g>
      </g>

      <text x="20" y="250" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#9b9484">
        PLATE II · POD ROLL vs. APPARENT ROTATION · LAST 11 SECONDS · pod roll = atan2(LOS·right, −LOS·up)
      </text>
    </svg>
  );
}

function Flir1Engraving() {
  return (
    <svg viewBox="0 0 640 270" className="kinematic-svg" role="img" aria-label="FLIR1 horizon elevation and exit acceleration envelope plate">
      <rect x="6" y="6" width="628" height="258" fill="#090f12" stroke="#5d9b84" strokeWidth="0.7" strokeOpacity="0.55" />
      <rect x="11" y="11" width="618" height="248" fill="none" stroke="#eae3d2" strokeWidth="0.4" strokeOpacity="0.16" />

      {/* Left half: Upward Horizon Elevation Sightline */}
      <g transform="translate(26, 26)">
        <text x="0" y="12" fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#eae3d2">
          A. UPWARD SIGHTLINE (+5° / +6° ABOVE HORIZON)
        </text>
        {/* Horizon line at 20,000 ft */}
        <line x1="20" y1="162" x2="290" y2="162" stroke="#eae3d2" strokeOpacity="0.22" strokeDasharray="3 4" />
        <text x="22" y="176" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#9b9484">
          Jet horizon: 20,000 ft (Mach 0.54, bank −0.7° to +1.8°)
        </text>

        {/* Upward ray */}
        <polygon points="34,162 276,66 276,94" fill="#5d9b84" fillOpacity="0.1" />
        <line x1="34" y1="162" x2="276" y2="78" stroke="#5d9b84" strokeWidth="1.5" />
        <circle cx="34" cy="162" r="3.5" fill="#eae3d2" />

        {/* 10 nm point */}
        <circle cx="136" cy="126" r="4" fill="#5d9b84" />
        <text x="112" y="112" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#eae3d2">10 nm</text>
        <text x="108" y="144" fontFamily="JetBrains Mono, monospace" fontSize="8" fill="#5d9b84">25,910 ft</text>

        {/* 30 nm point */}
        <circle cx="256" cy="84" r="4" fill="#c49a52" />
        <text x="224" y="66" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#c49a52">30 nm</text>
        <text x="218" y="102" fontFamily="JetBrains Mono, monospace" fontSize="8" fill="#c49a52">38,260 ft</text>

        <text x="22" y="196" fontFamily="JetBrains Mono, monospace" fontSize="8" fill="#c49a52">
          Range readout blank, then &quot;99.9&quot; (undocumented)
        </text>
      </g>

      {/* Divider */}
      <line x1="336" y1="26" x2="336" y2="232" stroke="#eae3d2" strokeOpacity="0.14" />

      {/* Right half: Exit acceleration vs range */}
      <g transform="translate(356, 26)">
        <text x="0" y="12" fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#eae3d2">
          B. EXIT ACCELERATION ENVELOPE (a = R·2θ/t²)
        </text>
        <line x1="34" y1="176" x2="256" y2="176" stroke="#eae3d2" strokeOpacity="0.3" />
        <line x1="34" y1="40" x2="34" y2="176" stroke="#eae3d2" strokeOpacity="0.3" />

        {/* Uncertainty cone */}
        <polygon points="44,173 90,144 200,82 248,44 248,140 200,164 90,172 44,175" fill="#c49a52" fillOpacity="0.14" />
        <line x1="44" y1="174" x2="248" y2="48" stroke="#c49a52" strokeWidth="1.4" />

        {/* Sample nodes */}
        <circle cx="90" cy="158" r="3.5" fill="#5d9b84" />
        <text x="82" y="150" fontFamily="JetBrains Mono, monospace" fontSize="8" fill="#5d9b84">41g (10–82)</text>

        <circle cx="200" cy="124" r="3.5" fill="#c49a52" />
        <text x="148" y="114" fontFamily="JetBrains Mono, monospace" fontSize="8" fill="#c49a52">123g (30–246)</text>

        <g fontFamily="JetBrains Mono, monospace" fontSize="8" fill="#9b9484">
          <text x="4" y="48">340g</text>
          <text x="8" y="114">170g</text>
          <text x="18" y="178">0g</text>
          <text x="38" y="191">2 nm</text>
          <text x="80" y="191">10 nm</text>
          <text x="186" y="191">30 nm</text>
          <text x="232" y="191">40 nm</text>
        </g>
        <text x="34" y="206" fontFamily="JetBrains Mono, monospace" fontSize="8" fill="#9b9484">
          If pod moves on lock-loss / zoom switch, exit is optical.
        </text>
      </g>

      <text x="20" y="250" fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#9b9484">
        PLATE III · HORIZON ELEVATION &amp; EXIT SENSITIVITY · min range ≥ length / 0.41 mrad (11–16 nm for 40 ft)
      </text>
    </svg>
  );
}

function ErrorBarRow({ item }: { item: BreakdownResult }) {
  const [min, max] = item.axis;
  const span = max - min || 1;
  const lowPct = Math.max(0, Math.min(100, ((item.low - min) / span) * 100));
  const highPct = Math.max(0, Math.min(100, ((item.high - min) / span) * 100));
  const valPct =
    item.value != null
      ? Math.max(0, Math.min(100, ((item.value - min) / span) * 100))
      : null;

  const fmtVal = (n: number) =>
    Math.abs(n) >= 1000 ? n.toLocaleString("en-US") : String(n);

  return (
    <div className="errbar-row">
      <div className="errbar-head">
        <span className="errbar-label">{item.label}</span>
        <span className="errbar-nums mono">
          {item.value != null ? (
            <>
              <strong>{fmtVal(item.value)}</strong>{" "}
              <span className="muted">
                ({fmtVal(item.low)}–{fmtVal(item.high)} {item.unit})
              </span>
            </>
          ) : (
            <strong>
              {fmtVal(item.low)}–{fmtVal(item.high)} {item.unit}
            </strong>
          )}
        </span>
      </div>
      <div className="errbar-track">
        <div className="errbar-grid">
          <span />
          <span />
          <span />
          <span />
        </div>
        <div
          className="errbar-span"
          style={{
            left: `${lowPct}%`,
            width: `${Math.max(1.5, highPct - lowPct)}%`,
          }}
        />
        {valPct != null && (
          <div className="errbar-point" style={{ left: `${valPct}%` }} />
        )}
      </div>
      <div className="errbar-axis mono">
        <span>
          {fmtVal(min)} {item.unit}
        </span>
        <span>
          {fmtVal(Math.round((min + max) / 2))} {item.unit}
        </span>
        <span>
          {fmtVal(max)} {item.unit}
        </span>
      </div>
    </div>
  );
}

export function KinematicPlate({
  breakdown,
  plateNumeral,
  onJumpToPerson,
}: {
  breakdown: BreakdownItem;
  plateNumeral: string;
  onJumpToPerson?: (personId: string) => void;
}) {
  const vm = BREAKDOWN_VERDICT_META[breakdown.verdict];

  return (
    <article className="plate-frame kinematic-plate">
      <header className="plate-header">
        <div>
          <div className="folio-kicker mono">
            KINEMATIC PLATE {plateNumeral} · ANALYSED {breakdown.analysed} · SCRIPT{" "}
            <span className="ochre-text">{breakdown.script}</span>
          </div>
          <h3 className="plate-title">{breakdown.title}</h3>
        </div>
        <div className={`verdict-seal tone-${vm.tone}`}>
          <span className="mono">{vm.glyph}</span>
          <span>{vm.label}</span>
        </div>
      </header>

      <p className="plate-verdict-line">{breakdown.verdict_line}</p>

      <div className="plate-official-strip">
        <span className="mono muted">OFFICIAL POSITION ({breakdown.official.body}):</span>{" "}
        <span>{breakdown.official.line}</span>
      </div>

      {/* Engraved SVG Plate */}
      <div className="plate-engraving-wrap">
        {breakdown.id === "gofast-geometry" && <GoFastEngraving />}
        {breakdown.id === "gimbal-geometry" && <GimbalEngraving />}
        {breakdown.id === "flir1-geometry" && <Flir1Engraving />}
      </div>

      {/* Two-column Quantitative Ledger: Results Error Bars + Governing Equations & Inputs */}
      <div className="plate-two-col">
        <section className="plate-subpanel">
          <h4 className="subpanel-h">
            <span className="mono ochre-text">§1</span> Sensitivity &amp; Error-Bar Ledger
          </h4>
          <div className="errbar-list">
            {breakdown.results.map((res) => (
              <ErrorBarRow key={res.label} item={res} />
            ))}
          </div>

          <h4 className="subpanel-h" style={{ marginTop: "22px" }}>
            <span className="mono ochre-text">§2</span> Governing Equations
          </h4>
          <ul className="math-list mono">
            {breakdown.math.map((eq, i) => (
              <li key={i}>{eq}</li>
            ))}
          </ul>

          <h4 className="subpanel-h" style={{ marginTop: "20px" }}>
            <span className="mono ochre-text">§3</span> What Would Change the Verdict
          </h4>
          <ul className="plain-sch-list">
            {breakdown.would_change.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </section>

        <section className="plate-subpanel">
          <h4 className="subpanel-h">
            <span className="mono ochre-text">§4</span> Measured &amp; Assumed Inputs ({breakdown.inputs.length})
          </h4>
          <div className="inputs-table-wrap">
            <table className="sch-table compact-table">
              <thead>
                <tr>
                  <th>Input</th>
                  <th>Value</th>
                  <th>Kind</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.inputs.map((inp) => (
                  <tr key={inp.name}>
                    <td className="mono nowrap">{inp.name}</td>
                    <td>
                      <div>{inp.value}</div>
                      <div className="micro-meta mono">{inp.source}</div>
                    </td>
                    <td>
                      <span className={`kind-pill kind-${inp.kind}`}>{inp.kind}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h4 className="subpanel-h" style={{ marginTop: "20px" }}>
            <span className="mono ochre-text">§5</span> Sensitivity &amp; Explicit Assumptions
          </h4>
          <ul className="plain-sch-list">
            {breakdown.assumptions.map((a, i) => (
              <li key={`a-${i}`}>{a}</li>
            ))}
            {breakdown.sensitivity.map((s, i) => (
              <li key={`s-${i}`} className="ochre-bullet">
                {s}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* AARO vs Site Math vs Independent / Witness Comparisons */}
      <section className="plate-comparisons">
        <h4 className="subpanel-h">
          <span className="mono ochre-text">§6</span> Comparative Readings — Official, Site Math &amp; Independent Analyses
        </h4>
        <div className="comparison-grid">
          {breakdown.comparisons.map((cmp) => (
            <div key={cmp.who} className="comparison-card">
              <div className="comparison-who mono">{cmp.who}</div>
              <div className="comparison-reading">{cmp.reading}</div>
              <div className="comparison-verdict mono">{cmp.verdict}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Linked Claims & Primary Sources */}
      <footer className="plate-footer">
        {breakdown.linkedClaims.length > 0 && (
          <div className="plate-linked-claims">
            <div className="micro-kicker mono">LINKED PUBLIC CLAIMS ON RECORD</div>
            <div className="linked-claims-row">
              {breakdown.linkedClaims.map((cl) => {
                const cvm = VERDICT_META[cl.verificationStatus];
                return (
                  <button
                    key={cl.claimId}
                    type="button"
                    className="linked-claim-chip"
                    onClick={() => onJumpToPerson?.(cl.personId)}
                  >
                    <span className={`mono tone-text-${cvm.tone}`}>{cvm.glyph}</span>{" "}
                    <strong>{cl.personName}</strong> ({cl.claimDate ?? "undated"}): &ldquo;
                    {cl.quoteText.length > 110 ? `${cl.quoteText.slice(0, 110)}…` : cl.quoteText}&rdquo;
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="plate-sources mono">
          <span className="muted">SOURCES:</span>
          {breakdown.sources.map((src) => (
            <a key={src.url} href={src.url} target="_blank" rel="noreferrer" className="sch-link">
              {src.title} ({safeHost(src.url)}) ↗
            </a>
          ))}
        </div>
      </footer>
    </article>
  );
}
