import { useEffect, useState } from "react";
import rawData from "./data/tdpData.json";
import type { RoomId, StratumId, TdpData, VerdictKey } from "./types";
import { FrontispieceRoom } from "./components/FrontispieceRoom";
import { PhainomenaRoom } from "./components/PhainomenaRoom";
import { TestimoniaRoom, type TestimoniaSubTab } from "./components/TestimoniaRoom";
import { ArchivaRoom } from "./components/ArchivaRoom";
import { QuickSearchModal, type SearchHit } from "./components/QuickSearchModal";
import { formatCount, shortSha } from "./utils";

const DATA = rawData as unknown as TdpData;

const ROOMS: { id: RoomId; numeral: string; label: string; greek: string }[] = [
  { id: "frontispiece", numeral: "I", label: "Frontispiece", greek: "Προλεγόμενα" },
  { id: "phainomena", numeral: "II", label: "Phainomena", greek: "Cases & Physics" },
  { id: "testimonia", numeral: "III", label: "Testimonia", greek: "People & Claims" },
  { id: "archiva", numeral: "IV", label: "Archiva", greek: "Vault & Scholia" },
];

function parseInitialRoom(): RoomId {
  const hash = window.location.hash.replace(/^#/, "").toLowerCase();
  if (hash === "phainomena" || hash === "testimonia" || hash === "archiva" || hash === "frontispiece") {
    return hash;
  }
  return "frontispiece";
}

export function App() {
  const [room, setRoom] = useState<RoomId>(parseInitialRoom);
  const [searchOpen, setSearchOpen] = useState(false);

  // Room II state
  const [selectedBreakdownId, setSelectedBreakdownId] = useState<string>("gofast-geometry");
  const [selectedCaseId, setSelectedCaseId] = useState<string>("gofast-2015");

  // Room III state
  const [testimoniaTab, setTestimoniaTab] = useState<TestimoniaSubTab>("prosopography");
  const [selectedPersonId, setSelectedPersonId] = useState<string>(DATA.people[0]?.personId ?? "luis-elizondo");
  const [verdictFilter, setVerdictFilter] = useState<VerdictKey | "all">("all");

  // Room IV state
  const [selectedStratum, setSelectedStratum] = useState<StratumId | "all">("modern_us");
  const [selectedRecordSlug, setSelectedRecordSlug] = useState<string>("nara-uap-d001");

  const goRoom = (next: RoomId) => {
    setRoom(next);
    window.history.replaceState(null, "", `#${next}`);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  useEffect(() => {
    const onHash = () => setRoom(parseInitialRoom());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (
        e.key === "/" &&
        !searchOpen &&
        !(document.activeElement instanceof HTMLInputElement) &&
        !(document.activeElement instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen]);

  const handleOpenBreakdown = (breakdownId: string) => {
    setSelectedBreakdownId(breakdownId);
    const b = DATA.breakdowns.find((x) => x.id === breakdownId);
    if (b) setSelectedCaseId(b.case);
    goRoom("phainomena");
  };

  const handleOpenPerson = (personId: string) => {
    setSelectedPersonId(personId);
    setTestimoniaTab("prosopography");
    goRoom("testimonia");
  };

  const handleOpenClaimsWithVerdict = (verdict: VerdictKey) => {
    setVerdictFilter(verdict);
    setTestimoniaTab("claims");
    goRoom("testimonia");
  };

  const handleOpenRecord = (slug: string) => {
    const found = DATA.specimenRecords.find((r) => r.slug === slug);
    if (found) {
      setSelectedRecordSlug(found.slug);
      setSelectedStratum("all");
    }
    goRoom("archiva");
  };

  const handleOpenScholium = () => {
    setSelectedRecordSlug("nara-uap-d001");
    setSelectedStratum("all");
    goRoom("archiva");
    setTimeout(() => {
      document.getElementById("scholia-folio")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  };

  const handleOpenArchivaStratum = (stratum: StratumId) => {
    setSelectedStratum(stratum);
    const first = DATA.specimenRecords.find((r) => r.stratum === stratum);
    if (first) setSelectedRecordSlug(first.slug);
    goRoom("archiva");
  };

  const handleSearchPick = (hit: SearchHit) => {
    if (hit.kind === "breakdown") {
      handleOpenBreakdown(hit.id);
    } else if (hit.kind === "case") {
      setSelectedCaseId(hit.id);
      const c = DATA.cases.find((x) => x.id === hit.id);
      if (c?.breakdownId) setSelectedBreakdownId(c.breakdownId);
      goRoom("phainomena");
    } else if (hit.kind === "person") {
      handleOpenPerson(hit.id);
    } else if (hit.kind === "claim") {
      setSelectedPersonId(hit.personId);
      setTestimoniaTab("claims");
      setVerdictFilter("all");
      goRoom("testimonia");
    } else if (hit.kind === "hearing") {
      setTestimoniaTab("hearings");
      goRoom("testimonia");
    } else if (hit.kind === "record") {
      handleOpenRecord(hit.slug);
    }
  };

  return (
    <div className="sch-shell">
      {/* MASTHEAD */}
      <header className="masthead">
        <div className="masthead-inner">
          <div className="masthead-top">
            <button type="button" className="brand-mark" onClick={() => goRoom("frontispiece")}>
              <span className="brand-sigil" aria-hidden="true">◈</span>
              <span className="brand-titles">
                <span className="brand-name">The Disclosure Problem</span>
                <span className="brand-sub mono">CABINET OF PRIMARY SPECIMENS · ARCHIVAL EDITION</span>
              </span>
            </button>

            <button
              type="button"
              className="omnibox-trigger mono"
              onClick={() => setSearchOpen(true)}
              aria-label="Open quick index search"
            >
              <span className="verdigris-text">›</span>
              <span className="omnibox-placeholder">Search {formatCount(DATA.meta.totalRecords)} records, 392 claims, 59 people…</span>
              <kbd className="omnibox-kbd">⌘K</kbd>
            </button>
          </div>

          <nav className="room-nav" aria-label="Archive rooms">
            {ROOMS.map((r) => {
              const isActive = room === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  className={`room-nav-btn ${isActive ? "active" : ""}`}
                  onClick={() => goRoom(r.id)}
                >
                  <span className="room-numeral mono">{r.numeral}.</span>
                  <span className="room-label">{r.label}</span>
                  <span className="room-greek mono">{r.greek}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* ACTIVE ROOM */}
      <main className="main-canvas">
        {room === "frontispiece" && (
          <FrontispieceRoom
            data={DATA}
            onNavigate={goRoom}
            onOpenBreakdown={handleOpenBreakdown}
            onOpenClaimsWithVerdict={handleOpenClaimsWithVerdict}
            onOpenPerson={handleOpenPerson}
            onOpenScholium={handleOpenScholium}
            onOpenArchivaStratum={handleOpenArchivaStratum}
          />
        )}

        {room === "phainomena" && (
          <PhainomenaRoom
            data={DATA}
            selectedBreakdownId={selectedBreakdownId}
            onSelectBreakdown={setSelectedBreakdownId}
            selectedCaseId={selectedCaseId}
            onSelectCase={setSelectedCaseId}
            onOpenRecordInArchiva={handleOpenRecord}
            onOpenPersonInTestimonia={handleOpenPerson}
            onOpenHearingsInTestimonia={() => {
              setTestimoniaTab("hearings");
              goRoom("testimonia");
            }}
          />
        )}

        {room === "testimonia" && (
          <TestimoniaRoom
            data={DATA}
            activeSubTab={testimoniaTab}
            onChangeSubTab={setTestimoniaTab}
            selectedPersonId={selectedPersonId}
            onSelectPerson={setSelectedPersonId}
            verdictFilter={verdictFilter}
            onChangeVerdictFilter={setVerdictFilter}
            onOpenRecordInArchiva={handleOpenRecord}
          />
        )}

        {room === "archiva" && (
          <ArchivaRoom
            data={DATA}
            selectedStratum={selectedStratum}
            onSelectStratum={setSelectedStratum}
            selectedRecordSlug={selectedRecordSlug}
            onSelectRecordSlug={setSelectedRecordSlug}
          />
        )}
      </main>

      {/* COLOPHON FOOTER */}
      <footer className="colophon">
        <div className="colophon-inner">
          <div>
            <div className="colophon-title">Colophon · The Disclosure Problem (Concept I: Dark Utopian Scholastic Archive)</div>
            <p className="colophon-note">
              All counts, claims, portraits, monetization filings, physics error bars, and record checksums are extracted
              read-only from <span className="mono">data/uap.db</span> (<span className="mono">{shortSha(DATA.meta.sourceDbSha256, 12)}</span>)
              and <span className="mono">site/data/site/*</span>. Latest PURSUE tranche date:{" "}
              <span className="mono">{DATA.meta.latestReleaseDate}</span>.
            </p>
          </div>
          <div className="colophon-meta mono">
            <span>{formatCount(DATA.meta.totalRecords)} RECORDS</span>
            <span>·</span>
            <span>{DATA.meta.totalClaims} CLAIMS</span>
            <span>·</span>
            <span>{DATA.meta.totalPeople} DOSSIERS</span>
            <span>·</span>
            <span>{DATA.breakdowns.length} PHYSICS PLATES</span>
          </div>
        </div>
      </footer>

      <QuickSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        data={DATA}
        onPick={handleSearchPick}
      />
    </div>
  );
}
