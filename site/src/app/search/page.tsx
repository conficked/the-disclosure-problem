import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import { AsciiArt } from "@/components/AsciiArt";
import { Facet } from "@/components/Facets";
import { VideoThumb } from "@/components/VideoThumb";
import { getBlueBookDb, getDb } from "@/db/client";
import { mediaBaseUrl } from "@/lib/env";
import { formatDuration } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { one, oneOf, type SearchParams } from "@/lib/params";
import { hrefFor, search, SEARCH_KINDS, searchScans, type ScanHit, type SearchHit, type SearchKind } from "@/lib/queries/search";

export const metadata: Metadata = pageMeta("search", "/search", "full-text search across UAP records, documents and claims in the archive.");

// snippet() marks hits with ‹ ›; split on them instead of trusting any HTML in the indexed text.
function Snippet({ text }: { text: string }) {
  const parts = text.split(/[‹›]/);
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>))}</>;
}

const TYPE_LABELS: Record<string, string> = { VID: "video", AUD: "audio", IMG: "image", PDF: "record", FILE: "archive file", LAW: "law", CREC: "congressional record", DIET: "diet minutes", HANSARD: "hansard" };
const KIND_LABELS: Partial<Record<SearchKind, string>> = { person: "people", video: "videos & audio", scan: "Blue Book scans" };

function hitLabel(h: SearchHit): string {
  if (h.kind === "record") return TYPE_LABELS[h.recordType ?? ""] ?? "record";
  return h.kind;
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const q = one(sp, "q") ?? "";
  const kind = oneOf(sp, "kind", SEARCH_KINDS);
  const base = mediaBaseUrl();
  const db = getDb();
  const [{ hits, textHits, counts }, scans] = q
    ? await Promise.all([search(db, q, kind), !kind || kind === "scan" ? searchScans(getBlueBookDb(), db, q, kind ? 50 : 5) : null])
    : [{ hits: [], textHits: [], counts: {} as Record<string, number> }, null];
  if (scans) counts.scan = scans.files;
  const textShown = new Set(textHits.map((h) => `${h.ref}:${h.title}`));
  return (
    <main>
      <h1 className="page-h">search</h1>
      <form className="search-form" action="/search" role="search">
        <label htmlFor="q" className="dim">query</label>
        <input id="q" name="q" defaultValue={q} placeholder="radar, Fravor, DOW-UAP-PR019, rad*" autoFocus={!q} />
        {kind ? <input type="hidden" name="kind" value={kind} /> : null}
        <button className="btn" type="submit">[ search ]</button>
      </form>
      {q ? (
        <>
          <div className="facets">
            <Facet name="kind" label="in" sp={sp} path="/search" options={SEARCH_KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] ?? `${k}s`, n: counts[k] ?? 0 }))} />
          </div>

          {textHits.length ? (
            <section className="text-hits" aria-labelledby="text-hits-h">
              <h2 id="text-hits-h" className="dim">in the documents' text · <a href={`/search?q=${encodeURIComponent(q)}&kind=document`}>all {counts.document} matches</a></h2>
              <ol className="hits">
                {textHits.map((h) => (
                  <li key={`${h.ref}:${h.title}`}>
                    <div>
                      <a href={hrefFor(h.kind, h.ref)}>{h.recordTitle ?? h.ref}</a> <span className="dim">{h.title}</span>
                      <p><Snippet text={h.snippet} /></p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {scans?.hits.length ? (
            <section className={kind ? undefined : "text-hits"} aria-labelledby="scan-hits-h">
              <h2 id="scan-hits-h" className="dim">
                in the Blue Book scans · {scans.pages} {scans.pages === 1 ? "page" : "pages"} in {scans.files} {scans.files === 1 ? "file" : "files"}
                {kind ? (scans.files > scans.hits.length ? `, best page of the first ${scans.hits.length} shown` : "") : <> · <a href={`/search?q=${encodeURIComponent(q)}&kind=scan`}>all</a></>}
                {" "}· machine-read text, check the scan
              </h2>
              <ol className="hits">
                {scans.hits.map((h: ScanHit) => (
                  <li key={h.slug}>
                    <div>
                      <a href={`/records/${h.slug}#page=${h.page}`}>{h.title ?? h.slug}</a> <span className="dim">page {h.page}</span>
                      <p><Snippet text={h.snippet} /></p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {hits.length ? (
            <ol className="hits">
              {hits.filter((h) => !textShown.has(`${h.ref}:${h.title}`)).map((h) => (
                <li key={`${h.kind}:${h.ref}:${h.title}`} className={h.thumbnail !== undefined ? "hit-media" : undefined}>
                  {h.thumbnail !== undefined ? (
                    <a className="vthumb" href={hrefFor(h.kind, h.ref)} tabIndex={-1} aria-hidden="true">
                      <VideoThumb src={h.thumbnail ?? null} videoSrc={h.mediaPath ? mediaUrl(base, h.mediaPath) : null} label={hitLabel(h)} />
                      {h.duration != null ? <span className="vdur">{formatDuration(h.duration)}</span> : null}
                    </a>
                  ) : null}
                  <div>
                    {h.kind === "document" && h.recordTitle ? (
                      <><span className="dim">{hitLabel(h)}</span> <a href={hrefFor(h.kind, h.ref)}>{h.recordTitle}</a> <span className="dim">{h.title}</span></>
                    ) : (
                      <><span className="dim">{hitLabel(h)}</span> <a href={hrefFor(h.kind, h.ref)}>{h.title}</a></>
                    )}
                    <p><Snippet text={h.snippet} /></p>
                  </div>
                </li>
              ))}
            </ol>
          ) : null}
          {!hits.length && !textHits.length && !scans?.hits.length ? (
            <div className="nosignal">
              <AsciiArt piece="tv-static" label="no signal" />
              <p>nothing on file matches “{q}”{kind ? ` in ${KIND_LABELS[kind] ?? `${kind}s`}` : ""}.</p>
            </div>
          ) : null}
        </>
      ) : (
        <p className="dim">searches record titles and descriptions (videos included), the text of documents (scans included, through machine-read text), every page of the Project Blue Book scans, claims, findings, people, and hearings. words match their stems; end a word with * for a prefix.</p>
      )}
    </main>
  );
}
