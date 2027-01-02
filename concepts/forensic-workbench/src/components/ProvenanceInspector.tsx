import { useEffect, useMemo, useState } from "react";
import type {
  BreakdownItem,
  CaseItem,
  ClaimItem,
  PersonItem,
  RecordItem,
  TdpDataset,
  WorkspaceMode,
} from "../types";
import {
  MONETIZATION_META,
  VERDICT_META,
  dateHygieneDesc,
  formatBytes,
  shortHash,
} from "../utils";

interface ProvenanceInspectorProps {
  mode: WorkspaceMode;
  data: TdpDataset;
  selectedClaim: ClaimItem;
  selectedCase: CaseItem;
  selectedBreakdown: BreakdownItem | null;
  selectedRecord: RecordItem;
  selectedPerson: PersonItem;
  recordMap: Map<string, RecordItem>;
  onOpenClaim: (claimId: string) => void;
  onOpenRecord: (slug: string) => void;
  onOpenPerson: (personId: string) => void;
  onOpenCase: (caseId: string) => void;
  mobilePane: "queue" | "canvas" | "inspector";
}

export function ProvenanceInspector({
  mode,
  data,
  selectedClaim,
  selectedCase,
  selectedBreakdown,
  selectedRecord,
  selectedPerson,
  recordMap,
  onOpenClaim,
  onOpenRecord,
  onOpenPerson,
  onOpenCase,
  mobilePane,
}: ProvenanceInspectorProps) {
  const [citeFmt, setCiteFmt] = useState<"archival" | "markdown">("archival");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [mode, selectedClaim.claim_id, selectedCase.id, selectedRecord.slug, selectedPerson.person_id, citeFmt]);

  // Determine primary record for cryptographic provenance block
  const anchorRecord: RecordItem | null = useMemo(() => {
    if (mode === "documents") return selectedRecord;
    if (mode === "claims") {
      const slug = selectedClaim.record_slugs[0];
      return slug ? recordMap.get(slug) || null : null;
    }
    if (mode === "cases") {
      const slug = selectedCase.records[0];
      return slug ? recordMap.get(slug) || null : null;
    }
    return null;
  }, [mode, selectedRecord, selectedClaim, selectedCase, recordMap]);

  // Build formatted citation string for current workbench focus
  const citationText = useMemo(() => {
    const base = data.meta.siteUrl;
    if (mode === "claims") {
      const vm = VERDICT_META[selectedClaim.verification_status];
      const sha = anchorRecord?.media?.sha256 ? ` · SHA-256 ${anchorRecord.media.sha256.slice(0, 16)}` : "";
      if (citeFmt === "markdown") {
        return `[${selectedClaim.person_name} (${selectedClaim.claim_date || "undated"}) — ${vm.glyph} ${vm.label}](${base}/claims/${selectedClaim.claim_id})`;
      }
      return `The Disclosure Problem, Claim ${selectedClaim.claim_id}: ${selectedClaim.person_name} (${selectedClaim.claim_date || "undated"}, ${selectedClaim.venue}), status ${vm.glyph} ${vm.label}. ${base}/claims/${selectedClaim.claim_id}${sha}`;
    }
    if (mode === "cases") {
      const url = selectedBreakdown
        ? `${base}/breakdowns/${selectedBreakdown.id}`
        : `${base}/cases/${selectedCase.id}`;
      if (citeFmt === "markdown") {
        return `[${selectedBreakdown ? selectedBreakdown.title : selectedCase.title}](${url})`;
      }
      return `The Disclosure Problem, ${selectedBreakdown ? `Physics Breakdown ${selectedBreakdown.id} (${selectedBreakdown.script})` : `Case ${selectedCase.id}`}: ${selectedCase.title} (${selectedCase.date || "undated"}). ${url}`;
    }
    if (mode === "documents") {
      const sha = selectedRecord.media?.sha256 ? `SHA-256 ${selectedRecord.media.sha256}` : "catalogue-only";
      if (citeFmt === "markdown") {
        return `[${selectedRecord.record_key || selectedRecord.slug}: ${selectedRecord.title}](${base}/records/${selectedRecord.slug}) (${shortHash(selectedRecord.media?.sha256, 12)})`;
      }
      return `The Disclosure Problem, Record ${selectedRecord.slug} (${selectedRecord.agency || "Archive"}, ${selectedRecord.incident_date || "undated"}, date:${selectedRecord.incident_date_status}). ${base}/records/${selectedRecord.slug} · ${sha}`;
    }
    if (citeFmt === "markdown") {
      return `[${selectedPerson.name} — ${selectedPerson.monetization.status}](${base}/people/${selectedPerson.person_id})`;
    }
    return `The Disclosure Problem, Principal Dossier ${selectedPerson.person_id}: ${selectedPerson.name} (${selectedPerson.claimCounts.total} claims; monetization: ${selectedPerson.monetization.status}). ${base}/people/${selectedPerson.person_id}`;
  }, [mode, citeFmt, data.meta.siteUrl, selectedClaim, selectedCase, selectedBreakdown, selectedRecord, selectedPerson, anchorRecord]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(citationText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  // Related claims for person or record
  const personClaims = useMemo(
    () => data.claims.filter((c) => c.person_id === selectedPerson.person_id),
    [data.claims, selectedPerson.person_id]
  );

  const recordClaims = useMemo(
    () => selectedRecord.claim_ids.map((cid) => data.claims.find((c) => c.claim_id === cid)).filter(Boolean) as ClaimItem[],
    [selectedRecord.claim_ids, data.claims]
  );

  // Collect deduplicated AARO assessments and record_links relevant to current focus
  const visibleRecordLinks = useMemo(() => {
    const raw =
      mode === "documents"
        ? selectedRecord.links
        : mode === "claims"
          ? selectedClaim.record_slugs.flatMap((sl) => recordMap.get(sl)?.links || [])
          : mode === "cases"
            ? selectedCase.records.flatMap((sl) => recordMap.get(sl)?.links || [])
            : [];
    const seen = new Set<string>();
    const out = [];
    for (const rl of raw) {
      const key = `${rl.to_slug}|${rl.relation}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(rl);
      if (out.length >= 6) break;
    }
    return out;
  }, [mode, selectedRecord, selectedClaim, selectedCase, recordMap]);

  // Official findings linked to current focus
  const relatedFindings = useMemo(() => {
    if (mode === "cases") {
      return data.findings.filter((f) => selectedCase.findings.includes(f.finding_id));
    }
    if (mode === "claims") {
      const slugs = new Set(selectedClaim.record_slugs);
      return data.findings.filter((f) => f.record_slug && slugs.has(f.record_slug));
    }
    if (mode === "documents") {
      return data.findings.filter((f) => f.record_slug === selectedRecord.slug);
    }
    return [];
  }, [mode, data.findings, selectedCase, selectedClaim, selectedRecord]);

  const dh = anchorRecord ? dateHygieneDesc(anchorRecord.incident_date_status) : null;

  return (
    <aside
      className={`pane pane-right ${mobilePane !== "inspector" ? "pane-hidden-mobile" : ""}`}
      aria-label="Live provenance and cross-reference inspector"
    >
      <div className="pane-head">
        <div className="pane-head-row">
          <span className="eyebrow">
            <span className="eyebrow-n">INSP</span> PROVENANCE &amp; GRAPH
          </span>
          <span className="badge badge-sage">LIVE</span>
        </div>
      </div>

      <div className="pane-right-inner">
        {/* INCENTIVES MODE: FULL PRINCIPAL DOSSIER IN INSPECTOR */}
        {mode === "incentives" && (
          <>
            <div className="insp-card">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                {selectedPerson.portrait ? (
                  <img
                    src={selectedPerson.portrait}
                    alt={selectedPerson.name}
                    className="portrait-sm"
                    width={34}
                    height={34}
                  />
                ) : (
                  <span className="portrait-fallback" style={{ width: 34, height: 34 }}>
                    {selectedPerson.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ color: "var(--ink-strong)", fontWeight: 700, fontSize: "13px" }}>
                    {selectedPerson.name}
                  </div>
                  <div className="dim" style={{ fontSize: "10.5px" }}>
                    {selectedPerson.affiliation || selectedPerson.roles}
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                <span className={`badge ${MONETIZATION_META[selectedPerson.monetization.status].cls}`}>
                  {MONETIZATION_META[selectedPerson.monetization.status].label.toUpperCase()}
                </span>
                {selectedPerson.in_age_of_disclosure && (
                  <span className="badge badge-muted">AGE OF DISCLOSURE</span>
                )}
                {selectedPerson.hearingCount > 0 && (
                  <span className="badge badge-muted">{selectedPerson.hearingCount} HEARING(S)</span>
                )}
              </div>
              <div style={{ fontSize: "11px", color: "var(--ink)", lineHeight: 1.5 }}>
                {selectedPerson.summary}
              </div>
            </div>

            <div className="insp-card">
              <div className="insp-title">
                <span>MONETIZATION &amp; FILINGS</span>
                <span>{selectedPerson.monetization.publicFilings.length}</span>
              </div>
              <div style={{ fontSize: "11px", color: "var(--stone)", lineHeight: 1.5 }}>
                {selectedPerson.monetization.summary}
              </div>
              {selectedPerson.monetization.publicFilings.map((pf, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: "7px 8px",
                    background: "var(--panel)",
                    border: "1px solid var(--sage-dim)",
                    fontSize: "10.5px",
                  }}
                >
                  <div style={{ color: "var(--sage)", fontWeight: 600 }}>
                    {pf.filing || "Public Filing"} · {pf.period || ""}
                  </div>
                  <div style={{ color: "var(--ink-strong)" }}>{pf.entity}</div>
                  {pf.amount && <div className="muted">Reported: {pf.amount}</div>}
                  {pf.detail && <div className="dim" style={{ marginTop: "2px" }}>{pf.detail}</div>}
                  {pf.source && (
                    <a href={pf.source} target="_blank" rel="noreferrer" style={{ fontSize: "10px" }}>
                      Source filing ↗
                    </a>
                  )}
                </div>
              ))}
            </div>

            {selectedPerson.controversies.length > 0 && (
              <div className="insp-card">
                <div className="insp-title">
                  <span>CONTROVERSIES / DISPUTES</span>
                  <span>{selectedPerson.controversies.length}</span>
                </div>
                {selectedPerson.controversies.slice(0, 3).map((ct, idx) => (
                  <div key={idx} style={{ fontSize: "10.5px", color: "var(--stone)", lineHeight: 1.48 }}>
                    {ct.title && <strong style={{ color: "var(--ink)" }}>{ct.title}: </strong>}
                    {ct.detail}
                  </div>
                ))}
              </div>
            )}

            {selectedPerson.legal.length > 0 && (
              <div className="insp-card">
                <div className="insp-title">
                  <span>PUBLIC LEGAL RECORDS</span>
                  <span className="v-contradicted">{selectedPerson.legal.length}</span>
                </div>
                {selectedPerson.legal.map((lg, idx) => (
                  <div key={idx} style={{ fontSize: "10.5px", color: "var(--stone)", lineHeight: 1.48 }}>
                    {lg.case && <strong style={{ color: "var(--contra)" }}>{lg.case}: </strong>}
                    {lg.detail}
                  </div>
                ))}
              </div>
            )}

            <div className="insp-card">
              <div className="insp-title">
                <span>CLAIMS BY {selectedPerson.name.toUpperCase()}</span>
                <span>{personClaims.length}</span>
              </div>
              {personClaims.length === 0 ? (
                <div className="dim" style={{ fontSize: "11px" }}>
                  0 tracked claims (tracked as archival researcher).
                </div>
              ) : (
                personClaims.slice(0, 6).map((cl) => {
                  const vm = VERDICT_META[cl.verification_status];
                  return (
                    <button
                      key={cl.claim_id}
                      type="button"
                      className="link-btn-row"
                      onClick={() => onOpenClaim(cl.claim_id)}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px" }}>
                        <span className={vm.cls}>{vm.glyph} {vm.short}</span>
                        <span className="dim">{cl.claim_date || "undated"}</span>
                      </div>
                      <div style={{ fontSize: "11px", color: "var(--ink)" }}>
                        &ldquo;{cl.quote_text.slice(0, 95)}
                        {cl.quote_text.length > 95 ? "…" : ""}&rdquo;
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* CRYPTOGRAPHIC & DATE HYGIENE PROVENANCE CARD (CLAIMS / CASES / DOCUMENTS) */}
        {mode !== "incentives" && (
          <div className="insp-card">
            <div className="insp-title">
              <span>CRYPTOGRAPHIC &amp; DATE HYGIENE</span>
              {dh && <span className={`badge ${dh.cls}`}>{dh.badge}</span>}
            </div>
            {anchorRecord ? (
              <div className="kv-list">
                <span className="kv-k">Record</span>
                <span className="kv-v" style={{ color: "var(--ink-strong)" }}>
                  {anchorRecord.slug}
                </span>
                <span className="kv-k">SHA-256</span>
                <span className="kv-v" title={anchorRecord.media?.sha256 || ""}>
                  {anchorRecord.media?.sha256 ? shortHash(anchorRecord.media.sha256, 20) : "catalogue-only"}
                </span>
                <span className="kv-k">Date rule</span>
                <span className="kv-v">{dh?.detail}</span>
                <span className="kv-k">Incident</span>
                <span className="kv-v">
                  {anchorRecord.incident_date || "undated"}
                  {anchorRecord.incident_date_published &&
                  anchorRecord.incident_date_published !== anchorRecord.incident_date
                    ? ` (raw: ${anchorRecord.incident_date_published})`
                    : ""}
                </span>
                <span className="kv-k">Storage</span>
                <span className="kv-v">
                  {anchorRecord.media?.status || "catalogue"} · {formatBytes(anchorRecord.media?.bytes)}
                </span>
                <span className="kv-k">Source DB</span>
                <span className="kv-v dim">uap.db {shortHash(data.meta.sourceDbSha256, 12)}</span>
              </div>
            ) : (
              <div className="dim" style={{ fontSize: "11px" }}>
                No archived media file attached to this claim; provenance derives from external primary URLs and{" "}
                <code>uap.db</code> ({shortHash(data.meta.sourceDbSha256, 12)}).
              </div>
            )}
          </div>
        )}

        {/* CLAIM_RECORDS JOINS (IN CLAIMS MODE) */}
        {mode === "claims" && (
          <div className="insp-card">
            <div className="insp-title">
              <span>CLAIM_RECORDS JOINS</span>
              <span>{selectedClaim.record_slugs.length}</span>
            </div>
            {selectedClaim.record_slugs.length === 0 ? (
              <div className="dim" style={{ fontSize: "11px" }}>
                0 archived record joins for this claim (208 of 392 claims link to archived records).
              </div>
            ) : (
              selectedClaim.record_slugs.map((sl) => {
                const r = recordMap.get(sl);
                return (
                  <button
                    key={sl}
                    type="button"
                    className="link-btn-row"
                    onClick={() => onOpenRecord(sl)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px" }}>
                      <span style={{ color: "var(--sage)" }}>[{r?.type || "REC"}] {r?.record_key || sl}</span>
                      <span className="dim">{r?.incident_date || "—"}</span>
                    </div>
                    <div style={{ fontSize: "11px", color: "var(--ink)" }}>{r?.title || sl}</div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* REVERSE CLAIM_RECORDS JOINS (IN DOCUMENTS MODE) */}
        {mode === "documents" && (
          <div className="insp-card">
            <div className="insp-title">
              <span>CITED BY CLAIMS (CLAIM_RECORDS)</span>
              <span>{recordClaims.length}</span>
            </div>
            {recordClaims.length === 0 ? (
              <div className="dim" style={{ fontSize: "11px" }}>
                Not directly joined to any claim row yet.
              </div>
            ) : (
              recordClaims.map((cl) => {
                const vm = VERDICT_META[cl.verification_status];
                return (
                  <button
                    key={cl.claim_id}
                    type="button"
                    className="link-btn-row"
                    onClick={() => onOpenClaim(cl.claim_id)}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px" }}>
                      <span className={vm.cls}>{vm.glyph} {cl.person_name}</span>
                      <span className="dim">{cl.claim_date}</span>
                    </div>
                    <div style={{ fontSize: "11px", color: "var(--ink)" }}>
                      &ldquo;{cl.quote_text.slice(0, 88)}…&rdquo;
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* RECORD_LINKS & AARO ASSESSMENTS */}
        {mode !== "incentives" && (
          <div className="insp-card">
            <div className="insp-title">
              <span>RECORD_LINKS &amp; AARO ASSESSMENTS</span>
              <span>{visibleRecordLinks.length}</span>
            </div>
            {visibleRecordLinks.length === 0 ? (
              <div className="dim" style={{ fontSize: "11px" }}>
                No directional <code>record_links</code> pairs on this artifact ({data.meta.counts.recordLinkPairs}{" "}
                pairs across full archive).
              </div>
            ) : (
              visibleRecordLinks.map((rl, idx) => (
                <button
                  key={`${rl.from_slug}-${rl.to_slug}-${idx}`}
                  type="button"
                  className="link-btn-row"
                  onClick={() => onOpenRecord(rl.to_slug)}
                >
                  <div style={{ fontSize: "10px", color: "var(--sage)" }}>
                    {rl.relation}
                  </div>
                  <div style={{ fontSize: "11px", color: "var(--ink-strong)" }}>
                    → [{rl.to_type || "REC"}] {rl.to_title}
                  </div>
                  {rl.assessment && (
                    <div style={{ fontSize: "10.5px", color: "var(--stone)", marginTop: "2px", lineHeight: 1.45 }}>
                      {rl.assessment}
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        )}

        {/* OFFICIAL FINDINGS LINKED TO ACTIVE ITEM */}
        {relatedFindings.length > 0 && (
          <div className="insp-card">
            <div className="insp-title">
              <span>OFFICIAL FINDINGS</span>
              <span>{relatedFindings.length}</span>
            </div>
            {relatedFindings.map((f) => (
              <div
                key={f.finding_id}
                style={{
                  padding: "7px 8px",
                  background: "var(--panel)",
                  border: "1px solid var(--rule)",
                  fontSize: "10.5px",
                }}
              >
                <div style={{ color: "var(--ink-strong)", fontWeight: 600 }}>{f.title}</div>
                <div className="dim">
                  {f.issuing_body} · {f.document_date}
                </div>
                {f.summary && (
                  <div className="muted" style={{ marginTop: "3px", lineHeight: 1.45 }}>
                    {f.summary.slice(0, 180)}
                    {f.summary.length > 180 ? "…" : ""}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* PHYSICS SOURCES (IN CASES MODE) */}
        {mode === "cases" && selectedBreakdown && (
          <div className="insp-card">
            <div className="insp-title">
              <span>REPRODUCIBLE SOURCES</span>
              <span>{selectedBreakdown.sources.length}</span>
            </div>
            <div style={{ fontSize: "10.5px", color: "var(--sage)" }}>
              Repo script: <code>{selectedBreakdown.script}</code>
            </div>
            {selectedBreakdown.sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noreferrer"
                style={{ fontSize: "11px", display: "block" }}
              >
                {src.title} ↗
              </a>
            ))}
          </div>
        )}

        {/* QUICK CROSS-MODE JUMPS FOR CLAIMS MODE */}
        {mode === "claims" && (
          <div className="insp-card">
            <div className="insp-title">
              <span>RELATIONAL GRAPH JUMPS</span>
              <span>4 LENSES</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
              <button
                type="button"
                className="chip"
                onClick={() => onOpenPerson(selectedClaim.person_id)}
              >
                Claimant Incentives →
              </button>
              {selectedClaim.breakdown_id && (
                <button
                  type="button"
                  className="chip active"
                  onClick={() => {
                    const bd = data.breakdowns.find((b) => b.id === selectedClaim.breakdown_id);
                    if (bd) onOpenCase(bd.case);
                  }}
                >
                  Physics Lab →
                </button>
              )}
              <button
                type="button"
                className="chip"
                onClick={() => onOpenRecord("nara-uap-d001")}
              >
                nara-uap-d001 Note →
              </button>
            </div>
          </div>
        )}

        {/* ONE-CLICK FORMATTED CITATION COPY */}
        <div className="insp-card">
          <div className="insp-title">
            <span>FORMATTED CITATION</span>
            <div style={{ display: "flex", gap: "4px" }}>
              <button
                type="button"
                className={`chip ${citeFmt === "archival" ? "active" : ""}`}
                onClick={() => setCiteFmt("archival")}
              >
                SHA
              </button>
              <button
                type="button"
                className={`chip ${citeFmt === "markdown" ? "active" : ""}`}
                onClick={() => setCiteFmt("markdown")}
              >
                MD
              </button>
            </div>
          </div>
          <div className="citation-box">{citationText}</div>
          <button
            type="button"
            className={`action-btn ${copied ? "action-btn-sage" : ""}`}
            style={{ justifyContent: "center" }}
            onClick={handleCopy}
          >
            {copied ? "[✓] COPIED TO CLIPBOARD" : "COPY FORMATTED CITATION"}
          </button>
        </div>
      </div>
    </aside>
  );
}
