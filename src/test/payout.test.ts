import { describe, expect, it } from "vitest";

import { isAllowedShare, payoutFor } from "@/lib/payout";

describe("seller payout", () => {
  it("allows a share between 30% and 80% only", () => {
    expect(isAllowedShare(30)).toBe(true);
    expect(isAllowedShare(80)).toBe(true);
    expect(isAllowedShare(29)).toBe(false);
    expect(isAllowedShare(81)).toBe(false);
  });
  it("is the seller's share of the sale price", () => {
    expect(payoutFor(1000, 30)).toBe(300);
    expect(payoutFor(1000, 80)).toBe(800);
    expect(payoutFor(3990, 60)).toBe(2394);
  });
  it("takes the shipping Vedoy paid out of the share", () => {
    expect(payoutFor(1000, 60, 99)).toBe(501);
    expect(payoutFor(1000, 60, 0)).toBe(600);
  });
  it("never goes below zero when shipping is more than the share", () => {
    expect(payoutFor(200, 30, 99)).toBe(0);
  });
  it("rounds to whole kroner", () => {
    expect(payoutFor(695, 60)).toBe(417);
  });
});
