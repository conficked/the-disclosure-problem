import { describe, expect, it } from "vitest";
import { extractPageRef } from "@/lib/queries/claims";
import {
  apiError,
  apiJson,
  boolParam,
  intParam,
  parseClaimFilters,
  parseRecordFilters,
  parseSearchKind,
  renderRssFeed,
  xmlEscape,
} from "@/lib/api";

describe("api parameter parsing", () => {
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

  it("parses record filters safely", () => {
    const f = parseRecordFilters(new URLSearchParams("collection=faa-uap&year=2025&hosted=1&sort=incident&page=2"));
    expect(f).toEqual({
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
    });
    expect(parseRecordFilters(new URLSearchParams("sort=bogus")).sort).toBeUndefined();
  });

  it("parses claim filters and ignores unknown verdicts", () => {
    const f = parseClaimFilters(new URLSearchParams("status=contradicted&person=david-grusch&evidenceState=has_evidence&page=3"));
    expect(f.status).toBe("contradicted");
    expect(f.person).toBe("david-grusch");
    expect(f.evidenceState).toBe("has_evidence");
    expect(f.page).toBe(3);
    expect(parseClaimFilters(new URLSearchParams("status=bogus")).status).toBeUndefined();
  });

  it("validates search kinds", () => {
    expect(parseSearchKind("scan")).toBe("scan");
    expect(parseSearchKind("record")).toBe("record");
    expect(parseSearchKind("invalid")).toBeUndefined();
    expect(parseSearchKind(null)).toBeUndefined();
  });
});

describe("api responses and RSS rendering", () => {
  it("sets cache and CORS headers on JSON responses", async () => {
    const ok = apiJson({ ok: true }, 200, 300);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toContain("application/json");
    expect(ok.headers.get("cache-control")).toBe("public, max-age=300, s-maxage=300");
    expect(ok.headers.get("access-control-allow-origin")).toBe("*");
    expect(await ok.json()).toEqual({ ok: true });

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
});
