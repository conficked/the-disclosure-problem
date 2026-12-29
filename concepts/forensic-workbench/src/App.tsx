import { useCallback, useEffect, useMemo, useState } from "react";
import rawData from "./data/tdpData.json";
import type { PersonItem, RecordItem, TdpDataset, WorkspaceMode } from "./types";
import { CommandPalette, type PaletteSelection } from "./components/CommandPalette";
import { ClaimAuditMode } from "./components/ClaimAuditMode";
import { CasePhysicsLabMode } from "./components/CasePhysicsLabMode";
import { DocumentOcrMode } from "./components/DocumentOcrMode";
import { IncentiveMatrixMode } from "./components/IncentiveMatrixMode";
import { ProvenanceInspector } from "./components/ProvenanceInspector";
import { formatBytes, formatNum } from "./utils";

const dataset = rawData as unknown as TdpDataset;

function readInitialParams() {
  const params = new URLSearchParams(window.location.search);
  const m = params.get("mode");
  const mode: WorkspaceMode =
    m === "cases" || m === "documents" || m === "incentives" || m === "claims" ? m : "claims";
  return {
    mode,
    claimId: params.get("claim") || dataset.claims[0].claim_id,
    caseId: params.get("case") || "gofast-2015",
    recordSlug: params.get("record") || "nara-uap-d001",
    personId: params.get("person") || "luis-elizondo",
  };
}

export function App() {
  const init = useMemo(() => readInitialParams(), []);
  const [mode, setMode] = useState<WorkspaceMode>(init.mode);
  const [selectedClaimId, setSelectedClaimId] = useState<string>(init.claimId);
  const [selectedCaseId, setSelectedCaseId] = useState<string>(init.caseId);
  const [selectedRecordSlug, setSelectedRecordSlug] = useState<string>(init.recordSlug);
  const [selectedPersonId, setSelectedPersonId] = useState<string>(init.personId);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<"queue" | "canvas" | "inspector">("canvas");

  const recordMap = useMemo(() => {
    const m = new Map<string, RecordItem>();
    for (const r of dataset.records) m.set(r.slug, r);
    return m;
  }, []);

  const personMap = useMemo(() => {
    const m = new Map<string, PersonItem>();
    for (const p of dataset.people) m.set(p.person_id, p);
    return m;
  }, []);

  // Global Cmd+K / Ctrl+K / "/" shortcut for omni-search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (
        e.key === "/" &&
        !paletteOpen &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paletteOpen]);

  const handleOpenRecord = useCallback(
    (slug: string) => {
      if (recordMap.has(slug)) {
        setSelectedRecordSlug(slug);
      }
      setMode("documents");
      setMobilePane("canvas");
    },
    [recordMap]
  );

  const handleOpenClaim = useCallback((claimId: string) => {
    setSelectedClaimId(claimId);
    setMode("claims");
    setMobilePane("canvas");
  }, []);

  const handleOpenBreakdown = useCallback((breakdownId: string) => {
    const bd = dataset.breakdowns.find((b) => b.id === breakdownId);
    if (bd) setSelectedCaseId(bd.case);
    setMode("cases");
    setMobilePane("canvas");
  }, []);

  const handleOpenCase = useCallback((caseId: string) => {
    setSelectedCaseId(caseId);
    setMode("cases");
    setMobilePane("canvas");
  }, []);

  const handleOpenPerson = useCallback((personId: string) => {
    setSelectedPersonId(personId);
    setMode("incentives");
    setMobilePane("inspector");
  }, []);

  const handlePaletteSelect = useCallback((sel: PaletteSelection) => {
    if (sel.claimId) setSelectedClaimId(sel.claimId);
    if (sel.caseId) setSelectedCaseId(sel.caseId);
    if (sel.breakdownId) {
      const bd = dataset.breakdowns.find((b) => b.id === sel.breakdownId);
      if (bd) setSelectedCaseId(bd.case);
    }
    if (sel.recordSlug) setSelectedRecordSlug(sel.recordSlug);
    if (sel.personId) setSelectedPersonId(sel.personId);
    setMode(sel.mode);
    setMobilePane(sel.mode === "incentives" && sel.personId ? "inspector" : "canvas");
  }, []);

  const selectedClaim = useMemo(
    () => dataset.claims.find((c) => c.claim_id === selectedClaimId) || dataset.claims[0],
    [selectedClaimId]
  );
  const selectedCase = useMemo(
    () => dataset.cases.find((c) => c.id === selectedCaseId) || dataset.cases[1] || dataset.cases[0],
    [selectedCaseId]
  );
  const selectedBreakdown = useMemo(
    () => dataset.breakdowns.find((b) => b.case === selectedCase.id) || null,
    [selectedCase.id]
  );
  const selectedRecord = useMemo(
    () => recordMap.get(selectedRecordSlug) || dataset.records[0],
    [recordMap, selectedRecordSlug]
  );
  const selectedPerson = useMemo(
    () => personMap.get(selectedPersonId) || dataset.people[0],
    [personMap, selectedPersonId]
  );

  const modes: Array<{ id: WorkspaceMode; code: string; label: string }> = [
    { id: "claims", code: "01", label: "Claim Audit" },
    { id: "cases", code: "02", label: "Case & Physics Lab" },
    { id: "documents", code: "03", label: "Document & OCR Table" },
    { id: "incentives", code: "04", label: "Incentive Matrix" },
  ];

  const queueLabel =
    mode === "claims"
      ? `Queue (${dataset.claims.length})`
      : mode === "cases"
        ? `Cases (${dataset.cases.length})`
        : mode === "documents"
          ? `Vault (${dataset.records.length})`
          : `Filters (${dataset.people.length})`;

  return (
    <div>
      {/* TOP INSTRUMENT BAR */}
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true" />
          <span className="brand-title">THE DISCLOSURE PROBLEM</span>
          <span className="brand-sub">// WORKBENCH</span>
        </div>

        <nav className="mode-nav" aria-label="Workbench workspace modes">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mode-btn ${mode === m.id ? "active" : ""}`}
              aria-current={mode === m.id ? "page" : undefined}
              onClick={() => {
                setMode(m.id);
                setMobilePane("canvas");
              }}
            >
              <span className="mode-code">{m.code}</span>
              <span>{m.label}</span>
            </button>
          ))}
        </nav>

        <div className="topbar-right">
          <span className="corpus-telemetry" title="Exact derived totals from site.db">
            <strong>{formatNum(dataset.meta.counts.records)}</strong> REC ·{" "}
            <strong>{dataset.meta.counts.claims}</strong> CLM ·{" "}
            <strong>{formatBytes(dataset.meta.counts.hostedMediaBytes)}</strong>
          </span>
          <button
            type="button"
            className="cmd-trigger"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open omni-search command palette"
          >
            <span className="cmd-trigger-left">
              <span className="cmd-prompt">&gt;</span>
              <span>Omni-search…</span>
            </span>
            <span className="kbd">⌘K</span>
          </button>
        </div>
      </header>

      {/* MOBILE 3-PANE SWITCHER */}
      <div className="mobile-pane-bar" role="tablist" aria-label="Mobile workbench panes">
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "queue"}
          className={`mobile-pane-btn ${mobilePane === "queue" ? "active" : ""}`}
          onClick={() => setMobilePane("queue")}
        >
          {queueLabel}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "canvas"}
          className={`mobile-pane-btn ${mobilePane === "canvas" ? "active" : ""}`}
          onClick={() => setMobilePane("canvas")}
        >
          Evidence Canvas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === "inspector"}
          className={`mobile-pane-btn ${mobilePane === "inspector" ? "active" : ""}`}
          onClick={() => setMobilePane("inspector")}
        >
          Provenance
        </button>
      </div>

      {/* 3-PANE WORKBENCH SHELL */}
      <div className="workbench-grid">
        {mode === "claims" && (
          <ClaimAuditMode
            data={dataset}
            selectedClaimId={selectedClaim.claim_id}
            onSelectClaim={setSelectedClaimId}
            onOpenRecord={handleOpenRecord}
            onOpenBreakdown={handleOpenBreakdown}
            onOpenPerson={handleOpenPerson}
            recordMap={recordMap}
            personMap={personMap}
            mobilePane={mobilePane}
            onMobileSelectCanvas={() => setMobilePane("canvas")}
          />
        )}

        {mode === "cases" && (
          <CasePhysicsLabMode
            data={dataset}
            selectedCaseId={selectedCase.id}
            onSelectCase={setSelectedCaseId}
            onOpenRecord={handleOpenRecord}
            onOpenClaim={handleOpenClaim}
            recordMap={recordMap}
            mobilePane={mobilePane}
            onMobileSelectCanvas={() => setMobilePane("canvas")}
          />
        )}

        {mode === "documents" && (
          <DocumentOcrMode
            data={dataset}
            selectedRecordSlug={selectedRecord.slug}
            onSelectRecord={setSelectedRecordSlug}
            mobilePane={mobilePane}
            onMobileSelectCanvas={() => setMobilePane("canvas")}
          />
        )}

        {mode === "incentives" && (
          <IncentiveMatrixMode
            data={dataset}
            selectedPersonId={selectedPerson.person_id}
            onSelectPerson={setSelectedPersonId}
            mobilePane={mobilePane}
            onMobileSelectInspector={() => setMobilePane("inspector")}
          />
        )}

        <ProvenanceInspector
          mode={mode}
          data={dataset}
          selectedClaim={selectedClaim}
          selectedCase={selectedCase}
          selectedBreakdown={selectedBreakdown}
          selectedRecord={selectedRecord}
          selectedPerson={selectedPerson}
          recordMap={recordMap}
          onOpenClaim={handleOpenClaim}
          onOpenRecord={handleOpenRecord}
          onOpenPerson={handleOpenPerson}
          onOpenCase={handleOpenCase}
          mobilePane={mobilePane}
        />
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        data={dataset}
        onSelect={handlePaletteSelect}
      />
    </div>
  );
}
