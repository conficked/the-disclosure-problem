import { useMemo, useState } from "react";
import type { MonetizationStatus, PersonItem, TdpDataset } from "../types";
import { MONETIZATION_META } from "../utils";

type SortKey =
  | "name"
  | "monetization"
  | "total"
  | "corroborated"
  | "contradicted"
  | "unverified"
  | "filings"
  | "controversies"
  | "legal";

interface IncentiveMatrixModeProps {
  data: TdpDataset;
  selectedPersonId: string;
  onSelectPerson: (personId: string) => void;
  mobilePane: "queue" | "canvas" | "inspector";
  onMobileSelectInspector: () => void;
}

const MON_RANK: Record<MonetizationStatus, number> = {
  active_commercial: 3,
  nonprofit_salaried: 2,
  partial_media: 1,
  none_found: 0,
};

export function IncentiveMatrixMode({
  data,
  selectedPersonId,
  onSelectPerson,
  mobilePane,
  onMobileSelectInspector,
}: IncentiveMatrixModeProps) {
  const [monFilter, setMonFilter] = useState<MonetizationStatus | "all">("all");
  const [onlyFilings, setOnlyFilings] = useState(false);
  const [onlyControversies, setOnlyControversies] = useState(false);
  const [onlyLegal, setOnlyLegal] = useState(false);
  const [onlyAgeDoc, setOnlyAgeDoc] = useState(false);
  const [onlyWitness, setOnlyWitness] = useState(false);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("total");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const stats = useMemo(() => {
    let activeCommercial = 0;
    let nonprofit = 0;
    let partialMedia = 0;
    let noneFound = 0;
    let publicFilings = 0;
    let controversies = 0;
    let legal = 0;
    let ageDoc = 0;
    let witness = 0;
    for (const p of data.people) {
      if (p.monetization.status === "active_commercial") activeCommercial += 1;
      else if (p.monetization.status === "nonprofit_salaried") nonprofit += 1;
      else if (p.monetization.status === "partial_media") partialMedia += 1;
      else noneFound += 1;
      if (p.monetization.publicFilings.length > 0) publicFilings += 1;
      if (p.controversies.length > 0) controversies += 1;
      if (p.legal.length > 0) legal += 1;
      if (p.in_age_of_disclosure) ageDoc += 1;
      if (p.hearingCount > 0) witness += 1;
    }
    return {
      total: data.people.length,
      activeCommercial,
      nonprofit,
      partialMedia,
      noneFound,
      publicFilings,
      controversies,
      legal,
      ageDoc,
      witness,
    };
  }, [data.people]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data.people.filter((p) => {
      if (monFilter !== "all" && p.monetization.status !== monFilter) return false;
      if (onlyFilings && p.monetization.publicFilings.length === 0) return false;
      if (onlyControversies && p.controversies.length === 0) return false;
      if (onlyLegal && p.legal.length === 0) return false;
      if (onlyAgeDoc && !p.in_age_of_disclosure) return false;
      if (onlyWitness && p.hearingCount === 0) return false;
      if (q) {
        const hay = `${p.name} ${p.affiliation || ""} ${p.roles} ${p.monetization.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const mult = sortDir === "asc" ? 1 : -1;
    const getVal = (p: PersonItem): number | string => {
      switch (sortKey) {
        case "name":
          return p.name.toLowerCase();
        case "monetization":
          return MON_RANK[p.monetization.status];
        case "total":
          return p.claimCounts.total;
        case "corroborated":
          return p.claimCounts.corroborated;
        case "contradicted":
          return p.claimCounts.contradicted;
        case "unverified":
          return p.claimCounts.unverified;
        case "filings":
          return p.monetization.publicFilings.length;
        case "controversies":
          return p.controversies.length;
        case "legal":
          return p.legal.length;
      }
    };

    list.sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (av < bv) return -1 * mult;
      if (av > bv) return 1 * mult;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [
    data.people,
    monFilter,
    onlyFilings,
    onlyControversies,
    onlyLegal,
    onlyAgeDoc,
    onlyWitness,
    search,
    sortKey,
    sortDir,
  ]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  };

  const sortArrow = (key: SortKey) =>
    sortKey === key ? (sortDir === "desc" ? "↓" : "↑") : "·";

  return (
    <>
      {/* LEFT PANE: COHORT TELEMETRY & FILTER RAIL */}
      <aside
        className={`pane pane-left ${mobilePane !== "queue" ? "pane-hidden-mobile" : ""}`}
        aria-label="Incentive matrix cohort filters"
      >
        <div className="pane-left-sticky">
          <div className="pane-head">
            <div className="pane-head-row">
              <span className="eyebrow">
                <span className="eyebrow-n">04</span> INCENTIVE COHORTS
              </span>
              <span className="count-tag">
                {rows.length}/{stats.total}
              </span>
            </div>
          </div>

          <div className="filter-block" style={{ gap: "10px" }}>
            <div className="kpi-grid">
              <div className="kpi-cell">
                <span className="kpi-val" style={{ color: "var(--contra)" }}>
                  {stats.activeCommercial}
                </span>
                <span className="kpi-lbl">ACTIVE COMMERCIAL</span>
              </div>
              <div className="kpi-cell">
                <span className="kpi-val" style={{ color: "var(--sage)" }}>
                  {stats.publicFilings}
                </span>
                <span className="kpi-lbl">PUBLIC FILINGS</span>
              </div>
              <div className="kpi-cell">
                <span className="kpi-val" style={{ color: "var(--amber)" }}>
                  {stats.controversies}
                </span>
                <span className="kpi-lbl">CONTROVERSIES</span>
              </div>
              <div className="kpi-cell">
                <span className="kpi-val">{stats.legal}</span>
                <span className="kpi-lbl">LEGAL RECORDS</span>
              </div>
            </div>

            <input
              type="search"
              className="queue-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter 59 principals, orgs, filings…"
              aria-label="Filter principals"
            />

            <div>
              <div className="assessment-label">MONETIZATION TIER</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                {(
                  [
                    ["all", `All principals (${stats.total})`],
                    ["active_commercial", `Active commercial (${stats.activeCommercial})`],
                    ["nonprofit_salaried", `Nonprofit salaried (${stats.nonprofit})`],
                    ["partial_media", `Partial media (${stats.partialMedia})`],
                    ["none_found", `None found (${stats.noneFound})`],
                  ] as const
                ).map(([key, lbl]) => (
                  <button
                    key={key}
                    type="button"
                    className={`chip ${
                      monFilter === key
                        ? key === "active_commercial"
                          ? "active-contra"
                          : "active"
                        : ""
                    }`}
                    style={{ width: "100%", justifyContent: "space-between" }}
                    onClick={() => setMonFilter(key)}
                  >
                    <span>{lbl}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="assessment-label">DOCUMENTED RECORD FLAGS</div>
              <div className="chip-row">
                <button
                  type="button"
                  className={`chip ${onlyFilings ? "active" : ""}`}
                  onClick={() => setOnlyFilings((v) => !v)}
                >
                  filings ({stats.publicFilings})
                </button>
                <button
                  type="button"
                  className={`chip ${onlyControversies ? "active-amber" : ""}`}
                  onClick={() => setOnlyControversies((v) => !v)}
                >
                  controversies ({stats.controversies})
                </button>
                <button
                  type="button"
                  className={`chip ${onlyLegal ? "active-contra" : ""}`}
                  onClick={() => setOnlyLegal((v) => !v)}
                >
                  legal ({stats.legal})
                </button>
                <button
                  type="button"
                  className={`chip ${onlyAgeDoc ? "active" : ""}`}
                  onClick={() => setOnlyAgeDoc((v) => !v)}
                >
                  Age of Disclosure ({stats.ageDoc})
                </button>
                <button
                  type="button"
                  className={`chip ${onlyWitness ? "active" : ""}`}
                  onClick={() => setOnlyWitness((v) => !v)}
                >
                  hearing witness ({stats.witness})
                </button>
              </div>
            </div>
          </div>

          <div style={{ padding: "10px 12px", fontSize: "10.5px", color: "var(--dim)", lineHeight: 1.5 }}>
            Monetization tiers &amp; filings are extracted verbatim from{" "}
            <code>peopleProfiles.generated.json</code> (IRS Form 990s, corporate registrations, FEC filings,
            book/documentary/subscription ventures). Click any row to inspect their full dossier and claims in
            the right pane.
          </div>
        </div>
      </aside>

      {/* CENTER STAGE: SORTABLE 59-PERSON FORENSIC MATRIX */}
      <main
        className={`pane pane-center ${mobilePane !== "canvas" ? "pane-hidden-mobile" : ""}`}
        aria-label="Incentive and claim verdict forensic matrix"
      >
        <div className="canvas-pad">
          <section className="dossier-header">
            <div className="dossier-top-row">
              <span className="eyebrow">
                <span className="eyebrow-n">MATRIX</span> CLAIMS VS. COMMERCIAL INCENTIVES — ALL {stats.total}{" "}
                TRACKED PRINCIPALS
              </span>
              <span className="dim" style={{ fontSize: "11px" }}>
                Showing {rows.length} of {stats.total} · click any column header to sort
              </span>
            </div>
            <p style={{ margin: 0, fontSize: "12px", color: "var(--stone)", lineHeight: 1.55 }}>
              Cross-tabulates every tracked official, witness, journalist, filmmaker, and lawmaker&apos;s verified
              claim ledger (<code>[✓] [✗] [?] [~]</code>) against researched UAP monetization status, public
              filings (<code>{stats.publicFilings}</code>), documented controversies (
              <code>{stats.controversies}</code>), and public legal records (<code>{stats.legal}</code>).
            </p>
          </section>

          <section className="stage-card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("name")}>
                        Principal {sortArrow("name")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("monetization")}>
                        Monetization {sortArrow("monetization")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("total")}>
                        Clm {sortArrow("total")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("corroborated")}>
                        [✓] {sortArrow("corroborated")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("contradicted")}>
                        [✗] {sortArrow("contradicted")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("unverified")}>
                        [?] {sortArrow("unverified")}
                      </button>
                    </th>
                    <th style={{ minWidth: "90px" }}>Verdict Mix</th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("filings")}>
                        Filings {sortArrow("filings")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("controversies")}>
                        Controv {sortArrow("controversies")}
                      </button>
                    </th>
                    <th>
                      <button type="button" className="sort-btn" onClick={() => toggleSort("legal")}>
                        Legal {sortArrow("legal")}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const isSel = p.person_id === selectedPersonId;
                    const mm = MONETIZATION_META[p.monetization.status];
                    const t = Math.max(p.claimCounts.total, 1);
                    return (
                      <tr
                        key={p.person_id}
                        className={isSel ? "row-selected" : ""}
                        style={{ cursor: "pointer" }}
                        onClick={() => {
                          onSelectPerson(p.person_id);
                          onMobileSelectInspector();
                        }}
                      >
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "160px" }}>
                            {p.portrait ? (
                              <img
                                src={p.portrait}
                                alt={p.name}
                                className="portrait-xs"
                                width={24}
                                height={24}
                              />
                            ) : (
                              <span className="portrait-fallback" style={{ width: 24, height: 24 }}>
                                {p.name
                                  .split(" ")
                                  .map((w) => w[0])
                                  .slice(0, 2)
                                  .join("")}
                              </span>
                            )}
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  color: isSel ? "var(--sage)" : "var(--ink-strong)",
                                  fontWeight: isSel ? 700 : 500,
                                  lineHeight: 1.3,
                                }}
                              >
                                {p.name}
                              </div>
                              <div
                                className="dim"
                                style={{
                                  fontSize: "10px",
                                  maxWidth: "190px",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {p.affiliation || p.roles}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${mm.cls}`}>{mm.short}</span>
                        </td>
                        <td style={{ color: "var(--ink-strong)", fontWeight: 600 }}>{p.claimCounts.total}</td>
                        <td className={p.claimCounts.corroborated > 0 ? "v-corroborated" : "dim"}>
                          {p.claimCounts.corroborated}
                        </td>
                        <td className={p.claimCounts.contradicted > 0 ? "v-contradicted" : "dim"}>
                          {p.claimCounts.contradicted}
                        </td>
                        <td className={p.claimCounts.unverified > 0 ? "v-unverified" : "dim"}>
                          {p.claimCounts.unverified}
                        </td>
                        <td>
                          {p.claimCounts.total > 0 ? (
                            <div className="verdict-bar" style={{ marginTop: "4px" }}>
                              <div
                                className="vb-corrob"
                                style={{ width: `${(p.claimCounts.corroborated / t) * 100}%` }}
                              />
                              <div
                                className="vb-contra"
                                style={{ width: `${(p.claimCounts.contradicted / t) * 100}%` }}
                              />
                              <div
                                className="vb-unverif"
                                style={{ width: `${(p.claimCounts.unverified / t) * 100}%` }}
                              />
                              <div
                                className="vb-unfals"
                                style={{ width: `${(p.claimCounts.unfalsifiable / t) * 100}%` }}
                              />
                            </div>
                          ) : (
                            <span className="dim">0 claims</span>
                          )}
                        </td>
                        <td className={p.monetization.publicFilings.length > 0 ? "v-corroborated" : "dim"}>
                          {p.monetization.publicFilings.length || "—"}
                        </td>
                        <td className={p.controversies.length > 0 ? "v-unverified" : "dim"}>
                          {p.controversies.length || "—"}
                        </td>
                        <td className={p.legal.length > 0 ? "v-contradicted" : "dim"}>
                          {p.legal.length || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
