import type { Metadata } from "next";
import { cache } from "react";
import { pageMeta } from "@/lib/meta";
import { notFound } from "next/navigation";
import { ClaimLedger, ClaimLedgerNotes } from "@/components/ClaimLedger";
import { LedgerNotes, RecordLedger } from "@/components/RecordLedger";
import { Section } from "@/components/Section";
import { getDb } from "@/db/client";
import { getCase } from "@/lib/queries/cases";
import { breakdownsForCase } from "@/lib/queries/breakdowns";
import { BREAKDOWN_VERDICTS } from "@/lib/config";
import { claimsByIds } from "@/lib/queries/claims";
import { recordsBySlugs } from "@/lib/queries/records";

type Params = { params: Promise<{ caseId: string }> };

const loadCase = cache((caseId: string) => getCase(getDb(), caseId));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { caseId } = await params;
  const c = await loadCase(caseId);
  if (!c) return { title: "not found" };
  return pageMeta(c.title, `/cases/${caseId}`, c.summary);
}

export default async function CasePage({ params }: Params) {
  const db = getDb();
  const c = await loadCase((await params).caseId);
  if (!c) notFound();
  const [recs, claims, breakdowns] = await Promise.all([recordsBySlugs(db, c.records), claimsByIds(db, c.claim_ids), breakdownsForCase(db, c.id)]);
  const order = new Map(c.records.map((s, i) => [s, i]));
  recs.sort((a, b) => (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0));

  return (
    <main>
      <div className="crumbs dim"><a href="/cases">cases</a> / {c.title}</div>
      <h1>{c.title}</h1>
      <p className="lede">{c.summary}</p>
      <table className="facts">
        <tbody>
          <tr><th scope="row">when</th><td>{c.date ?? "not stated"}</td></tr>
          <tr><th scope="row">where</th><td>{c.place}</td></tr>
          <tr><th scope="row">AARO</th><td>{c.analyses.length ? "published an analysis (below)" : "no AARO case report is on file"}</td></tr>
        </tbody>
      </table>

      <Section n={1} title="AARO's analysis" id="analysis">
        {c.analyses.length ? (
          <div className="analysis">
            {c.analyses.map((a) => (
              <div key={a.slug} className="analysis-item">
                <p><a href={`/records/${a.slug}`}>{a.title}</a> <span className="dim">· {a.relation}</span></p>
                <p>{a.assessment}</p>
              </div>
            ))}
            <p className="dim">summarised from AARO&apos;s own wording; the report gives its data and method.</p>
          </div>
        ) : (
          <p className="dim">none of the AARO documents in this archive is a case report on this video.</p>
        )}
      </Section>

      {breakdowns.length ? (
        <Section n={2} title="site analysis" aside="not an official finding" id="site-analysis">
          <div className="analysis">
            {breakdowns.map((b) => {
              const v = BREAKDOWN_VERDICTS[b.verdict];
              return (
                <div key={b.id} className="analysis-item">
                  <p><a href={`/breakdowns/${b.id}`}>{b.title}</a> <span className="dim">· {b.analysed}</span></p>
                  <p><span className="verdict"><span className="g" aria-hidden="true">{v.glyph}</span>{v.label}</span> · {b.verdict_line}</p>
                </div>
              );
            })}
            <p className="dim">our own math on the video, with every input and error bar on its page.</p>
          </div>
        </Section>
      ) : null}

      <Section n={3} title="videos and documents" id="records">
        <RecordLedger rows={recs} showType />
        <LedgerNotes />
      </Section>

      <Section n={4} title="timeline" id="timeline">
        <ul className="feed">
          {c.events.map((e, i) => (
            <li key={i}>
              <span>{e.date ?? "undated"}</span>
              <span className="kind dim">{e.kind}</span>
              {e.href ? <a className="what" href={e.href}>{e.text}</a> : <span className="what">{e.text}</span>}
            </li>
          ))}
        </ul>
      </Section>

      <Section n={5} title={`claims about this case · ${claims.length}`} id="claims">
        {claims.length ? (
          <>
            <ClaimLedger rows={claims} />
            <ClaimLedgerNotes />
          </>
        ) : <p className="dim">no claim on the board is linked to this case yet.</p>}
      </Section>
    </main>
  );
}
