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
import {
  CHANNEL_CATEGORY_LABEL,
  MONETIZATION_STATUS_LABEL,
  getPersonProfile,
  personInitials,
  safeHost,
} from "@/lib/peopleProfiles";
import { getPerson } from "@/lib/queries/people";

type Params = { params: Promise<{ personId: string }> };

const loadPerson = cache((personId: string) => getPerson(getDb(), personId));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { personId } = await params;
  const data = await loadPerson(personId);
  if (!data) return { title: "not found" };
  const { person: p, claims, appearances } = data;
  const prof = getPersonProfile(personId);
  const counts = [
    claims.total ? `${claims.total} UAP ${claims.total === 1 ? "claim" : "claims"} checked against primary records` : "",
    appearances.length ? `${appearances.length} congressional hearing ${appearances.length === 1 ? "appearance" : "appearances"}` : "",
  ].filter(Boolean).join(", ");
  const desc = prof?.summary ?? `${p.name}: ${p.affiliation}.${counts ? ` ${counts}.` : ""}`;
  return pageMeta(claims.total ? `${p.name}: UAP claims` : p.name, `/people/${personId}`, desc);
}

export default async function PersonPage({ params }: Params) {
  const { personId } = await params;
  const data = await loadPerson(personId);
  if (!data) notFound();
  const { person: p, claims, mix, appearances, posts, cited } = data;
  const prof = getPersonProfile(personId);
  const rolesText = p.roles.split(",").map((r) => r.trim().replace(/_/g, " ")).join(", ");
  const eduText = prof?.education.length ? prof.education.map((e) => e.label).join("; ") : null;

  const facts: [string, React.ReactNode][] = [
    ...(p.aliases ? [["also", p.aliases] as [string, React.ReactNode]] : []),
    ["roles", rolesText],
    ...(p.affiliation ? [["affiliation", p.affiliation] as [string, React.ReactNode]] : []),
    ...(prof?.born ? [["born", prof.born] as [string, React.ReactNode]] : []),
    ...(eduText ? [["education", eduText] as [string, React.ReactNode]] : []),
    ...(p.xHandle ? [["x", <a key="x" href={`https://x.com/${p.xHandle}`} rel="noreferrer">@{p.xHandle}</a>] as [string, React.ReactNode]] : []),
    ...(prof?.website ? [["website", <a key="web" href={prof.website} rel="noreferrer">{safeHost(prof.website)} ↗</a>] as [string, React.ReactNode]] : []),
    ...(p.primarySourceUrl ? [["source", <a key="src" href={p.primarySourceUrl} rel="noreferrer">{safeHost(p.primarySourceUrl)} ↗</a>] as [string, React.ReactNode]] : []),
  ];

  const hasAffOrWorks = Boolean(prof && (prof.affiliations.length || prof.keyWorks.length));
  const hasDisputedOrLegal = Boolean(prof && (prof.controversies.length || prof.legal.length));
  const hasNotesOrCollisions = Boolean(prof && (prof.openQuestions.length || prof.nameCollisions.length));

  let n = 0;
  return (
    <main>
      <div className="crumbs dim"><a href="/people">people</a> / {p.name}</div>
      <JsonLd data={{
        "@type": "ProfilePage", url: `${SITE_URL}/people/${p.personId}`,
        mainEntity: {
          "@type": "Person", name: p.name, description: prof?.summary ?? p.affiliation,
          ...(p.aliases ? { alternateName: p.aliases } : {}),
          ...(p.xHandle ? { sameAs: [`https://x.com/${p.xHandle}`] } : {}),
        },
      }} />

      <section className="person-intro" aria-label="Person overview">
        <div className="person-head">
          <div className="person-avatar-slot">
            {prof?.portrait ? (
              <img className="avatar-bw" src={prof.portrait.src} alt={p.name} />
            ) : (
              <div className="avatar-bw avatar-mono" aria-hidden="true">{personInitials(p.name)}</div>
            )}
          </div>
          <div className="person-title-slot">
            <h1>{p.name}</h1>
          </div>
          {prof?.summary ? <p className="person-summary">{prof.summary}</p> : null}
        </div>

        <dl className="person-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>

        {p.notes ? <p className="notes">{p.notes}</p> : null}
      </section>

      {claims.total ? (
        <Section n={++n} title={`claims · ${claims.total}`} id="claims" aside={claims.total > claims.rows.length ? <a href={`/claims?person=${p.personId}`} rel="nofollow">all on the board →</a> : undefined}>
          <AsciiBar label={`${p.name}'s claims by status`} rows={mix.map((m) => ({ label: `${VERDICTS[m.status as Verdict]?.glyph ?? "[ ]"} ${m.status}`, value: m.n }))} width={24} />
          <details className="person-collapse">
            <summary>
              {claims.total > claims.rows.length
                ? `show ${claims.rows.length} of ${claims.total} claims`
                : `show ${claims.total === 1 ? "1 claim" : `all ${claims.total} claims`}`}
            </summary>
            <div className="person-collapse-body">
              <ClaimLedger rows={claims.rows} showPerson={false} />
              <ClaimLedgerNotes />
            </div>
          </details>
        </Section>
      ) : null}

      {prof?.career.length ? (
        <Section n={++n} title="career & timeline" id="career">
          <div className="person-list">
            {prof.career.map((c, i) => (
              <div key={i} className="person-list-row">
                <span className="person-list-date">{c.date || "undated"}</span>
                <span className="person-list-text">{c.text}</span>
              </div>
            ))}
          </div>
        </Section>
      ) : null}

      {hasAffOrWorks && prof ? (
        <Section n={++n} title={prof.affiliations.length && prof.keyWorks.length ? "affiliations & key works" : prof.affiliations.length ? "affiliations" : "key works"} id="works">
          <div className={prof.affiliations.length && prof.keyWorks.length ? "person-two-col" : ""}>
            {prof.affiliations.length ? (
              <div>
                <div className="person-subk">affiliations</div>
                <ul className="person-bullets">
                  {prof.affiliations.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
            ) : null}
            {prof.keyWorks.length ? (
              <div>
                <div className="person-subk">key works</div>
                <div className="person-works">
                  {prof.keyWorks.map((w, i) => (
                    <div key={i} className="person-work-row">
                      <span className="person-list-date">{w.year || ""}</span>
                      <span className="person-list-text">
                        {w.title}
                        {w.kind ? <span className="dim"> ({w.kind})</span> : null}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </Section>
      ) : null}

      {prof?.monetization ? (
        <Section
          n={++n}
          title="monetization & public filings"
          id="monetization"
          aside={MONETIZATION_STATUS_LABEL[prof.monetization.status] ?? prof.monetization.status.replace(/_/g, " ")}
        >
          <div className="person-prose">
            {prof.monetization.summary ? <p>{prof.monetization.summary}</p> : null}

            {prof.monetization.publicFilings.length ? (
              <div className="person-filings-wrap">
                <div className="person-subk">public filings</div>
                <div className="person-filings">
                  {prof.monetization.publicFilings.map((f, i) => (
                    <div key={i} className="person-filing">
                      <div className="person-filing-head">
                        <span className="person-prose-title">{f.entity}</span>
                        <span className="dim">{f.filing}{f.period && !f.filing.includes(f.period) ? ` · ${f.period}` : ""}</span>
                      </div>
                      <div className="person-filing-amt">{f.amount}</div>
                      {f.detail ? (
                        <p>
                          {f.detail}
                          {f.source ? <> <a href={f.source} rel="noreferrer">{safeHost(f.source)} ↗</a></> : null}
                        </p>
                      ) : f.source ? (
                        <p><a href={f.source} rel="noreferrer">{safeHost(f.source)} ↗</a></p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {prof.monetization.revenueChannels.length ? (
              <div className="person-channels-wrap">
                <div className="person-subk">commercial &amp; media channels</div>
                <div className="person-channels">
                  {prof.monetization.revenueChannels.map((c, i) => (
                    <div key={i} className="person-channel-row">
                      <span className="person-cat">{CHANNEL_CATEGORY_LABEL[c.category] ?? c.category.replace(/_/g, " ")}</span>
                      <div className="person-channel-body">
                        <span className="person-channel-item">{c.item}</span>
                        {c.period ? <span className="dim"> · {c.period}</span> : null}
                        {c.detail ? <div className="person-channel-detail">{c.detail}{c.source ? <> <a href={c.source} rel="noreferrer">{safeHost(c.source)} ↗</a></> : null}</div> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {prof.monetization.notes ? <p className="dim person-mon-notes">{prof.monetization.notes}</p> : null}
          </div>
        </Section>
      ) : null}

      {hasDisputedOrLegal && prof ? (
        <Section
          n={++n}
          title={prof.controversies.length && prof.legal.length ? "disputed points & legal record" : prof.controversies.length ? "disputed points" : "public legal record"}
          id="record"
        >
          <div className="person-prose">
            {prof.controversies.map((c, i) => (
              <div key={i} className="person-prose-item">
                {c.title ? <div className="person-prose-title">{c.title}</div> : null}
                <p>
                  {c.detail}
                  {c.source ? <> <a href={c.source} rel="noreferrer">{safeHost(c.source)} ↗</a></> : null}
                </p>
              </div>
            ))}
            {prof.legal.length ? (
              <div className="person-legal-wrap">
                {prof.controversies.length ? <div className="person-subk">public legal record</div> : null}
                {prof.legal.map((l, i) => (
                  <div key={i} className="person-legal">
                    <div className="person-prose-title">{l.case}</div>
                    <p>
                      {l.detail}
                      {l.source ? <> <a href={l.source} rel="noreferrer">{safeHost(l.source)} ↗</a></> : null}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </Section>
      ) : null}

      {cited.length ? (
        <Section n={++n} title={`records behind these claims · ${cited.length}`} id="records">
          {cited.length > 5 ? (
            <details className="person-collapse person-collapse-flush">
              <summary>show all {cited.length} cited records</summary>
              <div className="person-collapse-body">
                <Ledger
                  rows={cited}
                  rowKey={(r) => r.slug}
                  columns={[
                    { key: "record", label: "record", className: "main", render: (r) => <a href={`/records/${r.slug}`}>{r.title}</a> },
                    { key: "n", label: "claims citing it", className: "nowrap", render: (r) => r.n },
                  ]}
                />
                <p className="ledger-notes">records on file that one or more of these claims cite as a source.</p>
              </div>
            </details>
          ) : (
            <>
              <Ledger
                rows={cited}
                rowKey={(r) => r.slug}
                columns={[
                  { key: "record", label: "record", className: "main", render: (r) => <a href={`/records/${r.slug}`}>{r.title}</a> },
                  { key: "n", label: "claims citing it", className: "nowrap", render: (r) => r.n },
                ]}
              />
              <p className="ledger-notes">records on file that one or more of these claims cite as a source.</p>
            </>
          )}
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
          <details className="person-collapse person-collapse-flush">
            <summary>show {posts.length === 1 ? "1 archived post" : `all ${posts.length} archived posts`}</summary>
            <div className="person-collapse-body">
              <ul className="posts">
                {posts.map((x) => (
                  <li key={x.postId}>
                    <span className="dim">{x.createdAt?.slice(0, 10)}</span> <a href={x.postUrl} rel="noreferrer">view on x ↗</a>
                    <p>{x.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        </Section>
      ) : null}

      {prof && (prof.sources.length || hasNotesOrCollisions) ? (
        <section className="person-disclosures" aria-label="Profile sources and research notes">
          {prof.sources.length ? (
            <details className="lede-more">
              <summary>
                profile sources ({prof.sources.length}){prof.portrait ? " & portrait credit" : ""}
              </summary>
              <div className="lede-more-body">
                {prof.sources.map((s) => (
                  <p key={s.url}>
                    <a href={s.url} rel="noreferrer">{s.title}</a>
                    {s.tier ? <span className="dim"> [tier {s.tier}]</span> : null}
                  </p>
                ))}
                {prof.portrait ? (
                  <p className="dim">
                    Portrait: {prof.portrait.credit ?? "Public archive"}
                    {prof.portrait.license ? ` (${prof.portrait.license})` : ""}
                    {prof.portrait.sourceUrl ? <> · <a href={prof.portrait.sourceUrl} rel="noreferrer">source ↗</a></> : null}
                  </p>
                ) : null}
              </div>
            </details>
          ) : null}

          {hasNotesOrCollisions ? (
            <details className="lede-more">
              <summary>
                open questions &amp; name collisions ({prof.openQuestions.length + prof.nameCollisions.length})
              </summary>
              <div className="lede-more-body">
                {prof.openQuestions.map((q, i) => <p key={`q-${i}`}>{q}</p>)}
                {prof.nameCollisions.map((c, i) => <p key={`c-${i}`}>{c}</p>)}
              </div>
            </details>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
