import type { Metadata } from "next";
import { cache } from "react";
import { pageMeta } from "@/lib/meta";
import { notFound } from "next/navigation";
import { Ledger } from "@/components/Ledger";
import { Section } from "@/components/Section";
import { VerdictBadge } from "@/components/VerdictBadge";
import { getDb } from "@/db/client";
import { getFinding } from "@/lib/queries/findings";

type Params = { params: Promise<{ findingId: string }> };

const loadFinding = cache((findingId: string) => getFinding(getDb(), findingId));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { findingId } = await params;
  const data = await loadFinding(findingId);
  if (!data) return { title: "not found" };
  return pageMeta(data.finding.title, `/findings/${findingId}`);
}

export default async function FindingPage({ params }: Params) {
  const { findingId } = await params;
  const data = await loadFinding(findingId);
  if (!data) notFound();
  const { finding: f, relatedDocument, hostedRecord, claims } = data;
  return (
    <main>
      <div className="crumbs dim"><a href="/findings">findings</a> / {f.documentDate ?? "undated"}</div>
      <h1>{f.title}</h1>
      <table className="facts">
        <tbody>
          {f.issuingBody ? <tr><th scope="row">issued by</th><td>{f.issuingBody}</td></tr> : null}
          <tr><th scope="row">date</th><td>{f.documentDate ?? "undated"}</td></tr>
          {f.documentType ? <tr><th scope="row">type</th><td>{f.documentType.replace(/_/g, " ")}</td></tr> : null}
          <tr><th scope="row">source</th><td><a href={f.sourceUrl} rel="noreferrer">{new URL(f.sourceUrl).host}</a></td></tr>
          {hostedRecord ? (
            <tr><th scope="row">copy here</th><td><a href={`/records/${hostedRecord.slug}`}>{hostedRecord.title}</a>{relatedDocument?.pdfPages ? <span className="dim"> · {relatedDocument.pdfPages} pages</span> : null}</td></tr>
          ) : relatedDocument ? (
            <tr><th scope="row">document</th><td>{relatedDocument.url ? <a href={relatedDocument.url} rel="noreferrer">{relatedDocument.title}</a> : relatedDocument.title}{relatedDocument.pdfPages ? <span className="dim"> · {relatedDocument.pdfPages} pages</span> : null}</td></tr>
          ) : null}
        </tbody>
      </table>
      {f.summary ? (
        <Section n={1} title="summary" id="summary">
          <p className="notes">{f.summary}</p>
        </Section>
      ) : null}
      <Section n={2} title={`claims it bears on · ${claims.length}`} id="claims">
        {claims.length ? (
          <Ledger
            rows={claims}
            rowKey={(c) => c.claimId}
            columns={[
              { key: "who", label: "who", className: "nowrap", render: (c) => <a href={`/people/${c.personId}`}>{c.personName}</a> },
              { key: "claim", label: "claim", className: "main", render: (c) => <a href={`/claims/${c.claimId}`}>{c.quoteText.length > 140 ? `${c.quoteText.slice(0, 140)}…` : c.quoteText}</a> },
              { key: "rel", label: "cited as", tag: "cited as", render: (c) => c.relationship?.replace(/_/g, " ") },
              { key: "status", label: "status", render: (c) => <VerdictBadge status={c.verificationStatus} /> },
            ]}
          />
        ) : <p className="dim">no claim on the board cites this finding yet.</p>}
      </Section>
    </main>
  );
}
