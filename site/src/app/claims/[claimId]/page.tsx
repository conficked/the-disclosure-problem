import type { Metadata } from "next";
import { cache } from "react";
import { pageMeta } from "@/lib/meta";
import { notFound } from "next/navigation";
import { RecordLedger } from "@/components/RecordLedger";
import { Section } from "@/components/Section";
import { VerdictBadge } from "@/components/VerdictBadge";
import { getDb } from "@/db/client";
import { EVIDENCE_LABELS, VERDICTS, type Verdict } from "@/lib/config";
import { getClaim, RELATIONSHIPS } from "@/lib/queries/claims";

type Params = { params: Promise<{ claimId: string }> };

const loadClaim = cache((claimId: string) => getClaim(getDb(), claimId));

const REL_LABEL: Record<string, string> = {
  supports: "supports",
  contradicts: "contradicts",
  official_finding: "official finding",
  contextual: "context",
};

function sworn(v: number | null) {
  return v === 1 ? "sworn" : v === 0 ? "not sworn" : "sworn status unknown";
}

function host(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { claimId } = await params;
  const data = await loadClaim(claimId);
  if (!data) return { title: "not found" };
  return pageMeta(`${data.person.name}, ${data.claim.claimDate ?? "undated"}`, `/claims/${claimId}`, data.claim.quoteText);
}

export default async function ClaimPage({ params }: Params) {
  const { claimId } = await params;
  const data = await loadClaim(claimId);
  if (!data) notFound();
  const { claim: c, person, stats, evidence, records, appearances } = data;
  const v = VERDICTS[c.verificationStatus as Verdict];
  const label = (s: string) => s.replace(/_/g, " ");

  return (
    <main>
      <div className="crumbs dim"><a href="/claims">claims</a> / <a href={`/people/${person.personId}`}>{person.name}</a> / {c.claimDate ?? "undated"}</div>
      <blockquote className="claim-quote">
        <p>“{c.quoteText}”</p>
        <footer>
          <a href={`/people/${person.personId}`}>{person.name}</a> · {c.claimDate ?? "undated"} · {label(c.venue)}
          {c.venueDetail ? <> · {c.venueDetail}</> : null}
          <span className="dim"> · {c.quoteType === "exact" ? "exact quote" : c.quoteType === "paraphrase" ? "paraphrase" : c.quoteType}</span>
        </footer>
      </blockquote>
      <p className="source-line">
        <span className="dim">source</span> <a href={c.primarySourceUrl} rel="noreferrer">{c.primarySourceTitle ?? host(c.primarySourceUrl)}</a>
        {c.claimType ? <span className="dim"> · {c.claimType.split(",").map((t) => label(t.trim())).join(", ")}</span> : null}
      </p>
      {appearances.length ? (
        <p className="source-line">
          {appearances.map((a) => (
            <span key={a.appearance.id}>
              <span className="dim">testimony</span> <a href={`/hearings/${a.hearing.hearingId}`}>{a.hearing.body} · {a.hearing.hearingDate}</a> · {sworn(a.appearance.sworn)}
            </span>
          ))}
        </p>
      ) : null}

      <Section n={1} title="status" id="status">
        <div className="status-line"><VerdictBadge status={c.verificationStatus} /> <span className="dim">{v?.definition}</span></div>
        {c.verificationNotes ? <p className="notes">{c.verificationNotes}</p> : null}
        <p className="dim" style={{ fontSize: 12 }}>
          evidence on file: {EVIDENCE_LABELS[stats.evidenceState]} · {stats.nSupports} supports · {stats.nContradicts} contradicts · {stats.nOfficial} official · {stats.nContextual} context
        </p>
        {stats.statusBasisGap ? (
          <p className="gap-notice">⚑ this claim is marked {c.verificationStatus}, but no supporting, contradicting, or official-finding evidence row is on file yet. the status rests on the notes above until evidence is added.</p>
        ) : null}
      </Section>

      <Section n={2} title="evidence" id="evidence">
        {stats.nTotal === 0 ? <p className="dim">no evidence rows yet. this claim has not been cross-checked against primary sources on this site.</p> : null}
        {RELATIONSHIPS.filter((r) => evidence[r]?.length).map((r) => (
          <div key={r} className="ev-group">
            <h3>{REL_LABEL[r]} · {evidence[r].length}</h3>
            <ul>
              {evidence[r].map((e) => (
                <li key={e.id}>
                  <a href={e.sourceUrl} rel="noreferrer">{e.sourceTitle ?? host(e.sourceUrl)}</a>
                  <span className="dim"> · {e.sourceKind ? label(e.sourceKind) : "source"}{e.sourceDate ? ` · ${e.sourceDate}` : ""}</span>
                  {e.archivedRecord ? (
                    <> · <a href={`/records/${e.archivedRecord.slug}${e.archivedRecord.page ? `#page=${e.archivedRecord.page}` : ""}`}>archived copy{e.archivedRecord.page ? ` · p. ${e.archivedRecord.page}` : ""}</a></>
                  ) : null}
                  {e.finding ? <> · <a href={`/findings/${e.finding.findingId}`}>finding on file</a></> : null}
                  {e.excerpt ? <p className="excerpt">“{e.excerpt}”</p> : null}
                  {e.notes ? <p className="dim">{e.notes}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Section>

      {records.length ? (
        <Section n={3} title="related records" id="records">
          <RecordLedger rows={records} showTranche />
        </Section>
      ) : null}
    </main>
  );
}
