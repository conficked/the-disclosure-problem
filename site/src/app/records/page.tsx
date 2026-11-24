import type { Metadata } from "next";
import { Facet, Pager } from "@/components/Facets";
import { LedgerNotes, RecordLedger } from "@/components/RecordLedger";
import { AsciiArt } from "@/components/AsciiArt";
import { getDb } from "@/db/client";
import { COLLECTIONS } from "@/lib/config";
import { pad2 } from "@/lib/format";
import { bool, int, one, oneOf, type SearchParams } from "@/lib/params";
import { listRecords, recordFacets } from "@/lib/queries/records";
import { listReleases } from "@/lib/queries/releases";

export const metadata: Metadata = { title: "records" };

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
  const [result, facets, releases] = await Promise.all([listRecords(db, filters), recordFacets(db), listReleases(db)]);
  const decades = new Map<number, number>();
  for (const y of facets.years) {
    if (y.value == null) continue;
    const d = Math.floor(y.value / 10) * 10;
    decades.set(d, (decades.get(d) ?? 0) + y.n);
  }

  return (
    <main>
      <h1 className="page-h">records</h1>
      <p className="lede">every record in the PURSUE releases, plus the three Navy videos released in 2020, the National Archives' UAP records collection, the CIA reading room's UFO collection, the DIA's AAWSAP records, the FBI's UFO file, the sections of U.S. law on UAP, Defense Department FOIA releases, footage published outside official channels, and catalogue entries for UK and Canadian government UFO files, each labeled with where it came from. ids are derived and dates corrected where needed. filters stack; the url keeps them.</p>
      <div className="facets">
        <Facet name="tranche" label="tranche" sp={sp} path="/records"
          options={[...releases].reverse().map((r) => ({ value: r.tranche, label: pad2(r.tranche), n: r.recordCount }))} />
        <Facet name="collection" label="also" sp={sp} path="/records"
          options={facets.collections.map((c) => ({ value: c.value!, label: COLLECTIONS[c.value!]?.short ?? c.value!, n: c.n }))} />
        <Facet name="type" label="type" sp={sp} path="/records"
          options={facets.types.map((t) => ({ value: t.value!, label: t.value!.toLowerCase(), n: t.n }))} />
        <Facet name="agency" label="agency" sp={sp} path="/records"
          options={facets.agencies.map((a) => ({ value: a.value!, n: a.n }))} />
        <Facet name="decade" label="incident" sp={sp} path="/records"
          options={[...decades].sort((a, b) => a[0] - b[0]).map(([d, n]) => ({ value: d, label: `${d}s`, n }))} />
        <Facet name="hosted" label="file" sp={sp} path="/records"
          options={[{ value: 1, label: "archived" }, { value: 0, label: "not yet archived" }]} />
        <Facet name="redacted" label="redactions" sp={sp} path="/records"
          options={[{ value: 1, label: "marked" }, { value: 0, label: "none marked" }]} />
        <Facet name="featured" label="featured" sp={sp} path="/records"
          options={[{ value: 1, label: "featured by war.gov" }]} />
        <Facet name="sort" label="sort" sp={sp} path="/records" allLabel="release"
          options={[{ value: "incident", label: "incident year" }, { value: "title", label: "title" }]} />
      </div>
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
