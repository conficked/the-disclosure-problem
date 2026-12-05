import type { Metadata } from "next";
import { cached } from "@/lib/cached";
import { pageMeta } from "@/lib/meta";
import { FilterPanel, Pager } from "@/components/Facets";
import { LedgerNotes, RecordLedger } from "@/components/RecordLedger";
import { AsciiArt } from "@/components/AsciiArt";
import { getDb } from "@/db/client";
import { COLLECTIONS } from "@/lib/config";
import { pad2 } from "@/lib/format";
import { bool, int, one, oneOf, type SearchParams } from "@/lib/params";
import { listRecords, recordFacets } from "@/lib/queries/records";
import { listReleases } from "@/lib/queries/releases";

export const metadata: Metadata = pageMeta("records", "/records", "every record in the archive, from war.gov, the National Archives, Project Blue Book, AARO, the CIA, DIA, FBI and NSA, Congress, and foreign governments' UFO files, each with its source.");

const SORTS = ["release", "incident", "title"] as const;

export default async function RecordsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const db = getDb();
  const filters = {
    tranche: int(sp, "tranche"),
    collection: oneOf(sp, "collection", Object.keys(COLLECTIONS)),
    agency: one(sp, "agency"),
    type: one(sp, "type"),
    year: int(sp, "year"),
    decade: int(sp, "decade"),
    redacted: bool(sp, "redacted"),
    featured: bool(sp, "featured"),
    hostedMedia: bool(sp, "hosted"),
    sort: oneOf(sp, "sort", SORTS),
    page: int(sp, "page"),
  };
  const [result, facets, releases] = await Promise.all([
    cached(`records:${JSON.stringify(filters)}`, () => listRecords(db, filters)),
    cached("records:facets", () => recordFacets(db)),
    cached("releases", () => listReleases(db)),
  ]);
  const decades = new Map<number, number>();
  let undated = 0;
  for (const y of facets.years) {
    if (y.value == null) {
      undated += y.n;
      continue;
    }
    const d = Math.floor(y.value / 10) * 10;
    decades.set(d, (decades.get(d) ?? 0) + y.n);
  }

  return (
    <main>
      <h1 className="page-h">records</h1>
      <p className="lede">every record in the collection, from war.gov, the National Archives (including Project Blue Book, other Air Force UFO files and presidential library records), AARO, the CIA, DIA, FBI and NSA, U.S. law and the Congressional Record; archives and parliaments in the UK, Canada, New Zealand and Japan; the European Parliament, Germany's Bundestag and Ireland's Dáil; and government UFO files from Chile, Argentina, Italy, Denmark and Spain, plus the NRC's drone sighting records. each one says where it came from, and whether its file is copied here or held at the source.</p>
      <FilterPanel sp={sp} path="/records" total={result.total} noun="records"
        sortDefault="release"
        sort={[{ value: "incident", label: "incident" }, { value: "title", label: "title" }]}
        main={[
          { name: "collection", label: "collection", options: facets.collections.map((c) => ({ value: c.value!, label: COLLECTIONS[c.value!]?.short ?? c.value!, n: c.n })) },
          { name: "type", label: "type", options: facets.types.map((t) => ({ value: t.value!, label: t.value!.toLowerCase(), n: t.n })) },
          { name: "decade", label: "incident", cap: 99, options: [...[...decades].sort((a, b) => a[0] - b[0]).map(([d, n]) => ({ value: d, label: `${d}s`, n })), ...(undated ? [{ value: 0, label: "undated", n: undated }] : [])] },
        ]}
        more={[
          { name: "tranche", label: "tranche", cap: 99, options: [...releases].reverse().map((r) => ({ value: r.tranche, label: pad2(r.tranche), n: r.recordCount })) },
          { name: "agency", label: "agency", options: facets.agencies.map((a) => ({ value: a.value!, n: a.n })) },
          { name: "hosted", label: "file", options: [{ value: 1, label: "archived" }, { value: 0, label: "not yet archived" }] },
          { name: "redacted", label: "redactions", options: [{ value: 1, label: "marked" }, { value: 0, label: "none marked" }] },
          { name: "featured", label: "featured", options: [{ value: 1, label: "featured by war.gov" }] },
        ]} />
      {result.rows.length ? (
        <>
          <RecordLedger rows={result.rows} showTranche showType />
          <Pager page={result.page} pages={result.pages} sp={sp} path="/records" total={result.total} noun="records" />
          <LedgerNotes />
        </>
      ) : (
        <div className="nosignal">
          <AsciiArt piece="tv-static" label="no signal" />
          <p>no record matches these filters. <a href="/records">clear them</a>.</p>
        </div>
      )}
    </main>
  );
}
