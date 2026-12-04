import type { Metadata } from "next";
import { cache } from "react";
import { pageMeta } from "@/lib/meta";
import { notFound } from "next/navigation";
import { AsciiBar } from "@/components/AsciiBar";
import { ClaimLedger, ClaimLedgerNotes } from "@/components/ClaimLedger";
import { Ledger } from "@/components/Ledger";
import { JsonLd } from "@/components/JsonLd";
import { Section } from "@/components/Section";
import { getDb } from "@/db/client";
import { SITE_URL, VERDICTS, type Verdict } from "@/lib/config";
import { getPerson } from "@/lib/queries/people";

type Params = { params: Promise<{ personId: string }> };

const loadPerson = cache((personId: string) => getPerson(getDb(), personId));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { personId } = await params;
  const data = await loadPerson(personId);
  if (!data) return { title: "not found" };
  const { person: p, claims, appearances } = data;
  const counts = [
    claims.total ? `${claims.total} UAP ${claims.total === 1 ? "claim" : "claims"} checked against primary records` : "",
    appearances.length ? `${appearances.length} congressional hearing ${appearances.length === 1 ? "appearance" : "appearances"}` : "",
  ].filter(Boolean).join(", ");
  const desc = `${p.name}: ${p.affiliation}.${counts ? ` ${counts}.` : ""}`;
  return pageMeta(claims.total ? `${p.name}: UAP claims` : p.name, `/people/${personId}`, desc);
}

export default async function PersonPage({ params }: Params) {
  const { personId } = await params;
  const data = await loadPerson(personId);
  if (!data) notFound();
  const { person: p, claims, mix, appearances, posts, cited } = data;
  let n = 0;
  return (
    <main>
      <div className="crumbs dim"><a href="/people">people</a> / {p.name}</div>
      <h1>{p.name}</h1>
      <JsonLd data={{
        "@type": "ProfilePage", url: `${SITE_URL}/people/${p.personId}`,
        mainEntity: {
          "@type": "Person", name: p.name, description: p.affiliation,
          ...(p.aliases ? { alternateName: p.aliases } : {}),
          ...(p.xHandle ? { sameAs: [`https://x.com/${p.xHandle}`] } : {}),
        },
      }} />
      <table className="facts">
        <tbody>
          {p.aliases ? <tr><th scope="row">also</th><td>{p.aliases}</td></tr> : null}
          <tr><th scope="row">roles</th><td>{p.roles.split(",").map((r) => r.trim().replace(/_/g, " ")).join(", ")}</td></tr>
          {p.affiliation ? <tr><th scope="row">affiliation</th><td>{p.affiliation}</td></tr> : null}
          {p.xHandle ? <tr><th scope="row">x</th><td><a href={`https://x.com/${p.xHandle}`} rel="noreferrer">@{p.xHandle}</a></td></tr> : null}
          <tr><th scope="row">source</th><td><a href={p.primarySourceUrl} rel="noreferrer">source for this entry</a></td></tr>
        </tbody>
      </table>
      {p.notes ? <p className="notes">{p.notes}</p> : null}

      {claims.total ? (
        <Section n={++n} title={`claims · ${claims.total}`} id="claims" aside={claims.total > claims.rows.length ? <a href={`/claims?person=${p.personId}`}>all on the board</a> : undefined}>
          <AsciiBar label={`${p.name}'s claims by status`} rows={mix.map((m) => ({ label: `${VERDICTS[m.status as Verdict]?.glyph ?? "[ ]"} ${m.status}`, value: m.n }))} width={24} />
          <div style={{ height: 14 }} />
          <ClaimLedger rows={claims.rows} showPerson={false} />
          <ClaimLedgerNotes />
        </Section>
      ) : null}

      {cited.length ? (
        <Section n={++n} title={`records behind these claims · ${cited.length}`} id="records">
          <Ledger
            rows={cited}
            rowKey={(r) => r.slug}
            columns={[
              { key: "record", label: "record", className: "main", render: (r) => <a href={`/records/${r.slug}`}>{r.title}</a> },
              { key: "n", label: "claims citing it", className: "nowrap", render: (r) => r.n },
            ]}
          />
          <p className="dim">records on file that one or more of these claims cite as a source.</p>
        </Section>
      ) : null}

      {appearances.length ? (
        <Section n={++n} title="hearing appearances" id="hearings">
          <Ledger
            rows={appearances}
            rowKey={(a) => String(a.appearance.id)}
            columns={[
              { key: "date", label: "date", className: "nowrap", render: (a) => a.hearing.hearingDate },
              { key: "hearing", label: "hearing", className: "main", render: (a) => <a href={`/hearings/${a.hearing.hearingId}`}>{a.hearing.body}: {a.hearing.title}</a> },
              { key: "role", label: "role", render: (a) => a.appearance.role?.replace(/_/g, " ") },
              { key: "sworn", label: "sworn", tag: "sworn", render: (a) => (a.appearance.sworn === 1 ? "yes" : a.appearance.sworn === 0 ? "no" : "unknown") },
            ]}
          />
        </Section>
      ) : null}

      {posts.length ? (
        <Section n={++n} title={`posts on x · ${posts.length}`} id="posts">
          <ul className="posts">
            {posts.map((x) => (
              <li key={x.postId}>
                <span className="dim">{x.createdAt?.slice(0, 10)}</span> <a href={x.postUrl} rel="noreferrer">view on x</a>
                <p>{x.text}</p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </main>
  );
}
