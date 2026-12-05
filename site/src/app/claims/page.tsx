import type { Metadata } from "next";
import { cached } from "@/lib/cached";
import { pageMeta } from "@/lib/meta";
import { AsciiArt } from "@/components/AsciiArt";
import { AsciiBar } from "@/components/AsciiBar";
import { ClaimLedger, ClaimLedgerNotes } from "@/components/ClaimLedger";
import { FilterPanel, Pager } from "@/components/Facets";
import { Section } from "@/components/Section";
import { getDb } from "@/db/client";
import { EVIDENCE_LABELS, VERDICTS, type Verdict } from "@/lib/config";
import { int, one, oneOf, type SearchParams } from "@/lib/params";
import { claimFacets, evidenceMix, listClaims, verificationMix } from "@/lib/queries/claims";

export const metadata: Metadata = pageMeta("UAP claims board", "/claims", "UFO and UAP statements by whistleblowers, officials, witnesses and public figures, each checked against primary evidence and rated corroborated, contradicted, unverified or unfalsifiable.");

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
  const [result, facets, mix, evidence] = await Promise.all([
    cached(`claims:${JSON.stringify(filters)}`, () => listClaims(db, filters)),
    cached("claims:facets", () => claimFacets(db)),
    cached("claims:mix", () => verificationMix(db)),
    cached("claims:evidence", () => evidenceMix(db)),
  ]);
  const label = (s: string) => s.replace(/_/g, " ");

  return (
    <main>
      <h1 className="page-h">claims board</h1>
      <p className="lede">
        statements by officials, witnesses, and public figures, each checked against primary evidence. a sworn statement is still a claim; official silence is not corroboration.{" "}
        <a href="/about/method#statuses">how statuses are assigned</a>.
      </p>
      <p className="lede">
        the board covers UAP whistleblowers such as <a href="/people/david-grusch">David Grusch</a>, Navy aviators such as{" "}
        <a href="/people/david-fravor">David Fravor</a> and <a href="/people/ryan-graves">Ryan Graves</a>, former AATIP figure{" "}
        <a href="/people/luis-elizondo">Luis Elizondo</a>, AARO and Pentagon officials, and the members of Congress pressing for UFO disclosure.
      </p>

      <Section n={1} title="verification mix" id="mix">
        <AsciiBar label="Claims by status" rows={mix.map((m) => ({ label: `${VERDICTS[m.status as Verdict]?.glyph ?? "[ ]"} ${m.status}`, value: m.n }))} />
        <div style={{ height: 14 }} />
        <AsciiBar label="Claims by evidence on file" rows={evidence.map((e) => ({ label: EVIDENCE_LABELS[e.state], value: e.n }))} />
      </Section>

      <Section n={2} title="ledger" id="ledger">
        <FilterPanel sp={sp} path="/claims" total={result.total} noun="claims"
          main={[
            { name: "status", label: "status", options: mix.map((m) => ({ value: m.status, n: m.n })) },
            { name: "evidence", label: "evidence", options: evidence.map((e) => ({ value: e.state, label: EVIDENCE_LABELS[e.state], n: e.n })) },
            { name: "person", label: "who", options: [...facets.persons].sort((a, b) => b.n - a.n).map((p) => ({ value: p.value, label: p.label, n: p.n })) },
          ]}
          more={[
            { name: "venue", label: "venue", options: facets.venues.map((v) => ({ value: v.value, label: label(v.value), n: v.n })) },
            { name: "type", label: "claim type", options: facets.claimTypes.map((t) => ({ value: t.value, label: label(t.value), n: t.n })) },
            { name: "year", label: "year", cap: 99, options: facets.years.map((y) => ({ value: y.value, n: y.n })) },
          ]} />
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
