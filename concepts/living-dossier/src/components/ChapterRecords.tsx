import { useMemo, useState } from "react";
import type { AppendixRecord, StratumId, TdpData } from "../types";

interface Props {
  data: TdpData;
  onInspectRecord: (slug: string) => void;
  onOpenFullAppendix: (initialQuery?: string) => void;
}

const STRATUM_SHORT: Record<StratumId, string> = {
  cold_war: "Cold War",
  foreign: "Foreign Gov",
  modern_us: "Modern U.S.",
  congress: "Congress",
};

export function ChapterRecords({ data, onInspectRecord, onOpenFullAppendix }: Props) {
  const [search, setSearch] = useState("");
  const [stratumFilter, setStratumFilter] = useState<StratumId | "all">("all");

  const total = data.meta.recordsCount;
  const maxDecade = Math.max(...data.corpus.decades.map((d) => d.n), data.corpus.undated, 1);

  const bluebookCount =
    data.corpus.collections.find((c) => c.slug === "usaf-bluebook")?.count || 10749;
  const fiftiesSixties = data.corpus.decades
    .filter((d) => d.decade === 1950 || d.decade === 1960)
    .reduce((acc, d) => acc + d.n, 0);

  const appendixHits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.appendixRecords
      .filter((r) => {
        if (stratumFilter !== "all" && r.stratum !== stratumFilter) return false;
        if (!q) return true;
        return `${r.slug} ${r.recordKey || ""} ${r.title} ${r.agency} ${r.collectionLabel} ${r.location} ${r.description}`
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 8);
  }, [data.appendixRecords, search, stratumFilter]);

  return (
    <section id="chapter-4" className="chapter">
      <div className="chapter-folio">
        <span>
          <span className="folio-num">FOLIO IV</span> — INSIDE THE OFFICIAL VAULT
        </span>
        <span>
          {total.toLocaleString()} RECORDS · {data.meta.hostedMediaGb} GB HOSTED ·{" "}
          {data.meta.distinctAgenciesCount} AGENCIES
        </span>
      </div>

      <h2>IV. Inside the {total.toLocaleString()} Official Records</h2>

      <p className="chapter-prose">
        Headline archive counts easily mislead if left unstratified. Of the{" "}
        <strong>{total.toLocaleString()} official records</strong> indexed in TDP,{" "}
        <strong>
          {bluebookCount.toLocaleString()} ({((bluebookCount / total) * 100).toFixed(1)}%)
        </strong>{" "}
        are Cold War Project Blue Book microfilm files (1947–1969), placing{" "}
        <strong>
          {fiftiesSixties.toLocaleString()} records ({((fiftiesSixties / total) * 100).toFixed(1)}%)
        </strong>{" "}
        in the 1950s and 1960s alone. By contrast, the modern Pentagon{" "}
        <strong>PURSUE war.gov releases</strong> comprise{" "}
        <strong>
          {data.meta.pursueRecordsCount} records across {data.meta.releasesCount} tranches (
          {data.meta.pursueHostedGb} GB hosted, 0 missing)
        </strong>
        , flanked by 115 AARO files, {data.meta.hearingsCount} U.S. congressional hearings (
        {data.meta.hearingAppearancesCount} appearances), {data.meta.officialFindingsCount}{" "}
        official findings, and parliamentary/defence archives across{" "}
        <strong>13+ foreign governments</strong>.
      </p>

      <div className="corpus-split">
        {/* Stratified Decade Histogram */}
        <div className="decade-box">
          <div
            className="mono"
            style={{
              fontSize: 10.5,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "var(--dim)",
              marginBottom: 10,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>Records by Incident Decade</span>
            <span>hatch = 1950s–60s skew · sage = 2020s</span>
          </div>

          {data.corpus.decades.map((d) => {
            const pct = (d.n / maxDecade) * 100;
            const isColdWar = d.decade === 1950 || d.decade === 1960;
            const isModern = d.decade === 2020;
            return (
              <div key={d.decade} className="decade-row">
                <span style={{ color: isModern ? "var(--sage)" : "var(--mid)" }}>
                  {d.decade}s
                </span>
                <div className="decade-track">
                  <div
                    className={`decade-fill ${
                      isColdWar ? "coldwar" : isModern ? "modern" : ""
                    }`}
                    style={{ width: `${Math.max(pct, 0.8)}%` }}
                  />
                </div>
                <span style={{ textAlign: "right", color: "var(--ink)" }}>
                  {d.n.toLocaleString()}
                </span>
              </div>
            );
          })}

          <div className="decade-row" style={{ marginTop: 4, paddingTop: 6, borderTop: "1px solid var(--rule)" }}>
            <span style={{ color: "var(--dim)" }}>undated</span>
            <div className="decade-track">
              <div
                className="decade-fill"
                style={{ width: `${(data.corpus.undated / maxDecade) * 100}%`, opacity: 0.45 }}
              />
            </div>
            <span style={{ textAlign: "right", color: "var(--dim)" }}>
              {data.corpus.undated.toLocaleString()}
            </span>
          </div>

          <div
            className="mono"
            style={{
              marginTop: 12,
              paddingTop: 10,
              borderTop: "1px solid var(--rule)",
              fontSize: 11,
              color: "var(--dim)",
              lineHeight: 1.55,
            }}
          >
            <strong style={{ color: "var(--mid)" }}>Date hygiene:</strong>{" "}
            {data.meta.pivotFixedCount} war.gov records shipped with 2052-* century typos for
            1952-* incidents (<span style={{ color: "var(--sage)" }}>pivot_fixed</span>);{" "}
            {(data.meta.dateStatusCounts.partial || 0).toLocaleString()} carry partial month/year
            dates; {data.meta.redactedCount} are marked redacted.
          </div>
        </div>

        {/* Four Analytical Strata */}
        <div className="strata-stack">
          {data.corpus.strata.map((st) => {
            const share = ((st.count / total) * 100).toFixed(1);
            const isCold = st.id === "cold_war";
            return (
              <div key={st.id} className="stratum-row">
                <div className="stratum-top">
                  <span>{st.label}</span>
                  <span>
                    <strong>{st.count.toLocaleString()}</strong>{" "}
                    <span style={{ color: "var(--dim)", fontSize: 11 }}>({share}%)</span>
                  </span>
                </div>
                <div className="stratum-bar">
                  <div
                    className={`stratum-bar-fill ${isCold ? "muted" : ""}`}
                    style={{ width: `${Math.max((st.count / total) * 100, 1.5)}%` }}
                  />
                </div>
                <p className="stratum-note">{st.note}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Inline Lookup Appendix */}
      <div className="appendix-box">
        <div className="appendix-head">
          <div>
            <div className="mono" style={{ fontSize: 10.5, letterSpacing: "0.16em", textTransform: "uppercase", color: "var(--sage)" }}>
              INLINE LOOKUP APPENDIX — VERIFY WITHOUT LEAVING THE MONOGRAPH
            </div>
            <div className="sans" style={{ fontSize: 13.5, color: "var(--mid)", marginTop: 3 }}>
              Instant client-side filter over {data.appendixRecords.length} curated primary records
              (all 53 claim-linked files, all case videos, recent PURSUE tranches, foreign
              archives &amp; Blue Book specimens). Full 16,555-record + 110k-page OCR search runs
              via <span className="mono">/api/v1/search</span>.
            </div>
          </div>
          <button
            type="button"
            className="dispatch-expand-btn"
            onClick={() => onOpenFullAppendix(search)}
          >
            Open full drawer (⌘K) →
          </button>
        </div>

        <div className="filter-strip" style={{ margin: "10px 0 8px" }}>
          <input
            type="search"
            className="filter-input"
            placeholder="Search slug, title, agency, location (e.g. nara-uap-d001, gofast, chile, 1952)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search inline lookup appendix"
          />
          <button
            type="button"
            className={`filter-btn ${stratumFilter === "all" ? "active" : ""}`}
            onClick={() => setStratumFilter("all")}
          >
            All ({data.appendixRecords.length})
          </button>
          {(["modern_us", "foreign", "congress", "cold_war"] as StratumId[]).map((sid) => (
            <button
              key={sid}
              type="button"
              className={`filter-btn ${stratumFilter === sid ? "sage-active" : ""}`}
              onClick={() => setStratumFilter(sid)}
            >
              {STRATUM_SHORT[sid]}
            </button>
          ))}
        </div>

        <div className="appendix-results">
          {appendixHits.length === 0 ? (
            <div className="mono" style={{ fontSize: 12, color: "var(--dim)", padding: "10px 0" }}>
              No curated appendix records match “{search}”. Try querying the live{" "}
              <code>/api/v1/search?q={encodeURIComponent(search)}</code> endpoint in Chapter VI.
            </div>
          ) : (
            appendixHits.map((rec: AppendixRecord) => (
              <div key={rec.slug} className="appendix-hit">
                <button
                  type="button"
                  className="appendix-hit-btn"
                  onClick={() => onInspectRecord(rec.slug)}
                >
                  <span style={{ color: "var(--sage)" }}>[{rec.type}]</span>
                  <span>
                    <span style={{ color: "var(--ink)" }}>{rec.title}</span>
                    <span className="cell-sub">
                      {rec.slug} · {rec.agency} · {rec.collectionLabel}
                    </span>
                  </span>
                  <span style={{ textAlign: "right", color: "var(--dim)" }}>
                    {rec.incidentDate || rec.releaseDate || "undated"}
                  </span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
