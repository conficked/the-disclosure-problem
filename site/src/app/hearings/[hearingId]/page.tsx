import type { Metadata } from "next";
import { cache } from "react";
import { pageMeta } from "@/lib/meta";
import { notFound } from "next/navigation";
import { ClaimLedger, ClaimLedgerNotes } from "@/components/ClaimLedger";
import { Ledger } from "@/components/Ledger";
import { Section } from "@/components/Section";
import { getDb } from "@/db/client";
import { getHearing } from "@/lib/queries/hearings";
import { recordsBySlugs } from "@/lib/queries/records";

type Params = { params: Promise<{ hearingId: string }> };

const loadHearing = cache((hearingId: string) => getHearing(getDb(), hearingId));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { hearingId } = await params;
  const data = await loadHearing(hearingId);
  if (!data) return { title: "not found" };
  return pageMeta(`${data.hearing.body ?? "hearing"} ${data.hearing.hearingDate}`, `/hearings/${hearingId}`, data.hearing.title);
}

export default async function HearingPage({ params }: Params) {
  const { hearingId } = await params;
  const data = await loadHearing(hearingId);
  if (!data) notFound();
  const { hearing: h, appearances, claims } = data;
  const [archived] = await recordsBySlugs(getDb(), [`transcript-${h.hearingId}`]);
  return (
    <main>
      <div className="crumbs dim"><a href="/hearings">hearings</a> / {h.hearingDate}</div>
      <h1>{h.title}</h1>
      <table className="facts">
        <tbody>
          <tr><th scope="row">date</th><td>{h.hearingDate}</td></tr>
          {h.body ? <tr><th scope="row">body</th><td>{h.body}</td></tr> : null}
          {h.hearingType ? <tr><th scope="row">type</th><td>{h.hearingType.replace(/_/g, " ")}</td></tr> : null}
          {h.officialPageUrl ? <tr><th scope="row">official page</th><td><a href={h.officialPageUrl} rel="noreferrer">{new URL(h.officialPageUrl).host}</a></td></tr> : null}
          {archived ? <tr><th scope="row">transcript</th><td><a href={`/records/${archived.slug}`}>full transcript, archived here</a></td></tr> : null}
          {h.transcriptUrl ? <tr><th scope="row">{archived ? "official transcript" : "transcript"}</th><td><a href={h.transcriptUrl} rel="noreferrer">{new URL(h.transcriptUrl).host}</a></td></tr> : null}
          {h.videoUrl ? <tr><th scope="row">video</th><td><a href={h.videoUrl} rel="noreferrer">{new URL(h.videoUrl).host}</a></td></tr> : null}
        </tbody>
      </table>
      {h.notes ? <p className="notes">{h.notes}</p> : null}

      <Section n={1} title="people on the record" id="people">
        <Ledger
          rows={appearances}
          rowKey={(a) => String(a.appearance.id)}
          columns={[
            { key: "name", label: "name", className: "nowrap", render: (a) => <a href={`/people/${a.person.personId}`}>{a.person.name}</a> },
            { key: "role", label: "role", render: (a) => a.appearance.role?.replace(/_/g, " ") },
            { key: "sworn", label: "sworn", tag: "sworn", render: (a) => (a.appearance.sworn === 1 ? "yes" : a.appearance.sworn === 0 ? "no" : "unknown") },
            {
              key: "docs", label: "documents", className: "main",
              render: (a) => (
                <>
                  {a.appearance.openingStatementUrl ? <a href={a.appearance.openingStatementUrl} rel="noreferrer">opening statement</a> : null}
                  {a.appearance.openingStatementUrl && a.appearance.truthInTestimonyUrl ? " · " : null}
                  {a.appearance.truthInTestimonyUrl ? <a href={a.appearance.truthInTestimonyUrl} rel="noreferrer">truth in testimony form</a> : null}
                </>
              ),
            },
          ]}
        />
        <p className="dim" style={{ fontSize: 12 }}>sworn status shows "unknown" where the hearing record does not say.</p>
      </Section>

      <Section n={2} title={`claims made here · ${claims.length}`} id="claims">
        {claims.length ? <><ClaimLedger rows={claims} /><ClaimLedgerNotes /></> : <p className="dim">no claim on the board is dated to this hearing.</p>}
      </Section>
    </main>
  );
}
