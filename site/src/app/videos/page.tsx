import type { Metadata } from "next";
import { AsciiArt } from "@/components/AsciiArt";
import { Facet, Pager } from "@/components/Facets";
import { Redacted } from "@/components/Redacted";
import { shortTitle } from "@/components/RecordLedger";
import { VideoThumb } from "@/components/VideoThumb";
import { getDb } from "@/db/client";
import { COLLECTIONS } from "@/lib/config";
import { mediaBaseUrl } from "@/lib/env";
import { formatDuration, formatIncidentDateShort, pad2 } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { int, one, oneOf, type SearchParams } from "@/lib/params";
import { listVideos, VIDEO_SORTS, videoFacets, type VideoItem } from "@/lib/queries/videos";
import { OTHER_REGION, REGION_KEYS, REGIONS } from "@/lib/regions";

export const metadata: Metadata = { title: "videos" };

const KINDS = ["VID", "AUD"] as const;

function releaseLabel(v: { releaseTranche: number | null; collection: string | null }) {
  return v.releaseTranche != null ? `T${pad2(v.releaseTranche)}` : COLLECTIONS[v.collection ?? ""]?.short ?? "other";
}

function VideoCard({ v, base }: { v: VideoItem; base: string }) {
  const title = v.videoTitle ?? shortTitle(v.title);
  return (
    <li className="vcard">
      <a href={`/records/${v.slug}#file`}>
        <span className="vthumb">
          <VideoThumb src={v.thumbnail} videoSrc={!v.thumbnail && v.mediaPath ? mediaUrl(base, v.mediaPath) : null} label={v.type === "AUD" ? "audio" : "video"} />
          {v.duration != null ? <span className="vdur">{formatDuration(v.duration)}</span> : null}
          {v.type === "AUD" ? <span className="vkind">audio</span> : null}
        </span>
        <span className="vkey">{v.recordKey ?? v.slug}{v.redacted ? <> <Redacted width={2} label="contains redactions" /></> : null}</span>
        <span className="vtitle">{title}</span>
      </a>
      <span className="vmeta">
        {formatIncidentDateShort(v)} · {v.location ?? "location not stated"} · {releaseLabel(v)}
      </span>
    </li>
  );
}

// "release" is either a tranche number or a collection key.
function releaseFilter(v: string | undefined): { tranche?: number; collection?: string } {
  if (v && /^\d{1,2}$/.test(v)) return { tranche: Number(v) };
  if (v && v in COLLECTIONS) return { collection: v };
  return {};
}

export default async function VideosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const db = getDb();
  const filters = {
    kind: oneOf(sp, "kind", KINDS),
    agency: one(sp, "agency"),
    ...releaseFilter(one(sp, "release")),
    decade: int(sp, "decade"),
    region: oneOf(sp, "region", REGION_KEYS),
    sort: oneOf(sp, "sort", VIDEO_SORTS),
    page: int(sp, "page"),
  };
  const base = mediaBaseUrl();
  const [result, f] = await Promise.all([listVideos(db, filters), videoFacets(db)]);
  const sorted = <K,>(m: Map<K, number>, by: (a: [K, number], b: [K, number]) => number) => [...m].sort(by);

  return (
    <main>
      <h1 className="page-h">videos</h1>
      <p className="lede">
        every video and audio recording archived here: {f.total} in all, from the PURSUE releases plus the three Navy videos the Department of Defense released in 2020. each one opens on its
        record page with the player, the official source, and any claims that cite it. filters stack; the url keeps them.
      </p>
      <div className="facets">
        <Facet name="region" label="region" sp={sp} path="/videos"
          options={[...REGIONS, OTHER_REGION].map((r) => ({ value: r.key, label: r.label, n: f.regions.get(r.key) ?? 0 }))} />
        <Facet name="decade" label="incident" sp={sp} path="/videos"
          options={sorted(f.decades, (a, b) => a[0] - b[0]).map(([d, n]) => ({ value: d, label: `${d}s`, n }))} />
        <Facet name="release" label="release" sp={sp} path="/videos"
          options={[
            ...sorted(f.tranches, (a, b) => b[0] - a[0]).map(([t, n]) => ({ value: t, label: `T${pad2(t)}`, n })),
            ...[...f.collections].map(([c, n]) => ({ value: c, label: COLLECTIONS[c]?.short ?? c, n })),
          ]} />
        <Facet name="agency" label="source" sp={sp} path="/videos"
          options={sorted(f.agencies, (a, b) => b[1] - a[1]).map(([a, n]) => ({ value: a, n }))} />
        <Facet name="kind" label="kind" sp={sp} path="/videos"
          options={[{ value: "VID", label: "video", n: f.kinds.get("VID") ?? 0 }, { value: "AUD", label: "audio", n: f.kinds.get("AUD") ?? 0 }]} />
        <Facet name="sort" label="sort" sp={sp} path="/videos" allLabel="newest release"
          options={[{ value: "incident", label: "incident date" }, { value: "longest", label: "longest" }, { value: "shortest", label: "shortest" }]} />
      </div>
      {result.rows.length ? (
        <>
          <ul className="vgrid">
            {result.rows.map((v) => <VideoCard key={v.slug} v={v} base={base} />)}
          </ul>
          <Pager page={result.page} pages={result.pages} sp={sp} path="/videos" total={result.total} noun="recordings" />
          <p className="dim notes">
            * incident date corrected from the published one; see the record. {f.undated} recordings have no usable
            incident date and appear only without a decade filter. stills are loaded from DVIDS where it has one.
          </p>
        </>
      ) : (
        <div className="nosignal">
          <AsciiArt piece="tv-static" label="no signal" />
          <p>no recording matches these filters. <a href="/videos">clear them</a>.</p>
        </div>
      )}
    </main>
  );
}
