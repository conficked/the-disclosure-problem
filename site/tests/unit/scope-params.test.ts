import { describe, expect, it } from "vitest";
import { bool, int, one, oneOf, withParam } from "@/lib/params";
import { buildScope, renderScope, SCOPE_Y0 } from "@/lib/scope";

describe("scope", () => {
  const points = [
    { tranche: 1, year: 2026, slug: "a", key: "A" },
    { tranche: 1, year: SCOPE_Y0, slug: "b", key: "B" },
    { tranche: 8, year: 1957, slug: "c", key: "C" },
    { tranche: 8, year: null, slug: "d", key: "D" },
    { tranche: 3, year: 2065, slug: "e", key: "E" },
  ];
  const g = buildScope(points, 8, 2026);

  it("plots dated points and counts the rest", () => {
    expect(g.plotted).toBe(3);
    expect(g.undated).toBe(2);
  });

  it("puts tranche 1 north and the oldest year on the rim", () => {
    const [cx, cy] = g.center;
    const [, ry] = g.radius;
    const b = [...g.contacts.values()].find((c) => c.points.some((p) => p.key === "B"))!;
    const y = Math.floor(b.index / g.width);
    expect(y).toBeLessThan(cy);
    expect(Math.abs(cy - y - ry)).toBeLessThanOrEqual(2);
    expect(Math.abs((b.index % g.width) - cx)).toBeLessThanOrEqual(12);
  });

  it("marks the latest tranche", () => {
    const c = [...g.contacts.values()].find((x) => x.points.some((p) => p.key === "C"))!;
    expect(c.latest).toBe(true);
  });

  it("renders a fixed grid of lines", () => {
    const html = renderScope(g, -1, null);
    expect(html.split("\n")).toHaveLength(g.height);
    expect(html).toContain('href="/records/c"');
    expect(html).not.toContain('class="sw"');
    expect(renderScope(g, 1, null)).toContain('class="sw"');
  });
});

describe("params", () => {
  const sp = { tranche: "8", bad: "8; drop", flag: "1", arr: ["x", "y"], page: "3" };
  it("parses safely", () => {
    expect(int(sp, "tranche")).toBe(8);
    expect(int(sp, "bad")).toBeUndefined();
    expect(bool(sp, "flag")).toBe(true);
    expect(one(sp, "arr")).toBe("x");
    expect(oneOf(sp, "tranche", ["8", "9"] as const)).toBe("8");
    expect(oneOf(sp, "tranche", ["1"] as const)).toBeUndefined();
  });
  it("changes one key and resets paging", () => {
    expect(withParam({ tranche: "8", page: "3" }, "type", "PDF", "/records")).toBe("/records?tranche=8&type=PDF");
    expect(withParam({ tranche: "8" }, "tranche", undefined, "/records")).toBe("/records");
    expect(withParam({ q: "x", page: "2" }, "page", 3, "/search")).toBe("/search?q=x&page=3");
  });
});
