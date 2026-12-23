import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/meta";
import { BREAKDOWN_VERDICTS } from "@/lib/config";
import { Ledger } from "@/components/Ledger";
import { RangeBar } from "@/components/RangeBar";
import { Section } from "@/components/Section";
import { ClaimLedger } from "@/components/ClaimLedger";
import { getDb } from "@/db/client";
import { getBreakdown } from "@/lib/queries/breakdowns";
import { claimsByIds } from "@/lib/queries/claims";

type Params = { params: Promise<{ breakdownId: string }> };

const load = cache((id: string) => getBreakdown(getDb(), id));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const b = await load((await params).breakdownId);
  if (!b) return { title: "not found" };
  return pageMeta(b.title, `/breakdowns/${b.id}`, `site analysis: ${b.verdict_line}`);
}

export default async function BreakdownPage({ params }: Params) {
  const b = await load((await params).breakdownId);
  if (!b) notFound();
  const claims = await claimsByIds(getDb(), b.claims);
  const v = BREAKDOWN_VERDICTS[b.verdict];
  return (
    <main>
      <div className="crumbs dim"><a href="/breakdowns">breakdowns</a> / {b.analysed}</div>
      <p className="site-analysis-tag">site analysis · not an official finding</p>
      <h1>{b.title}</h1>
      <p className="lede">
        <span className="verdict" title={v.definition}><span className="g" aria-hidden="true">{v.glyph}</span>{v.label}</span>
        {" "}· {b.verdict_line}
      </p>
      <table className="facts">
        <tbody>
          <tr><th scope="row">case</th><td><a href={`/cases/${b.case}`}>{b.case}</a></td></tr>
          <tr><th scope="row">video</th><td>{b.records.map((s, i) => <span key={s}>{i ? ", " : ""}<a href={`/records/${s}`}>{s}</a></span>)}</td></tr>
          <tr><th scope="row">{b.official.body}</th><td>{b.official.finding ? <a href={`/findings/${b.official.finding}`}>{b.official.line}</a> : <span className="dim">{b.official.line}</span>}</td></tr>
          <tr><th scope="row">analysed</th><td>{b.analysed}</td></tr>
        </tbody>
      </table>

      <Section n={1} title="results" id="results">
        <RangeBar rows={b.results} label={`${b.title} results with error bands`} />
        <p className="dim">█ central value · ▒ band from rounding and input errors · · axis</p>
        {b.sensitivity.length ? <ul className="plain">{b.sensitivity.map((s) => <li key={s}>{s}</li>)}</ul> : null}
      </Section>

      <Section n={2} title={`inputs · ${b.inputs.length}`} id="inputs">
        <Ledger
          rows={b.inputs}
          rowKey={(i) => i.name}
          columns={[
            { key: "name", label: "input", className: "nowrap", render: (i) => i.name },
            { key: "value", label: "value", className: "main", render: (i) => i.value },
            { key: "kind", label: "kind", tag: "kind", render: (i) => <span className={i.kind === "assumed" ? "dim" : undefined}>{i.kind}</span> },
            { key: "source", label: "source", render: (i) => i.source || <span className="dim">none</span> },
          ]}
        />
      </Section>

      <Section n={3} title="assumptions and math" id="method">
        <ul className="plain">{b.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
        <pre className="math">{b.math.join("\n")}</pre>
        <p className="dim">reproduce: <code>python3 -I {b.script}</code></p>
      </Section>

      <Section n={4} title="other readings" id="compare">
        <Ledger
          rows={b.comparisons}
          rowKey={(c) => c.who}
          columns={[
            { key: "who", label: "who", className: "nowrap", render: (c) => c.who },
            { key: "reading", label: "reading", className: "main", render: (c) => c.reading },
            { key: "verdict", label: "verdict", render: (c) => c.verdict },
          ]}
        />
      </Section>

      <Section n={5} title="what would change it" id="change">
        <ul className="plain">{b.would_change.map((w) => <li key={w}>{w}</li>)}</ul>
      </Section>

      <Section n={6} title={`claims it bears on · ${claims.length}`} id="claims">
        {claims.length ? <ClaimLedger rows={claims} /> : <p className="dim">no claim on the board is linked yet.</p>}
        <p className="dim">a breakdown never changes a claim's rating by itself.</p>
      </Section>

      <Section n={7} title="sources" id="sources">
        <ul className="plain">{b.sources.map((s) => <li key={s.url}><a href={s.url} rel="noreferrer">{s.title}</a></li>)}</ul>
      </Section>
    </main>
  );
}
