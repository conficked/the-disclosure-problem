import type { Metadata } from "next";
import { AsciiArt } from "@/components/AsciiArt";
import { AsciiBar } from "@/components/AsciiBar";
import { ClaimLedger, ClaimLedgerNotes } from "@/components/ClaimLedger";
import { Facet, Pager } from "@/components/Facets";
import { Section } from "@/components/Section";
import { getDb } from "@/db/client";
import { EVIDENCE_LABELS, VERDICTS, type Verdict } from "@/lib/config";
import { int, one, oneOf, type SearchParams } from "@/lib/params";
import { claimFacets, evidenceMix, listClaims, verificationMix } from "@/lib/queries/claims";

export const metadata: Metadata = { title: "claims" };

const STATUSES = Object.keys(VERDICTS) as Verdict[];
const STATES = ["has_evidence", "contextual_only", "none"] as const;

export default async function ClaimsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const db = getDb();
  const filters = {
    status: oneOf(sp, "status", STATUSES),
    person: one(sp, "person"),
    venue: one(sp, "venue"),
    claimType: one(sp, "type"),
    year: one(sp, "year")?.match(/^\d{4}$/)?.[0],
    evidenceState: oneOf(sp, "evidence", STATES),
    page: int(sp, "page"),
  };
  const [result, facets, mix, evidence] = await Promise.all([listClaims(db, filters), claimFacets(db), verificationMix(db), evidenceMix(db)]);
  const label = (s: string) => s.replace(/_/g, " ");

  return (
    <main>
      <h1 className="page-h">claims board</h1>
      <p className="lede">
        statements by officials, witnesses, and public figures, each checked against primary evidence. a sworn statement is still a claim; official silence is not corroboration.{" "}
        <a href="/about/method#statuses">how statuses are assigned</a>.
      </p>

      <Section n={1} title="verification mix" id="mix">
        <AsciiBar label="Claims by status" rows={mix.map((m) => ({ label: `${VERDICTS[m.status as Verdict]?.glyph ?? "[ ]"} ${m.status}`, value: m.n }))} />
        <div style={{ height: 14 }} />
        <AsciiBar label="Claims by evidence on file" rows={evidence.map((e) => ({ label: EVIDENCE_LABELS[e.state], value: e.n }))} />
      </Section>

      <Section n={2} title="ledger" id="ledger">
        <div className="facets">
          <Facet name="status" label="status" sp={sp} path="/claims" options={mix.map((m) => ({ value: m.status, n: m.n }))} />
          <Facet name="evidence" label="evidence" sp={sp} path="/claims" options={evidence.map((e) => ({ value: e.state, label: EVIDENCE_LABELS[e.state], n: e.n }))} />
          <Facet name="venue" label="venue" sp={sp} path="/claims" options={facets.venues.map((v) => ({ value: v.value, label: label(v.value), n: v.n }))} />
          <Facet name="type" label="claim type" sp={sp} path="/claims" options={facets.claimTypes.map((t) => ({ value: t.value, label: label(t.value), n: t.n }))} />
          <Facet name="year" label="year" sp={sp} path="/claims" options={facets.years.map((y) => ({ value: y.value, n: y.n }))} />
          <Facet name="person" label="who" sp={sp} path="/claims" options={facets.persons.map((p) => ({ value: p.value, label: p.label, n: p.n }))} />
        </div>
        {result.rows.length ? (
          <>
            <ClaimLedger rows={result.rows} />
            <Pager page={result.page} pages={result.pages} sp={sp} path="/claims" total={result.total} noun="claims" />
            <ClaimLedgerNotes />
          </>
        ) : (
          <div className="nosignal">
            <AsciiArt piece="tv-static" label="no signal" />
            <p>no claim matches these filters. <a href="/claims">clear them</a>.</p>
          </div>
        )}
      </Section>
    </main>
  );
}
