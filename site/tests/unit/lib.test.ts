import { describe, expect, it } from "vitest";
import { bar, barChart, padEnd } from "@/lib/ascii";
import { excerpt, formatBytes, formatDuration, formatIncidentDate, formatIncidentDateShort } from "@/lib/format";
import { mediaUrl, playerKind } from "@/lib/media";
import { hrefFor, toFtsQuery } from "@/lib/queries/search";

describe("ascii", () => {
  it("bars are fixed width", () => {
    for (const v of [0, 1, 7, 33, 50, 99, 100]) expect([...bar(v, 100, 20)].length).toBe(20);
    expect(bar(100, 100, 4)).toBe("████");
    expect(bar(0, 100, 4)).toBe("░░░░");
    expect(bar(5, 0, 3)).toBe("░░░");
  });
  it("barChart aligns labels and values", () => {
    const lines = barChart([{ label: "a", value: 10 }, { label: "bbb", value: 5 }], { width: 4 });
    expect(lines).toEqual(["a    ████  10", "bbb  ██░░   5"]);
  });
  it("pads by code point", () => {
    expect(padEnd("[✓]", 5)).toBe("[✓]  ");
  });
});

describe("format", () => {
  it("bytes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(3212901468)).toBe("2.99 GB");
    expect(formatBytes(null)).toBe("—");
  });
  it("duration", () => {
    expect(formatDuration(5.4)).toBe("0:05");
    expect(formatDuration(3725)).toBe("1:02:05");
  });
  it("incident dates by status", () => {
    const base = { incidentDatePublished: "2065-06-09", incidentDate: "1965-06-09", incidentYear: 1965 };
    expect(formatIncidentDate({ ...base, incidentDateStatus: "pivot_fixed" }))
      .toBe("1965-06-09 (published as 2065, corrected to 1965)");
    expect(formatIncidentDate({ incidentDatePublished: "Late 2025", incidentDate: null, incidentYear: 2025, incidentDateStatus: "free_text" }))
      .toBe("Late 2025");
    expect(formatIncidentDate({ incidentDatePublished: "N/A", incidentDate: null, incidentYear: null, incidentDateStatus: "none" }))
      .toBe("not stated");
    const added = { incidentDatePublished: null, incidentDate: "1952", incidentYear: 1952 };
    expect(formatIncidentDateShort({ ...added, incidentDateStatus: "estimated" })).toBe("c. 1952");
    expect(formatIncidentDateShort({ ...added, incidentDate: "1967-07-07", incidentYear: 1967, incidentDateStatus: "document" }))
      .toBe("1967-07-07 doc");
    expect(formatIncidentDateShort({ ...added, incidentDate: "2022-05", incidentYear: 2022, incidentDateStatus: "stated" })).toBe("2022-05");
  });
});

describe("media", () => {
  it("joins base and path", () => {
    expect(mediaUrl("https://m.example/", "/08/a.pdf")).toBe("https://m.example/08/a.pdf");
  });
  it("player kind follows mime", () => {
    expect(playerKind("video/mp4")).toBe("video");
    expect(playerKind("application/pdf")).toBe("pdf");
    expect(playerKind(null)).toBe("other");
  });
});

describe("search query sanitizing", () => {
  it("quotes tokens and keeps prefixes", () => {
    expect(toFtsQuery("radar")).toBe('"radar"');
    expect(toFtsQuery("rad*")).toBe('"rad"*');
    expect(toFtsQuery("DOW-UAP-PR019")).toBe('"DOW-UAP-PR019"');
  });
  it("neutralizes FTS syntax", () => {
    expect(toFtsQuery('title:x OR "y')).toBe('"title:x" "OR" "y"');
    expect(toFtsQuery("  ")).toBeNull();
    expect(toFtsQuery("NEAR(a b)")).toBe('"NEAR(a" "b"');
    expect(toFtsQuery("go fast")).toBe('("go" "fast") OR "gofast"');
    expect(toFtsQuery("go-fast")).toBe('("go-fast") OR "gofast"');
    expect(toFtsQuery("tic tac video")).toBe('("tic" "tac" "video") OR "tictacvideo"');
    expect(toFtsQuery("UFO")).toBe('("UFO" OR "ovni" OR "ovnis")');
    expect(toFtsQuery("sighting radar")).toBe('(("sighting" OR "avistamient"* OR "avvistament"* OR "observation"* OR "observac"*) AND "radar") OR "sightingradar"');
    expect(toFtsQuery("rad* site")).toBe('"rad"* "site"');
  });
  it("links each kind", () => {
    expect(hrefFor("document", "dow-uap-d001")).toBe("/records/dow-uap-d001");
    expect(hrefFor("person", "david-fravor")).toBe("/people/david-fravor");
  });
});

describe("excerpt", () => {
  it("keeps the opening when a sentence contains an initialism", () => {
    const text = "This is a report the U.S. Military uses. U.S. services often use them. A third sentence follows here.";
    expect(excerpt(text, 80)).toBe("This is a report the U.S. Military uses. U.S. services often use them.");
  });
  it("does not split after a title", () => {
    expect(excerpt("Dr. Nolan said so. Then more.", 20)).toBe("Dr. Nolan said so.");
  });
  it("cuts one long sentence at a word", () => {
    expect(excerpt("one two three four five", 12)).toBe("one two…");
  });
});
