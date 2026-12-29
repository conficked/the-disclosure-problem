import { Fragment, useMemo, useState } from "react";
import type { MonetizationStatus, PersonDossier, TdpData } from "../types";
import { VerdictBar } from "./VerdictBar";

interface Props {
  data: TdpData;
}

const MONETIZATION_LABELS: Record<MonetizationStatus, { label: string; tagCls: string }> = {
  active_commercial: { label: "active commercial", tagCls: "ochre" },
  nonprofit_salaried: { label: "nonprofit / salaried", tagCls: "sage" },
  partial_media: { label: "partial media", tagCls: "" },
  none_found: { label: "none found", tagCls: "" },
};

type SortKey = "claims" | "contradicted" | "corroborated" | "filings" | "name";

export function ChapterPrincipals({ data }: Props) {
  const [monFilter, setMonFilter] = useState<MonetizationStatus | "all">("all");
  const [onlyFilings, setOnlyFilings] = useState(false);
  const [onlyControversies, setOnlyControversies] = useState(false);
  const [onlyLegal, setOnlyLegal] = useState(false);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("claims");
  const [expandedId, setExpandedId] = useState<string | null>("luis-elizondo");
  const [showAll, setShowAll] = useState(false);

  const pro = data.prosopography;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = pro.people.filter((p) => {
      if (monFilter !== "all" && p.monetizationStatus !== monFilter) return false;
      if (onlyFilings && p.publicFilingsCount === 0) return false;
      if (onlyControversies && p.controversiesCount === 0) return false;
      if (onlyLegal && p.legalCount === 0) return false;
      if (
        q &&
        !`${p.name} ${p.affiliation} ${p.monetizationSummary} ${p.roles.join(" ")}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "claims") return b.claimsCount - a.claimsCount || a.name.localeCompare(b.name);
      if (sortBy === "contradicted")
        return b.mix.contradicted - a.mix.contradicted || b.claimsCount - a.claimsCount;
      if (sortBy === "corroborated")
        return b.mix.corroborated - a.mix.corroborated || b.claimsCount - a.claimsCount;
      if (sortBy === "filings")
        return b.publicFilingsCount - a.publicFilingsCount || b.claimsCount - a.claimsCount;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [pro.people, monFilter, onlyFilings, onlyControversies, onlyLegal, query, sortBy]);

  const visible = showAll ? filtered : filtered.slice(0, 14);

  return (
    <section id="chapter-3" className="chapter">
      <div className="chapter-folio">
        <span>
          <span className="folio-num">FOLIO III</span> — PROSOPOGRAPHY &amp; INCENTIVE REGISTER
        </span>
        <span>
          {data.meta.peopleCount} RESEARCHED PRINCIPALS · {pro.filingsPeopleCount} PUBLIC FILINGS
        </span>
      </div>

      <h2>III. Who Speaks and What They Sell</h2>

      <p className="chapter-prose">
        Previously buried inside 59 isolated biography pages, TDP’s prosopography research tracks
        career records, SEC/IRS/state filings, monetization channels, controversies, and public
        legal records across every tracked figure. Commercial incentives do not automatically
        falsify a claim — and non-commercial status does not corroborate one — but placing{" "}
        <strong>verdict mixes side by side with financial disclosures</strong> exposes the
        ecosystem’s structure immediately.
      </p>

      {/* Summary hairline ledger */}
      <div className="edition-ledger edition-ledger-4">
        <div className="edition-cell">
          <div className="edition-cell-val" style={{ color: "var(--ochre)" }}>
            {pro.monetizationCounts.active_commercial}
          </div>
          <div className="edition-cell-label">Active Commercial</div>
          <div className="edition-cell-sub">books, films, paid circuits, LLCs</div>
        </div>
        <div className="edition-cell">
          <div className="edition-cell-val sage">
            {pro.monetizationCounts.nonprofit_salaried}
          </div>
          <div className="edition-cell-label">Nonprofit / Salaried</div>
          <div className="edition-cell-sub">
            + {pro.monetizationCounts.partial_media} partial media ·{" "}
            {pro.monetizationCounts.none_found} none found
          </div>
        </div>
        <div className="edition-cell">
          <div className="edition-cell-val">{pro.filingsPeopleCount}</div>
          <div className="edition-cell-label">Public Filings</div>
          <div className="edition-cell-sub">SEC Form 1-K, IRS 990, state LLCs</div>
        </div>
        <div className="edition-cell">
          <div className="edition-cell-val">{pro.controversiesPeopleCount}</div>
          <div className="edition-cell-label">Controversies</div>
          <div className="edition-cell-sub">
            {pro.legalPeopleCount} with public legal records
          </div>
        </div>
      </div>

      {/* Filter & Sort Bar */}
      <div className="filter-strip">
        <input
          type="search"
          className="filter-input"
          placeholder="Filter 59 principals by name, org..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Filter principals"
        />
        <select
          className="filter-select"
          value={monFilter}
          onChange={(e) => setMonFilter(e.target.value as MonetizationStatus | "all")}
          aria-label="Filter by monetization category"
        >
          <option value="all">All incentives ({data.meta.peopleCount})</option>
          <option value="active_commercial">
            Active commercial ({pro.monetizationCounts.active_commercial})
          </option>
          <option value="nonprofit_salaried">
            Nonprofit salaried ({pro.monetizationCounts.nonprofit_salaried})
          </option>
          <option value="partial_media">
            Partial media ({pro.monetizationCounts.partial_media})
          </option>
          <option value="none_found">
            None found ({pro.monetizationCounts.none_found})
          </option>
        </select>

        <button
          type="button"
          className={`filter-btn ${onlyFilings ? "sage-active" : ""}`}
          onClick={() => setOnlyFilings((v) => !v)}
        >
          Filings ({pro.filingsPeopleCount})
        </button>
        <button
          type="button"
          className={`filter-btn ${onlyControversies ? "active" : ""}`}
          onClick={() => setOnlyControversies((v) => !v)}
        >
          Controversies ({pro.controversiesPeopleCount})
        </button>
        <button
          type="button"
          className={`filter-btn ${onlyLegal ? "active" : ""}`}
          onClick={() => setOnlyLegal((v) => !v)}
        >
          Legal ({pro.legalPeopleCount})
        </button>

        <select
          className="filter-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortKey)}
          aria-label="Sort principals"
        >
          <option value="claims">Sort: Most claims</option>
          <option value="contradicted">Sort: Most contradicted</option>
          <option value="corroborated">Sort: Most corroborated</option>
          <option value="filings">Sort: Public filings</option>
          <option value="name">Sort: Name A–Z</option>
        </select>
      </div>

      <div className="mono" style={{ fontSize: 11, color: "var(--dim)", marginBottom: 8 }}>
        Showing {visible.length} of {filtered.length} matching principals (click any row to inspect
        monetization summary, filings &amp; controversies).
      </div>

      <div className="ledger-wrap">
        <table className="dossier-table">
          <thead>
            <tr>
              <th style={{ width: "30%" }}>Principal</th>
              <th style={{ width: "19%" }}>Incentive Status</th>
              <th style={{ width: "26%" }}>Claims &amp; Verdict Mix</th>
              <th className="r hide-sm" style={{ width: "8%" }}>
                Filings
              </th>
              <th className="r hide-sm" style={{ width: "9%" }}>
                Disputes
              </th>
              <th className="r hide-sm" style={{ width: "8%" }}>
                Legal
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p: PersonDossier) => {
              const isOpen = expandedId === p.personId;
              const meta = MONETIZATION_LABELS[p.monetizationStatus];
              return (
                <Fragment key={p.personId}>
                  <tr
                    className={`clickable ${isOpen ? "expanded-parent" : ""}`}
                    onClick={() => setExpandedId(isOpen ? null : p.personId)}
                  >
                    <td>
                      <span className="cell-primary">
                        {isOpen ? "− " : "+ "}
                        {p.name}
                      </span>
                      <span className="cell-sub">{p.affiliation || "Independent"}</span>
                    </td>
                    <td>
                      <span className={`tag ${meta.tagCls}`}>{meta.label}</span>
                    </td>
                    <td>
                      {p.claimsCount > 0 ? (
                        <div>
                          <div
                            className="mono"
                            style={{
                              fontSize: 10.5,
                              display: "flex",
                              justifyContent: "space-between",
                              marginBottom: 4,
                            }}
                          >
                            <span style={{ color: "var(--ink)" }}>{p.claimsCount} claims</span>
                            <span>
                              <span className="v-corroborated">✓{p.mix.corroborated}</span>{" "}
                              <span className="v-contradicted">✗{p.mix.contradicted}</span>{" "}
                              <span className="v-unverified">?{p.mix.unverified}</span>{" "}
                              <span className="v-unfalsifiable">~{p.mix.unfalsifiable}</span>
                            </span>
                          </div>
                          <VerdictBar mix={p.mix} />
                        </div>
                      ) : (
                        <span style={{ color: "var(--dim)" }}>0 claims tracked</span>
                      )}
                    </td>
                    <td className="r hide-sm">
                      {p.publicFilingsCount > 0 ? (
                        <span style={{ color: "var(--sage)" }}>{p.publicFilingsCount}</span>
                      ) : (
                        "·"
                      )}
                    </td>
                    <td className="r hide-sm">
                      {p.controversiesCount > 0 ? (
                        <span style={{ color: "var(--ochre)" }}>{p.controversiesCount}</span>
                      ) : (
                        "·"
                      )}
                    </td>
                    <td className="r hide-sm">
                      {p.legalCount > 0 ? (
                        <span style={{ color: "var(--brick)" }}>{p.legalCount}</span>
                      ) : (
                        "·"
                      )}
                    </td>
                  </tr>
                  {isOpen && (
                    <tr key={`${p.personId}-exp`} className="expanded-detail">
                      <td colSpan={6}>
                        <div style={{ display: "grid", gap: 14 }}>
                          <p
                            style={{
                              margin: 0,
                              fontFamily: "var(--serif)",
                              fontSize: 14,
                              color: "var(--prose)",
                              lineHeight: 1.62,
                            }}
                          >
                            <strong style={{ color: "var(--ink)" }}>Bio:</strong> {p.summary}
                          </p>
                          {p.monetizationSummary && (
                            <p
                              style={{
                                margin: 0,
                                fontFamily: "var(--serif)",
                                fontSize: 13.5,
                                color: "var(--mid)",
                                lineHeight: 1.6,
                                borderLeft: "2px solid var(--ochre)",
                                paddingLeft: 12,
                              }}
                            >
                              <strong className="mono" style={{ fontSize: 11, color: "var(--ochre)" }}>
                                MONETIZATION ASSESSMENT:{" "}
                              </strong>
                              {p.monetizationSummary}
                            </p>
                          )}

                          {p.publicFilings.length > 0 && (
                            <div>
                              <div
                                className="mono"
                                style={{
                                  fontSize: 10.5,
                                  letterSpacing: "0.14em",
                                  textTransform: "uppercase",
                                  color: "var(--sage)",
                                  marginBottom: 6,
                                }}
                              >
                                Documented Public Filings ({p.publicFilingsCount})
                              </div>
                              <div style={{ display: "grid", gap: 8 }}>
                                {p.publicFilings.map((f, i) => (
                                  <div
                                    key={i}
                                    style={{
                                      background: "#090908",
                                      border: "1px solid var(--rule)",
                                      padding: "9px 12px",
                                    }}
                                  >
                                    <div
                                      className="mono"
                                      style={{
                                        display: "flex",
                                        flexWrap: "wrap",
                                        justifyContent: "space-between",
                                        gap: 8,
                                        fontSize: 11.5,
                                        color: "var(--ink)",
                                      }}
                                    >
                                      <span>
                                        {f.filing} — {f.entity}
                                      </span>
                                      <span style={{ color: "var(--sage)" }}>
                                        {f.amount || f.period}
                                      </span>
                                    </div>
                                    {f.detail && (
                                      <div
                                        className="sans"
                                        style={{
                                          fontSize: 12.5,
                                          color: "var(--mid)",
                                          marginTop: 4,
                                          lineHeight: 1.5,
                                        }}
                                      >
                                        {f.detail}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {p.revenueChannels.length > 0 && (
                            <div className="mono" style={{ fontSize: 11, color: "var(--mid)" }}>
                              <span style={{ color: "var(--dim)", textTransform: "uppercase", letterSpacing: "0.12em" }}>
                                Revenue channels:{" "}
                              </span>
                              {p.revenueChannels
                                .map((c) => `${c.category}: ${c.item}${c.period ? ` (${c.period})` : ""}`)
                                .join(" · ")}
                            </div>
                          )}

                          {(p.controversies.length > 0 || p.legal.length > 0) && (
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                                gap: 14,
                              }}
                            >
                              {p.controversies.length > 0 && (
                                <div>
                                  <div
                                    className="mono"
                                    style={{
                                      fontSize: 10.5,
                                      color: "var(--ochre)",
                                      letterSpacing: "0.12em",
                                      textTransform: "uppercase",
                                      marginBottom: 4,
                                    }}
                                  >
                                    Documented Controversies ({p.controversiesCount})
                                  </div>
                                  {p.controversies.map((c, idx) => (
                                    <div
                                      key={idx}
                                      className="sans"
                                      style={{
                                        fontSize: 12.5,
                                        color: "var(--mid)",
                                        marginBottom: 6,
                                        lineHeight: 1.48,
                                      }}
                                    >
                                      {c.title && (
                                        <strong style={{ color: "var(--ink)" }}>{c.title}: </strong>
                                      )}
                                      {c.summary}
                                    </div>
                                  ))}
                                </div>
                              )}
                              {p.legal.length > 0 && (
                                <div>
                                  <div
                                    className="mono"
                                    style={{
                                      fontSize: 10.5,
                                      color: "var(--brick)",
                                      letterSpacing: "0.12em",
                                      textTransform: "uppercase",
                                      marginBottom: 4,
                                    }}
                                  >
                                    Public Legal Records ({p.legalCount})
                                  </div>
                                  {p.legal.map((l, idx) => (
                                    <div
                                      key={idx}
                                      className="sans"
                                      style={{
                                        fontSize: 12.5,
                                        color: "var(--mid)",
                                        marginBottom: 6,
                                        lineHeight: 1.48,
                                      }}
                                    >
                                      {l.title && (
                                        <strong style={{ color: "var(--ink)" }}>{l.title}: </strong>
                                      )}
                                      {l.summary}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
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

      {filtered.length > 14 && (
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="dispatch-expand-btn"
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll
              ? "Collapse to top 14 principals −"
              : `Show all ${filtered.length} matching principals +`}
          </button>
        </div>
      )}
    </section>
  );
}
