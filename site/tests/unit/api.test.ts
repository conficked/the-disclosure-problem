import { describe, expect, it } from "vitest";
import { extractPageRef } from "@/lib/queries/claims";
import { searchScans } from "@/lib/queries/search";
import { memoryDb } from "./d1-shim";
import {
  apiError,
  apiJson,
  apiOptions,
  boolParam,
  intParam,
  parseClaimFiltersStrict,
  parseRecordFiltersStrict,
  parseSearchKind,
  renderRssFeed,
  resolveThumbnail,
  splitRoles,
  stripOuterQuotes,
  xmlEscape,
} from "@/lib/api";

describe("api parameter parsing & strict validation", () => {
  it("parses and clamps integer parameters", () => {
    const sp = new URLSearchParams("a=5&b=0&c=999&d=abc&e=");
    expect(intParam(sp, "a", 1, 50)).toBe(5);
    expect(intParam(sp, "b", 1, 50)).toBe(1);
    expect(intParam(sp, "c", 1, 50)).toBe(50);
    expect(intParam(sp, "d", 1, 50)).toBeUndefined();
    expect(intParam(sp, "e", 1, 50)).toBeUndefined();
    expect(intParam(sp, "missing")).toBeUndefined();
  });

  it("parses boolean parameters", () => {
    const sp = new URLSearchParams("t1=1&t2=true&f1=0&f2=false&bad=yes");
    expect(boolParam(sp, "t1")).toBe(true);
    expect(boolParam(sp, "t2")).toBe(true);
    expect(boolParam(sp, "f1")).toBe(false);
    expect(boolParam(sp, "f2")).toBe(false);
    expect(boolParam(sp, "bad")).toBeUndefined();
  });

  it("validates record filters strictly and rejects bad/unknown params", () => {
    const ok = parseRecordFiltersStrict(new URLSearchParams("collection=faa-uap&year=2025&hosted=1&sort=incident&page=2"));
    expect(ok).toEqual({
      ok: true,
      value: {
        tranche: undefined,
        collection: "faa-uap",
        agency: undefined,
        type: undefined,
        year: 2025,
        decade: undefined,
        redacted: undefined,
        featured: undefined,
        hostedMedia: true,
        sort: "incident",
        page: 2,
      },
    });
    expect(parseRecordFiltersStrict(new URLSearchParams("year=abc")).ok).toBe(false);
    expect(parseRecordFiltersStrict(new URLSearchParams("sort=bogus")).ok).toBe(false);
    expect(parseRecordFiltersStrict(new URLSearchParams("page=0")).ok).toBe(false);
    expect(parseRecordFiltersStrict(new URLSearchParams("limit=5")).ok).toBe(false);
  });

  it("validates claim filters strictly and rejects unknown statuses", () => {
    const ok = parseClaimFiltersStrict(new URLSearchParams("status=contradicted&person=david-grusch&evidenceState=has_evidence&page=3"));
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value.status).toBe("contradicted");
      expect(ok.value.person).toBe("david-grusch");
      expect(ok.value.evidenceState).toBe("has_evidence");
      expect(ok.value.page).toBe(3);
    }
    expect(parseClaimFiltersStrict(new URLSearchParams("status=maybe")).ok).toBe(false);
    expect(parseClaimFiltersStrict(new URLSearchParams("page=0")).ok).toBe(false);
    expect(parseClaimFiltersStrict(new URLSearchParams("bogus=1")).ok).toBe(false);
  });

  it("validates search kinds", () => {
    expect(parseSearchKind("scan")).toBe("scan");
    expect(parseSearchKind("record")).toBe("record");
    expect(parseSearchKind("invalid")).toBeUndefined();
    expect(parseSearchKind(null)).toBeUndefined();
  });

  it("normalizes roles, thumbnails, and outer quotes", () => {
    expect(splitRoles("military,congressional_witness, claimant")).toEqual(["military", "congressional_witness", "claimant"]);
    expect(splitRoles(null)).toEqual([]);
    expect(resolveThumbnail("https://media.thedisclosureproblem.com", "previews/abc.jpg")).toBe("https://media.thedisclosureproblem.com/previews/abc.jpg");
    expect(resolveThumbnail("https://media.thedisclosureproblem.com", "https://cdn.example/x.jpg")).toBe("https://cdn.example/x.jpg");
    expect(stripOuterQuotes('""Hello world""')).toBe("Hello world");
    expect(stripOuterQuotes("“Quoted text”")).toBe("Quoted text");
  });
});

describe("api responses, ETag, CORS and RSS rendering", () => {
  it("sets ETag, supports 304 If-None-Match, and handles OPTIONS preflight", async () => {
    const ok = apiJson({ ok: true }, 200, 300);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toContain("application/json");
    expect(ok.headers.get("cache-control")).toBe("public, max-age=300, s-maxage=300");
    expect(ok.headers.get("access-control-allow-origin")).toBe("*");
    const etag = ok.headers.get("etag");
    expect(etag).toMatch(/^W\/"/);
    expect(await ok.json()).toEqual({ ok: true });

    const condReq = new Request("https://thedisclosureproblem.com/api/v1", { headers: { "if-none-match": etag! } });
    const notMod = apiJson({ ok: true }, 200, 300, condReq);
    expect(notMod.status).toBe(304);

    const opt = apiOptions();
    expect(opt.status).toBe(204);
    expect(opt.headers.get("access-control-allow-origin")).toBe("*");
    expect(opt.headers.get("access-control-allow-methods")).toContain("OPTIONS");

    const err = apiError("not found", 404);
    expect(err.status).toBe(404);
    expect(err.headers.get("cache-control")).toBe("no-store");
    expect(await err.json()).toEqual({ error: "not found" });
  });

  it("escapes XML and renders valid RSS 2.0", () => {
    expect(xmlEscape(`a & b <c> "d" 'e'`)).toBe("a &amp; b &lt;c&gt; &quot;d&quot; &apos;e&apos;");
    const xml = renderRssFeed({
      title: "the disclosure problem",
      description: "UAP archive & claims",
      builtAt: "2026-12-12T10:00:00Z",
      items: [
        {
          title: "Release 09 <test>",
          link: "https://thedisclosureproblem.com/releases/9",
          guid: "tdp:release:9",
          category: "release",
          pubDate: "2026-12-11",
          description: "81 records & audio",
        },
      ],
    });
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain("<title>Release 09 &lt;test&gt;</title>");
    expect(xml).toContain("<description>81 records &amp; audio</description>");
    expect(xml).toContain("<pubDate>Fri, 11 Dec 2026 00:00:00 GMT</pubDate>");
  });

  it("extracts page numbers from evidence notes", () => {
    expect(extractPageRef("Checked against IA copy 2026-12-11. p.16.")).toBe(16);
    expect(extractPageRef("See page 42 of the report.")).toBe(42);
    expect(extractPageRef("p. 7, section 2")).toBe(7);
    expect(extractPageRef("No page number here")).toBeNull();
    expect(extractPageRef(null)).toBeNull();
  });

  it("paginates Blue Book scans by distinct file without empty middle pages", async () => {
    // Regression test: file 1 has 20 high-ranking matching pages, files 2-4 have 1 page each.
    // Grouping in SQL before LIMIT/OFFSET guarantees pages 1..4 return all 4 files with no gaps.
    const bb = memoryDb((raw) => {
      raw.exec("CREATE VIRTUAL TABLE bluebook_fts USING fts5(body, tokenize='porter unicode61')");
      const ins = raw.prepare("INSERT INTO bluebook_fts(rowid, body) VALUES (?, ?)");
      for (let p = 1; p <= 20; p++) ins.run(1 * 10000 + p, "orange light orange light orange light");
      for (const f of [2, 3, 4]) ins.run(f * 10000 + 1, "orange light");
    });
    const site = memoryDb((raw) => {
      raw.exec("CREATE TABLE records (slug TEXT PRIMARY KEY, title TEXT NOT NULL)");
      const ins = raw.prepare("INSERT INTO records(slug, title) VALUES (?, ?)");
      for (const f of [1, 2, 3, 4]) ins.run(`bluebook-${f}`, `Blue Book File ${f}`);
    });

    const seen: string[] = [];
    for (let page = 1; page <= 4; page++) {
      const res = await searchScans(bb, site, "orange light", 1, page - 1);
      expect(res.files).toBe(4);
      expect(res.pages).toBe(23);
      expect(res.hits).toHaveLength(1);
      seen.push(res.hits[0].slug);
    }
    expect(new Set(seen).size).toBe(4);
    expect((await searchScans(bb, site, "orange light", 1, 4)).hits).toEqual([]);
  });
});
