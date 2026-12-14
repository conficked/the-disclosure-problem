import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getClaim, listClaims, verificationMix } from "@/lib/queries/claims";
import { getFinding, listFindings } from "@/lib/queries/findings";
import { getHearing, listHearings } from "@/lib/queries/hearings";
import { getPerson, listPeople } from "@/lib/queries/people";
import { getRecord, listRecords, recordFacets } from "@/lib/queries/records";
import { listReleases } from "@/lib/queries/releases";
import { getRecordText, search, searchScans } from "@/lib/queries/search";
import { listVideos, videoFacets } from "@/lib/queries/videos";
import { REGION_KEYS } from "@/lib/regions";
import { testDb } from "./d1-shim";

const built = existsSync(new URL("../../build/site.db", import.meta.url));

describe.skipIf(!built)("queries against build/site.db", () => {
  const db = testDb();

  it("releases", async () => {
    const r = await listReleases(db);
    expect(r).toHaveLength(9);
    expect(r[0].tranche).toBe(9);
    expect(r.reduce((s, x) => s + x.recordCount, 0)).toBe(600);
  });

  it("records ledger filters and pages", async () => {
    const all = await listRecords(db);
    expect(all.total).toBe(16555);
    expect(all.rows).toHaveLength(50);
    const t8 = await listRecords(db, { tranche: 8, type: "PDF" });
    expect(t8.rows.every((r) => r.releaseTranche === 8 && r.type === "PDF")).toBe(true);
    const missing = await listRecords(db, { hostedMedia: false });
    expect(missing.total).toBe(0);
    const f = await recordFacets(db);
    expect(f.agencies[0]).toEqual({ value: "U.S. Air Force", n: 10750 });
    expect(f.agencies).toContainEqual({ value: "Department of War", n: 387 });
    expect(f.agencies).toContainEqual({ value: "CIA", n: 272 });
    expect(f.collections).toEqual(expect.arrayContaining([
      { value: "cia-ufo", n: 244 }, { value: "uk-mod", n: 727 }, { value: "ca-lac", n: 25 }, { value: "dia-aawsap", n: 55 }, { value: "us-law", n: 15 }, { value: "congress-record", n: 46 }, { value: "japan-diet", n: 33 }, { value: "fbi-vault", n: 17 }, { value: "chile-sefaa", n: 1382 }, { value: "argentina-ciae", n: 13 }, { value: "italy-am", n: 31 }, { value: "denmark-flyvevaabnet", n: 4 }, { value: "spain-ea", n: 14 }, { value: "nzdf-ufo", n: 9 }, { value: "nrc-uas", n: 4 }, { value: "uk-hansard", n: 99 }, { value: "ca-hansard", n: 4 }, { value: "eu-parliament", n: 17 }, { value: "germany-bundestag", n: 7 }, { value: "ireland-oireachtas", n: 5 }, { value: "nara-uap", n: 1510 }, { value: "faa-uap", n: 5 }, { value: "nasa-uap", n: 5 }, { value: "osd-js-foia", n: 24 }, { value: "congress-uap", n: 6 }, { value: "other-gov-uap", n: 7 },
    ]));
  });

  it("search finds UK Hansard texts", async () => {
    const r = await search(db, "Rendlesham", "document");
    expect(r.hits.some((h) => h.ref.startsWith("hansard-"))).toBe(true);
  });

  it("search finds foreign-language files from English terms", async () => {
    const r = await search(db, "sighting Pudahuel", "document");
    expect(r.hits.some((h) => h.ref.startsWith("chile-sefaa-"))).toBe(true);
  });

  it("search surfaces videos and joined spellings", async () => {
    const tic = await search(db, "tic tac");
    expect(tic.counts.video).toBe(3);
    const vids = await search(db, "tic tac", "video");
    expect(vids.hits.map((h) => h.ref).sort()).toEqual(["dow-uap-pr065", "dow-uap-pr066", "flir1"]);
    expect(vids.hits.every((h) => h.recordType === "VID" && (h.thumbnail || h.mediaPath) && h.duration != null)).toBe(true);
    for (const q of ["go-fast", "go fast", "gofast"]) {
      const r = await search(db, q, "finding");
      expect(r.hits.map((h) => h.ref)).toContain("aaro-gofast-resolution");
    }
    for (const q of ["gimbal", "go fast", "tic tac", "flir1"]) {
      const v = await search(db, q, "video");
      expect(v.hits.some((h) => ["gimbal", "gofast", "flir1"].includes(h.ref))).toBe(true);
    }
    const doc = await search(db, "gimbal", "document");
    expect(doc.hits.every((h) => h.thumbnail === undefined)).toBe(true);
  });

  it.skipIf(!existsSync(new URL("../../build/bluebook.db", import.meta.url)))("Blue Book scan text: best page per file, with titles", async () => {
    const bb = testDb(new URL("../../build/bluebook.db", import.meta.url).pathname);
    const r = await searchScans(bb, db, "socorro", 50);
    expect(r.files).toBeGreaterThan(r.hits.length - 1);
    expect(r.pages).toBeGreaterThanOrEqual(r.files);
    expect(new Set(r.hits.map((h) => h.slug)).size).toBe(r.hits.length);
    expect(r.hits.map((h) => h.slug)).toContain("bluebook-302532129");
    expect(r.hits.every((h) => h.title && h.page >= 1 && /‹/.test(h.snippet))).toBe(true);
    expect((await searchScans(bb, db, "\"\"")).hits).toEqual([]);
  });

  it("videos list, filters and region buckets", async () => {
    const all = await listVideos(db);
    expect(all.total).toBe(211);
    expect(all.rows).toHaveLength(48);
    expect(all.rows.every((v) => (v.thumbnail || v.mediaPath) && v.duration != null)).toBe(true);
    const navy = await listVideos(db, { collection: "navy-2020" });
    expect(navy.rows.map((v) => v.slug).sort()).toEqual(["flir1", "gimbal", "gofast"]);
    expect(navy.rows.every((v) => v.releaseTranche == null && v.mediaPath?.startsWith("navy-2020/") && v.duration! > 0)).toBe(true);
    const f = await videoFacets(db);
    expect([...f.regions.values()].reduce((a, b) => a + b, 0)).toBe(211);
    let sum = 0;
    for (const region of REGION_KEYS) sum += (await listVideos(db, { region })).total;
    expect(sum).toBe(211);
    const audio = await listVideos(db, { kind: "AUD" });
    expect(audio.total).toBe(20);
    const longest = await listVideos(db, { sort: "longest" });
    expect(longest.rows[0].duration).toBe(5792);
    const space = await listVideos(db, { region: "space", decade: 2020 });
    expect(space.rows.every((v) => ["Low Earth Orbit", "Cislunar Space"].includes(v.location!) && v.incidentYear! >= 2020)).toBe(true);
  });

  it("record detail resolves media, dvids and claims", async () => {
    const r = await getRecord(db, "dow-uap-pr019");
    expect(r?.media[0].kind).toBe("video");
    expect(r?.dvids?.id).toMatch(/^video:/);
    const d186 = await getRecord(db, "dow-uap-d186");
    expect(d186?.claims.length).toBeGreaterThan(0);
    expect(d186?.record.incidentDateStatus).toBe("corrected");
    const gemini = await getRecord(db, "nasa-uap-d003a");
    expect(gemini?.media.map((m) => m.role)).toEqual(["primary", "variant"]);
    expect(await getRecord(db, "nope")).toBeNull();
  });

  it("claims board", async () => {
    const all = await listClaims(db);
    expect(all.total).toBe(387);
    const none = await listClaims(db, { evidenceState: "none" });
    expect(none.rows.every((c) => c.nTotal === 0)).toBe(true);
    const mix = await verificationMix(db);
    expect(mix.reduce((s, m) => s + m.n, 0)).toBe(387);
    const witness = await listClaims(db, { claimType: "first_hand_witness" });
    expect(witness.total).toBeGreaterThan(0);
  });

  it("claim detail groups evidence", async () => {
    const c = await getClaim(db, "david-grusch-2023-us-possesses-uaps");
    expect(c?.person.name).toMatch(/Grusch/);
    expect(c?.records.map((r) => r.slug).sort()).toEqual(["dow-uap-d183", "dow-uap-d186", "nara-330uap000005-released"]);
    expect(Object.keys(c!.evidence)).toEqual(expect.arrayContaining(["supports", "contradicts", "official_finding", "contextual"]));
  });

  it("people, hearings, findings", async () => {
    expect(await listPeople(db)).toHaveLength(58);
    const p = await getPerson(db, "david-fravor");
    expect(p?.claims.total).toBeGreaterThan(0);
    const h = await listHearings(db);
    expect(h).toHaveLength(6);
    const hd = await getHearing(db, "house-oversight-2023-07-26");
    expect(hd?.appearances.length).toBeGreaterThan(0);
    const f = await listFindings(db);
    expect(f).toHaveLength(33);
    const fd = await getFinding(db, "aaro-gofast-resolution");
    expect(fd?.relatedDocument?.table).toBe("aaro_documents");
  });

  it("search", async () => {
    for (const q of ["radar", "Fravor", "Nimitz", "AARO"]) {
      expect((await search(db, q)).hits.length, q).toBeGreaterThan(0);
    }
    const id = await search(db, "DOW-UAP-PR019", "record");
    expect(id.hits[0]?.ref).toBe("dow-uap-pr019");
    expect((await search(db, 'x" OR')).hits).toBeDefined();

    // Paginated search offset returns distinct second page
    const p1 = await search(db, "radar", "document", 5, 0);
    const p2 = await search(db, "radar", "document", 5, 5);
    expect(p1.hits).toHaveLength(5);
    expect(p2.hits).toHaveLength(5);
    expect(p1.hits[0].title).not.toBe(p2.hits[0].title);

    // Full-text lookup for a hosted document
    const txt = await getRecordText(db, null, "nasa-uap-independent-study-team-final-report", { page: 1 });
    expect(txt?.source).toBe("document_text");
    if (txt && txt.source === "document_text") {
      expect(txt.totalChunks).toBeGreaterThan(0);
      expect(txt.chunks[0].text.length).toBeGreaterThan(50);
    }
    expect(await getRecordText(db, null, "nope")).toBeNull();
  });
});
