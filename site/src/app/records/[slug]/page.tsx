import type { Metadata } from "next";
import { cache } from "react";
import { pageMeta } from "@/lib/meta";
import { notFound, permanentRedirect } from "next/navigation";
import { CiteBox } from "@/components/CiteBox";
import { DocViewer } from "@/components/DocViewer";
import { Ledger } from "@/components/Ledger";
import { PageSources } from "@/components/PageSources";
import { ProvenanceLine } from "@/components/ProvenanceLine";
import { RecordDescription } from "@/components/RecordDescription";
import { NotArchived, Redacted } from "@/components/Redacted";
import { StatuteText } from "@/components/StatuteText";
import { Section } from "@/components/Section";
import { SummaryBlock } from "@/components/SummaryBlock";
import { VerdictBadge } from "@/components/VerdictBadge";
import { VideoPlayer } from "@/components/VideoPlayer";
import { YouTubeEmbed, youtubeId } from "@/components/YouTubeEmbed";
import { getDb } from "@/db/client";
import { COLLECTIONS, SITE_NAME, SITE_URL } from "@/lib/config";
import { mediaBaseUrl } from "@/lib/env";
import { formatBytes, formatDuration, formatIncidentDate, pad2, plural, sameWords } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { getRecord } from "@/lib/queries/records";
import { RECORD_NOTES } from "@/lib/recordNotes";

type Params = { params: Promise<{ slug: string }> };

const loadRecord = cache((slug: string) => getRecord(getDb(), slug));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadRecord(slug);
  if (!data) return { title: "not found" };
  const r = data.record;
  const title = r.recordKey && r.recordKey !== r.title ? `${r.title} · ${r.recordKey}` : r.title;
  return pageMeta(title, `/records/${slug}`, r.description);
}

export default async function RecordPage({ params }: Params) {
  const { slug } = await params;
  const data = await loadRecord(slug);
  if (!data) {
    // Links pasted at the end of a sentence arrive with the punctuation attached.
    const trimmed = decodeURIComponent(slug).replace(/[.,;:)\]]+$/, "");
    if (trimmed && trimmed !== slug) permanentRedirect(`/records/${trimmed}`);
    notFound();
  }
  const { record: r, media, documents, dvids, claims, summaries, pages, related, prev, next } = data;
  const base = mediaBaseUrl();
  const summaryByDoc = new Map(summaries.map((s) => [s.subjectId, s]));
  const analyses = related.filter((l) => l.assessment);
  const others = related.filter((l) => !l.assessment);
  const isVideo = (m: (typeof media)[number]) => m.kind === "video" || m.kind === "audio_video" || (m.status === "external" && !!youtubeId(m.officialUrl));
  const firstVideo = media.find(isVideo);
  const primaryMedia = firstVideo ?? media.find((m) => m.path) ?? media[0] ?? null;
  const note = RECORD_NOTES[r.slug];

  const releaseLink = r.releaseTranche != null
    ? <a href={`/releases/${r.releaseTranche}`}>tranche {pad2(r.releaseTranche)}</a>
    : <a href={`/records?collection=${r.collection}`} rel="nofollow">{COLLECTIONS[r.collection ?? ""]?.short ?? "other release"}</a>;
  const facts: [string, React.ReactNode][] = [
    ["id", r.recordKey ?? "none published"],
    ...(r.recordIdRaw && r.recordIdRaw !== r.recordKey ? [["published id", r.recordIdRaw] as [string, React.ReactNode]] : []),
    ["agency", r.agency],
    ["type", r.type?.toLowerCase()],
    ["released", <>{releaseLink}{r.releaseDate ? <> · {r.releaseDate}</> : null}</>],
    // NARA, CIA and UK catalogues give the document's or file's date, not an event date.
    [COLLECTIONS[r.collection ?? ""]?.dated ? "dated" : "incident", formatIncidentDate(r)],
    ["location", r.location],
    ["redactions", r.redacted ? <><Redacted width={4} label="redacted" /> marked as redacted</> : "none marked"],
    ["pdf pairing", r.pdfPairing],
    ["video pairing", r.videoPairing],
    ["virin", r.virin],
  ];
  const primarySha = media.find((m) => m.status === "hosted" && m.sha256)?.sha256 ?? null;
  const recordUrl = `${SITE_URL}/records/${r.slug}`;
  const citation = [
    r.agency ? `${r.agency}.` : null,
    `"${r.title.replace(/[.\s]+$/, "")}."`,
    r.recordKey ? `${r.recordKey}.` : null,
    r.releaseDate ? `Released ${r.releaseDate}.` : null,
    r.officialUrl ? `Official copy: ${r.officialUrl}.` : null,
    `Archived by ${SITE_NAME}: ${recordUrl}.`,
    primarySha ? `SHA-256: ${primarySha}.` : null,
    `Accessed ${new Date().toISOString().slice(0, 10)}.`,
  ].filter(Boolean).join(" ");

  const showDocumentsSection =
    documents.length > 1 ||
    documents.some((d) => summaryByDoc.has(String(d.id)) || !d.hasText);

  let sectionNum = 0;
  const nextSection = () => ++sectionNum;

  return (
    <main>
      <div className="crumbs dim">
        <a href="/records">records</a> / {releaseLink} / {r.recordKey ?? r.slug}
      </div>
      <h1>{r.title}</h1>

      <section className={media.length ? "record-dossier" : "record-dossier single-col"} id="file" aria-label="Record dossier">
        <div className="record-primary">
          {!media.length ? (
            <NotArchived officialUrl={r.officialUrl} note={COLLECTIONS[r.collection ?? ""]?.held}
              linkLabel={COLLECTIONS[r.collection ?? ""]?.heldLink} />
          ) : null}
          {media.map((m) => {
            const label = `${r.title}${m.role === "variant" ? ` (${m.filename})` : ""}`;
            const src = m.path ? mediaUrl(base, m.path) : null;
            const yt = m.status === "external" ? youtubeId(m.officialUrl) : null;
            return (
              <div key={m.id} className="media-item">
                {m.role === "variant" ? <p className="dim">also on file: {m.filename}</p> : null}
                {yt && m.officialUrl ? (
                  <YouTubeEmbed id={yt} title={label} url={m.officialUrl} />
                ) : !src ? (
                  <NotArchived officialUrl={m.officialUrl} note={m.notes} />
                ) : m.kind === "pdf" ? (
                  <DocViewer src={src} bytes={m.bytes} title={label} pages={documents.find((d) => d.filename === m.filename)?.pdfPages} />
                ) : m.kind === "text" ? (
                  <StatuteText src={src} bytes={m.bytes} />
                ) : m.kind === "image" ? (
                  <figure className="image">
                    <img src={src} alt={r.imageAlt ?? r.title} loading="lazy" />
                    <figcaption><a href={src} download>download</a> · {formatBytes(m.bytes)}</figcaption>
                  </figure>
                ) : (
                  <VideoPlayer src={src} poster={dvids?.thumbnail} bytes={m.bytes} officialUrl={m.officialUrl} label={label} />
                )}
                {m !== primaryMedia ? <ProvenanceLine media={m} /> : null}
                <PageSources pages={pages.filter((p) => p.mediaId === m.id)} source={m.sourceKind === "archives-nz" ? "archives-nz" : "nara"} />
              </div>
            );
          })}
          {analyses.length ? (
            <div className="analysis">
              <h3>AARO&apos;s analysis</h3>
              {analyses.map((l) => (
                <div key={l.slug} className="analysis-item">
                  <p><a href={`/records/${l.slug}`}>{l.title}</a> <span className="dim">· {l.relation}</span></p>
                  <p>{l.assessment}</p>
                </div>
              ))}
              <p className="dim">summarised from AARO&apos;s own wording; the report gives its data and method.</p>
            </div>
          ) : null}
        </div>

        <aside className="record-aside" id="record" aria-label="Record summary and metadata">
          {r.description ? (
            <div>
              <div className="aside-k">
                <span>official summary</span>
                {r.releaseTranche != null ? <span>war.gov listing</span> : null}
              </div>
              <RecordDescription text={r.description} />
            </div>
          ) : null}

          <div>
            <div className="aside-k"><span>record details</span></div>
            <table className="facts">
              <tbody>
                {facts.filter(([, v]) => v != null && v !== "").map(([k, v]) => (
                  <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
                ))}
                {r.officialUrl ? (
                  <tr>
                    <th scope="row">{COLLECTIONS[r.collection ?? ""]?.heldLink ?? "official page"}</th>
                    <td><a href={r.officialUrl} rel="noreferrer">{new URL(r.officialUrl).host} ↗</a></td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          {primaryMedia ? (
            <div>
              <div className="aside-k"><span>provenance &amp; integrity</span></div>
              <ProvenanceLine media={primaryMedia} />
            </div>
          ) : null}
        </aside>
      </section>

      {note ? (
        <Section n={nextSection()} title="context from our research" id="context" aside={<>{note.date} · editorial note</>}>
          <div className="analysis research-note">
            {note.body}
            <p className="dim">written by the editor of this archive, not part of the released record.</p>
          </div>
        </Section>
      ) : null}

      {showDocumentsSection ? (
        <Section n={nextSection()} title="documents" id="documents">
          {documents.map((d) => {
            const s = summaryByDoc.get(String(d.id));
            return (
              <div key={d.id} className="doc-entry">
                <div>
                  {d.filename}{" "}
                  <span className="dim">
                    · {d.pdfPages != null ? plural(d.pdfPages, "page") : "? pages"} · {formatBytes(d.bytes)}
                    {d.hasText ? "" : " · image-only scan, no text layer"}
                  </span>
                </div>
                {s ? <SummaryBlock summary={s} sourceLabel={d.filename} pages={d.pdfPages} />
                  : !d.hasText ? <p className="dim">no summary: image-only scan.</p> : null}
              </div>
            );
          })}
        </Section>
      ) : null}

      {dvids ? (
        <Section n={nextSection()} title="dvids entry" id="dvids">
          <table className="facts">
            <tbody>
              <tr><th scope="row">title</th><td>{dvids.title}</td></tr>
              <tr><th scope="row">published</th><td>{dvids.datePublished?.slice(0, 10) ?? dvids.date}</td></tr>
              <tr><th scope="row">duration</th><td>{formatDuration(dvids.duration)}</td></tr>
              {dvids.url ? <tr><th scope="row">page</th><td><a href={dvids.url} rel="noreferrer">dvidshub.net ↗</a></td></tr> : null}
            </tbody>
          </table>
          {dvids.description && !sameWords(dvids.description, r.description) ? (
            <details className="dvids-desc">
              <summary>dvids description (worded differently from the release text)</summary>
              <p className="mid">{dvids.description}</p>
            </details>
          ) : null}
        </Section>
      ) : null}

      {claims.length ? (
        <Section n={nextSection()} title="claims citing this record" id="claims">
          <Ledger
            rows={claims}
            rowKey={(c) => c.claimId}
            columns={[
              { key: "date", label: "date", className: "nowrap", render: (c) => c.claimDate ?? "undated" },
              { key: "quote", label: "claim", className: "main", render: (c) => <a href={`/claims/${c.claimId}`}>{c.quoteText.length > 140 ? `${c.quoteText.slice(0, 140)}…` : c.quoteText}</a> },
              { key: "status", label: "status", render: (c) => <VerdictBadge status={c.verificationStatus} /> },
            ]}
          />
        </Section>
      ) : null}

      {others.length ? (
        <Section n={nextSection()} title="related records" id="related">
          <table className="fates related">
            <tbody>
              {others.map((l) => (
                <tr key={l.slug}>
                  <td><a href={`/records/${l.slug}`}>{l.title}</a> <span className="dim">· {COLLECTIONS[l.collection ?? ""]?.short ?? "war.gov"}</span></td>
                  <td className="dim">{l.relation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      ) : null}

      <Section
        n={nextSection()}
        title="cite this record"
        id="cite"
        aside={claims.length === 0 ? "0 claims cite this record" : undefined}
      >
        <CiteBox text={citation} title={r.title} recordUrl={recordUrl} />
      </Section>

      <nav className="pager" aria-label="Tranche neighbours">
        {prev ? (
          <a href={`/records/${prev.slug}`}>
            <span aria-hidden="true">←</span>
            <span className="pager-title">{prev.title}</span>
          </a>
        ) : <span />}
        {next ? (
          <a className="pager-next" href={`/records/${next.slug}`}>
            <span className="pager-title">{next.title}</span>
            <span aria-hidden="true">→</span>
          </a>
        ) : <span />}
      </nav>
    </main>
  );
}
