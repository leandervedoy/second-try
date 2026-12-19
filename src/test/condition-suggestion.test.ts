import { describe, expect, it } from "vitest";

import { parseSuggestion, REASON_MAX } from "@/lib/condition-suggestion";

describe("parseSuggestion", () => {
  it("accepts each of Vedoy's three grades", () => {
    for (const condition of ["Like new", "Used", "Damaged"]) {
      expect(parseSuggestion(JSON.stringify({ condition, reason: "Because." }))).toEqual({ condition, reason: "Because." });
    }
  });

  it("rejects a grade Vedoy does not use", () => {
    expect(parseSuggestion(JSON.stringify({ condition: "Good", reason: "Looks fine." }))).toBeNull();
    expect(parseSuggestion(JSON.stringify({ condition: "used", reason: "Looks fine." }))).toBeNull();
  });

  it("rejects an answer without a reason or that is not JSON", () => {
    expect(parseSuggestion(JSON.stringify({ condition: "Used", reason: "  " }))).toBeNull();
    expect(parseSuggestion("Used")).toBeNull();
  });

  it("keeps the reason short", () => {
    const result = parseSuggestion(JSON.stringify({ condition: "Damaged", reason: "x".repeat(600) }));
    expect(result?.reason.length).toBe(REASON_MAX);
  });
});
