import { describe, expect, it } from "vitest";

import { hasSearchTerms } from "@/lib/saved-search";

describe("saving a search", () => {
  it("needs something that narrows the shop", () => {
    expect(hasSearchTerms({})).toBe(false);
    expect(hasSearchTerms({ sort: "price_asc" })).toBe(false);
    expect(hasSearchTerms({ q: "   " })).toBe(false);
    expect(hasSearchTerms({ conditions: [] })).toBe(false);
  });
  it("accepts a word, a category, a grade, a price or hiding reserved items", () => {
    expect(hasSearchTerms({ q: "iphone" })).toBe(true);
    expect(hasSearchTerms({ category: "Phones" })).toBe(true);
    expect(hasSearchTerms({ conditions: ["Used"] })).toBe(true);
    expect(hasSearchTerms({ maxPrice: 3000 })).toBe(true);
    expect(hasSearchTerms({ minPrice: 0 })).toBe(true);
    expect(hasSearchTerms({ availableOnly: true })).toBe(true);
  });
});
