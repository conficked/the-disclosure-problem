import { useEffect, useState } from "react";
import rawData from "./data/tdpData.json";
import type { TdpData } from "./types";
import { ChapterClaims } from "./components/ChapterClaims";
import { ChapterPhysics } from "./components/ChapterPhysics";
import { ChapterPrincipals } from "./components/ChapterPrincipals";
import { ChapterRecords } from "./components/ChapterRecords";
import { ChapterDispatches } from "./components/ChapterDispatches";
import { ChapterProtocol, type ProtocolTab } from "./components/ChapterProtocol";
import { AppendixDrawer } from "./components/AppendixDrawer";

const data = rawData as unknown as TdpData;

const TOC_ITEMS = [
  { id: "masthead", roman: "00", label: "Masthead & Thesis" },
  { id: "chapter-1", roman: "I.", label: "State of the Claims" },
  { id: "chapter-2", roman: "II.", label: "Sensor Physics" },
  { id: "chapter-3", roman: "III.", label: "Principals & Incentives" },
  { id: "chapter-4", roman: "IV.", label: "Inside 16,555 Records" },
  { id: "chapter-5", roman: "V.", label: "Periodic Dispatches" },
  { id: "chapter-6", roman: "VI.", label: "Protocol & Agent Hub" },
];

export function App() {
  const [activeSection, setActiveSection] = useState("masthead");
  const [protocolTab, setProtocolTab] = useState<ProtocolTab>("api");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSlug, setDrawerSlug] = useState<string | null>(null);
  const [drawerQuery, setDrawerQuery] = useState("");

  useEffect(() => {
    const updateActive = () => {
      let current = TOC_ITEMS[0].id;
      for (const item of TOC_ITEMS) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top <= 160) {
          current = item.id;
        }
      }
      setActiveSection(current);
    };
    updateActive();
    window.addEventListener("scroll", updateActive, { passive: true });
    return () => window.removeEventListener("scroll", updateActive);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setDrawerSlug(null);
        setDrawerOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleInspectRecord = (slug: string) => {
    const exists = data.appendixRecords.some((r) => r.slug === slug);
    if (exists) {
      setDrawerSlug(slug);
      setDrawerQuery("");
    } else {
      setDrawerSlug(null);
      setDrawerQuery(slug);
    }
    setDrawerOpen(true);
  };

  const handleOpenAppendix = (initialQuery = "") => {
    setDrawerSlug(null);
    setDrawerQuery(initialQuery);
    setDrawerOpen(true);
  };

  const jumpToProtocol = (tab: ProtocolTab) => {
    setProtocolTab(tab);
    const el = document.getElementById("chapter-6");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const shortSha = (data.meta.sourceDbSha256 || "").slice(0, 8);
  const builtDay = (data.meta.builtAt || "2026-12-29").slice(0, 10);

  return (
    <div>
      {/* Running Civic-Print Top Bar */}
      <header className="folio-topbar">
        <div className="folio-topbar-inner">
          <div className="folio-topbar-left">
            <span className="folio-brand">THE DISCLOSURE PROBLEM</span>
            <span className="folio-dot">/</span>
            <span>CIVIC OVERSIGHT MONOGRAPH</span>
            <span className="folio-dot">/</span>
            <span>CONCEPT 03: LIVING DOSSIER</span>
          </div>
          <div className="folio-topbar-right">
            <span>
              <span className="folio-live-dot" />
              LIVE CORPUS BUILD {builtDay}
            </span>
            <span className="folio-dot">·</span>
            <span>DB SHA {shortSha}</span>
            <span className="folio-dot">·</span>
            <span>CC0-1.0</span>
          </div>
        </div>
      </header>

      {/* Mobile Sticky Chapter Strip */}
      <nav className="mobile-toc-bar" aria-label="Chapter index">
        {TOC_ITEMS.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={activeSection === item.id ? "active" : ""}
          >
            {item.roman} {item.label.split(" ")[0]}
          </a>
        ))}
        <button
          type="button"
          className="filter-btn"
          style={{ whiteSpace: "nowrap", marginLeft: "auto" }}
          onClick={() => handleOpenAppendix("")}
        >
          Appendix ⌕
        </button>
      </nav>

      <div className="dossier-shell">
        {/* Sticky Left Folio & Chapter Index Rail */}
        <aside className="folio-rail" aria-label="Monograph table of contents">
          <div className="rail-stamp">
            <div className="rail-stamp-k">LIVING EDITION</div>
            <div className="rail-stamp-v">
              PURSUE T0{data.meta.latestTranche} · {data.meta.latestReleaseDate}
            </div>
          </div>

          <div className="rail-toc-title">Chapter Index</div>
          <ul className="rail-toc">
            {TOC_ITEMS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={activeSection === item.id ? "active" : ""}
                >
                  <span className="rom">{item.roman}</span>
                  <span>{item.label}</span>
                </a>
              </li>
            ))}
          </ul>

          <div className="rail-actions">
            <button
              type="button"
              className="rail-btn"
              onClick={() => handleOpenAppendix("")}
            >
              <span>Lookup Appendix</span>
              <span className="rail-btn-tag">⌘K</span>
            </button>
            <button
              type="button"
              className="rail-btn"
              onClick={() => jumpToProtocol("mcp")}
            >
              <span>Wire Agent (MCP)</span>
              <span className="rail-btn-tag">7 tools</span>
            </button>
          </div>

          <div className="rail-digest">
            <div>
              <b>{data.meta.recordsCount.toLocaleString()}</b> official records
            </div>
            <div>
              <b>{data.meta.hostedMediaGb} GB</b> hosted on R2
            </div>
            <div>
              <b>{data.meta.claimsCount}</b> claims ·{" "}
              <b style={{ color: "var(--sage)" }}>
                {data.claimsSummary.verdictCounts.corroborated}
              </b>{" "}
              corroborated
            </div>
            <div>
              <b>{data.meta.peopleCount}</b> principals · <b>{data.meta.breakdownsCount}</b>{" "}
              physics plates
            </div>
          </div>
        </aside>

        {/* Primary Single-Page Living Monograph */}
        <main className="monograph">
          {/* Masthead & Living Edition Stamp */}
          <section id="masthead" className="masthead">
            <div className="masthead-meta">
              <span>
                EDITION STAMP: <span className="stamp-sage">LIVE DATABASE-BACKED MONOGRAPH</span>
              </span>
              <span>
                READ IN ~4 MINUTES · SUBSCRIBE TO DISPATCHES · OR QUERY HEADLESSLY
              </span>
            </div>

            <div className="masthead-subtitle">
              THE DISCLOSURE PROBLEM — AN INDEPENDENT EVIDENCE AUDIT
            </div>

            <h1>What the Public UAP Record Actually Proves</h1>

            <p className="masthead-thesis">
              Instead of a ten-tab archive website, this living monograph distills{" "}
              <strong>{data.meta.recordsCount.toLocaleString()} official government records</strong>{" "}
              ({data.meta.hostedMediaGb} GB hosted with SHA-256 provenance),{" "}
              <strong>{data.meta.claimsCount} sourced public claims</strong>,{" "}
              <strong>{data.meta.peopleCount} researched biographical &amp; incentive dossiers</strong>
              , and <strong>{data.meta.breakdownsCount} reproducible sensor-physics analyses</strong>{" "}
              into one verifiable civic-oversight report. Every figure below is computed directly
              from the repository database; every claim can be audited inline or consumed without a
              browser via RSS, JSON API, <span className="mono">llms.txt</span>, or MCP.
            </p>

            {/* Ruled Live Corpus Stats Ledger */}
            <div className="edition-ledger">
              <div className="edition-cell">
                <div className="edition-cell-val">
                  {data.meta.recordsCount.toLocaleString()}
                </div>
                <div className="edition-cell-label">Official Records</div>
                <div className="edition-cell-sub">
                  {data.meta.releasesCount} PURSUE tranches + {data.meta.collectionsCount}{" "}
                  collections
                </div>
              </div>
              <div className="edition-cell">
                <div className="edition-cell-val">{data.meta.hostedMediaGb} GB</div>
                <div className="edition-cell-label">R2 Archive</div>
                <div className="edition-cell-sub">
                  {data.meta.hostedMediaCount.toLocaleString()} hosted ·{" "}
                  {(data.meta.mediaPagesCount / 1000).toFixed(1)}k page hashes
                </div>
              </div>
              <div className="edition-cell">
                <div className="edition-cell-val sage">
                  {data.claimsSummary.verdictCounts.corroborated} / {data.meta.claimsCount}
                </div>
                <div className="edition-cell-label">Corroborated Claims</div>
                <div className="edition-cell-sub">
                  {((data.claimsSummary.verdictCounts.corroborated / data.meta.claimsCount) * 100).toFixed(1)}
                  % verified · {data.meta.claimEvidenceCount} evidence rows
                </div>
              </div>
              <div className="edition-cell">
                <div className="edition-cell-val">{data.meta.peopleCount}</div>
                <div className="edition-cell-label">Tracked Principals</div>
                <div className="edition-cell-sub">
                  {data.prosopography.monetizationCounts.active_commercial} commercial ·{" "}
                  {data.prosopography.filingsPeopleCount} public filings
                </div>
              </div>
              <div className="edition-cell">
                <div className="edition-cell-val">
                  {data.meta.casesCount} / {data.meta.breakdownsCount}
                </div>
                <div className="edition-cell-label">Cases &amp; Physics</div>
                <div className="edition-cell-sub">
                  1 fits mundane · 2 not enough data
                </div>
              </div>
            </div>

            {/* Skip the Browser Direct Protocol Strip */}
            <div className="skip-browser-strip">
              <span className="skip-browser-label">Skip the browser →</span>
              <button
                type="button"
                className="protocol-pill"
                onClick={() => jumpToProtocol("rss")}
              >
                <span className="pill-k">RSS</span> /rss.xml
              </button>
              <button
                type="button"
                className="protocol-pill"
                onClick={() => jumpToProtocol("api")}
              >
                <span className="pill-k">JSON API</span> /api/v1
              </button>
              <button
                type="button"
                className="protocol-pill"
                onClick={() => jumpToProtocol("llms")}
              >
                <span className="pill-k">LLM</span> /llms.txt
              </button>
              <button
                type="button"
                className="protocol-pill"
                onClick={() => jumpToProtocol("mcp")}
              >
                <span className="pill-k">MCP</span> 7 tools
              </button>
              <span className="skip-browser-note">No key · CC0-1.0</span>
            </div>
          </section>

          {/* Chapters I through VI */}
          <ChapterClaims data={data} onInspectRecord={handleInspectRecord} />
          <ChapterPhysics data={data} onInspectRecord={handleInspectRecord} />
          <ChapterPrincipals data={data} />
          <ChapterRecords
            data={data}
            onInspectRecord={handleInspectRecord}
            onOpenFullAppendix={handleOpenAppendix}
          />
          <ChapterDispatches
            data={data}
            onInspectRecord={handleInspectRecord}
            onJumpProtocol={jumpToProtocol}
          />
          <ChapterProtocol
            data={data}
            activeTab={protocolTab}
            onTabChange={setProtocolTab}
          />

          {/* Colophon */}
          <footer className="colophon">
            <div>
              <strong style={{ color: "var(--ink)" }}>THE DISCLOSURE PROBLEM</strong> — Concept 3:
              Living Investigative Monograph, Periodic Dispatches &amp; Open Protocol Hub.
            </div>
            <div>
              100% repo-verified data · source DB SHA <code>{shortSha}</code> ·{" "}
              <a href="https://thedisclosureproblem.com">thedisclosureproblem.com</a> · CC0-1.0
            </div>
          </footer>
        </main>
      </div>

      {/* Slide-over Evidentiary Lookup Appendix Drawer */}
      <AppendixDrawer
        data={data}
        isOpen={drawerOpen}
        selectedSlug={drawerSlug}
        initialQuery={drawerQuery}
        onSelectSlug={setDrawerSlug}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}

export default App;
