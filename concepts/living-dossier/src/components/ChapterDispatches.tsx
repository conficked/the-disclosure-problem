import { useState } from "react";
import type { TdpData } from "../types";

interface Props {
  data: TdpData;
  onInspectRecord: (slug: string) => void;
  onJumpProtocol: (tab: "rss") => void;
}

export function ChapterDispatches({ data, onInspectRecord, onJumpProtocol }: Props) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    "dispatch-08": true,
  });
  const [emailInput, setEmailInput] = useState("");
  const [mockSubmitted, setMockSubmitted] = useState(false);

  const t09 = data.corpus.releases.find((r) => r.tranche === 9);
  const t08 = data.corpus.releases.find((r) => r.tranche === 8);
  const t07 = data.corpus.releases.find((r) => r.tranche === 7);

  const toggle = (id: string) => setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <section id="chapter-5" className="chapter">
      <div className="chapter-folio">
        <span>
          <span className="folio-num">FOLIO V</span> — PERIODIC DISPATCHES
        </span>
        <span>
          LATEST TRANCHE: T0{data.meta.latestTranche} ({data.meta.latestReleaseDate}) ·{" "}
          {data.releaseWatchSources.length}-SOURCE WEEKLY WATCH
        </span>
      </div>

      <h2>V. Periodic Dispatches</h2>

      <p className="chapter-prose">
        Rather than expecting readers to poll ten database tables for changes, TDP publishes
        numbered <strong>Periodic Dispatches</strong> whenever a government tranche drops, a
        primary-source deep dive closes a viral claim, a new kinematic breakdown lands, or the
        weekly 10-source <span className="mono">release-watch</span> monitor flags new filings.
      </p>

      <div className="dispatch-list">
        {/* Dispatch 09 — Physics Breakdowns */}
        <article className="dispatch-entry">
          <div className="dispatch-meta">
            <span className="dispatch-no">DISPATCH NO. 09 · KINEMATIC AUDIT</span>
            <span>2026-12-23 · 3 SCRIPTS PUBLISHED</span>
          </div>
          <h3 className="dispatch-title">
            First-Principles Kinematics on GoFast, GIMBAL &amp; FLIR1
          </h3>
          <p className="dispatch-lede">
            Published three zero-dependency Python reconstructions in{" "}
            <span className="mono">scripts/physics/</span> cross-checked against ERA5 atmospheric
            winds, Sitrec frame logs, and Sensor Forensics Lab OCR. Result: GoFast fits a mundane
            object at 13,300–13,900 ft (under 1.3 m long, 2–51 m/s airspeed), while both GIMBAL
            and FLIR1 lack on-screen range and therefore remain strictly{" "}
            <span className="mono">not_enough_data</span>.
          </p>
          <button
            type="button"
            className="dispatch-expand-btn"
            onClick={() => toggle("dispatch-09")}
          >
            {openIds["dispatch-09"] ? "Hide summary −" : "Read dispatch notes +"}
          </button>
          {openIds["dispatch-09"] && (
            <div className="dispatch-expanded">
              {data.breakdowns.map((b) => (
                <p key={b.id}>
                  <strong className="mono" style={{ fontSize: 12, color: "var(--ink)" }}>
                    {b.title} ({b.verdict}):
                  </strong>{" "}
                  {b.verdict_line} Official position ({b.official.body}): {b.official.line}.
                </p>
              ))}
            </div>
          )}
        </article>

        {/* Dispatch 08 — NARA-UAP-D001 Deep Debunking Note */}
        <article className="dispatch-entry">
          <div className="dispatch-meta">
            <span className="dispatch-no">DISPATCH NO. 08 · PRIMARY-SOURCE RESEARCH NOTE</span>
            <span>{data.recordNoteD001.date} · RECORD: NARA-UAP-D001</span>
          </div>
          <h3 className="dispatch-title">
            Tracing NARA-UAP-D001 to a 1989 Conference Story
          </h3>
          <p className="dispatch-lede">
            Tranche 09 included a March 28, 2006 email from the George W. Bush Presidential Library
            relaying a third-party claim of a recovered “flying saucer” body near Minot AFB. Our
            research note establishes that the file was an unclassified personal Hotmail message to
            a former Illinois State Police colleague at ONDCP, conflated two 1990s Roswell reports
            (Project Mogul + test dummies), found zero corroboration in Blue Book or Canadian RCMP
            files, and closely mirrors Forest Crawford’s 1991 “Tau Ceti Connection” from a 1989 St.
            Louis UFO convention.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button
              type="button"
              className="dispatch-expand-btn"
              onClick={() => toggle("dispatch-08")}
            >
              {openIds["dispatch-08"]
                ? "Hide full research note −"
                : "Read full research note (6 sections) +"}
            </button>
            <button
              type="button"
              className="filter-btn"
              onClick={() => onInspectRecord("nara-uap-d001")}
            >
              Inspect NARA-UAP-D001 metadata →
            </button>
          </div>
          {openIds["dispatch-08"] && (
            <div className="dispatch-expanded">
              {data.recordNoteD001.paragraphs.map((p, i) => (
                <p key={i} className={p.dim ? "dim-note" : undefined}>
                  {p.heading && (
                    <strong style={{ color: "var(--ink)" }}>{p.heading} </strong>
                  )}
                  {p.text}
                </p>
              ))}
            </div>
          )}
        </article>

        {/* Dispatch 07 — PURSUE Tranche 09 */}
        {t09 && (
          <article className="dispatch-entry">
            <div className="dispatch-meta">
              <span className="dispatch-no">DISPATCH NO. 07 · PURSUE TRANCHE 09</span>
              <span>
                {t09.releaseDate} · {t09.recordCount} RECORDS · {t09.hostedGb} GB HOSTED
              </span>
            </div>
            <h3 className="dispatch-title">
              PURSUE Release 09: 1952 East Coast Air Intelligence Reports, FAA Files &amp; Two
              Bush Library Emails
            </h3>
            <p className="dispatch-lede">
              The ninth war.gov PURSUE tranche delivered {t09.recordCount} files ({t09.hostedGb} GB
              archived to R2, 0 missing):{" "}
              {Object.entries(t09.typeCounts)
                .map(([k, v]) => `${v} ${k}`)
                .join(", ")}
              . Agency breakdown:{" "}
              {Object.entries(t09.agencyCounts)
                .map(([k, v]) => `${k} (${v})`)
                .join(" · ")}
              . Highlights include July 1952 Air Intelligence Information Reports from Washington,
              Maryland, and Virginia alongside <span className="mono">NARA-UAP-D001</span> and{" "}
              <span className="mono">NARA-UAP-D002</span>.
            </p>
            <button
              type="button"
              className="dispatch-expand-btn"
              onClick={() => toggle("dispatch-07")}
            >
              {openIds["dispatch-07"] ? "Hide Tranche 09 ledger −" : "Inspect T09 sample files +"}
            </button>
            {openIds["dispatch-07"] && (
              <div className="dispatch-expanded">
                <div className="mono" style={{ fontSize: 11.5, color: "var(--mid)" }}>
                  Sample Tranche 09 files (click to open in Appendix Drawer):
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {data.appendixRecords
                    .filter((r) => r.releaseTranche === 9)
                    .slice(0, 8)
                    .map((r) => (
                      <button
                        key={r.slug}
                        type="button"
                        className="fn-ref"
                        onClick={() => onInspectRecord(r.slug)}
                      >
                        {r.recordKey || r.slug}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </article>
        )}

        {/* Dispatch 06 — Tranches 08 & 07 + Weekly Release-Watch */}
        <article className="dispatch-entry">
          <div className="dispatch-meta">
            <span className="dispatch-no">
              DISPATCH NO. 06 · TRANCHES 08–07 &amp; AUTOMATED WATCH
            </span>
            <span>
              {t08?.releaseDate} / {t07?.releaseDate} · CRON 0 17 * * MON
            </span>
          </div>
          <h3 className="dispatch-title">
            PURSUE Tranches 08 &amp; 07 Archived + 10-Source Weekly Release-Watch
          </h3>
          <p className="dispatch-lede">
            Tranche 08 ({t08?.releaseDate}) added {t08?.recordCount} records ({t08?.hostedMb} MB:
            37 Dept. of War, 6 CIA); Tranche 07 ({t07?.releaseDate}) added {t07?.recordCount} PDFs (
            {t07?.hostedMb} MB). Between tranches, a dedicated Cloudflare Cron Worker (
            <span className="mono">release-watch</span>) polls{" "}
            <strong>{data.releaseWatchSources.length} official UAP sources every Monday</strong>{" "}
            and diffs against KV baselines without auto-downloading unverified artifacts.
          </p>
          <button
            type="button"
            className="dispatch-expand-btn"
            onClick={() => toggle("dispatch-06")}
          >
            {openIds["dispatch-06"]
              ? "Hide 10-source watchlist −"
              : "View all 10 monitored sources +"}
          </button>
          {openIds["dispatch-06"] && (
            <div className="dispatch-expanded">
              <div
                className="mono"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                  gap: "6px 16px",
                  fontSize: 11.5,
                  color: "var(--mid)",
                }}
              >
                {data.releaseWatchSources.map((s, idx) => (
                  <div key={s.id}>
                    <span style={{ color: "var(--sage)" }}>
                      {String(idx + 1).padStart(2, "0")}.
                    </span>{" "}
                    {s.name} <span style={{ color: "var(--dim)" }}>({s.id})</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>
      </div>

      {/* Subscription Strip — Real RSS + Explicitly Labeled Mockup Email Placeholder */}
      <div className="subscribe-box">
        <div
          className="mono"
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            fontSize: 11,
          }}
        >
          <span style={{ color: "var(--ink)", letterSpacing: "0.12em", textTransform: "uppercase" }}>
            Subscribe to Periodic Dispatches
          </span>
          <span className="tag ochre">EMAIL FORM = MOCKUP PLACEHOLDER (NO BACKEND WIRED)</span>
        </div>

        <div className="subscribe-row">
          <button
            type="button"
            className="protocol-pill"
            onClick={() => onJumpProtocol("rss")}
          >
            <span className="pill-k">LIVE RSS 2.0</span> /rss.xml (top 40 releases, findings &amp;
            claims)
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setMockSubmitted(true);
            }}
            style={{ display: "flex", flexWrap: "wrap", gap: 8, flex: "1 1 280px" }}
          >
            <input
              type="email"
              className="filter-input"
              style={{ maxWidth: "none" }}
              placeholder="reader@newsroom.org (mockup)"
              value={emailInput}
              onChange={(e) => {
                setEmailInput(e.target.value);
                setMockSubmitted(false);
              }}
              aria-label="Email dispatch mockup placeholder"
            />
            <button type="submit" className="filter-btn">
              Preview email signup (mock)
            </button>
          </form>
        </div>

        {mockSubmitted && (
          <div className="mono" style={{ fontSize: 11.5, color: "var(--ochre)" }}>
            Mockup placeholder only — no address was stored or sent. In production, this slot would
            wire to Cloudflare Email Routing or a static Atom-to-email digest alongside{" "}
            <code>/rss.xml</code>.
          </div>
        )}
      </div>
    </section>
  );
}
