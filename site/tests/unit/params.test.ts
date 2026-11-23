import { describe, expect, it } from "vitest";
import { bool, int, one, oneOf, withParam } from "@/lib/params";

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
