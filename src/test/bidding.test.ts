import { describe, expect, it } from "vitest";

import { biddingState, minNextBid } from "@/lib/bidding";

describe("bidding round", () => {
  it("takes the starting price as the first bid", () => {
    expect(minNextBid(2000, null)).toBe(2000);
  });
  it("needs each later bid to be at least 50 kr above the highest", () => {
    expect(minNextBid(2000, 2000)).toBe(2050);
    expect(minNextBid(2000, 3490)).toBe(3540);
  });
  const now = new Date("2026-12-19T12:00:00Z");
  it("is open until the deadline", () => {
    expect(biddingState("2026-12-19T12:00:01Z", now, 0)).toBe("open");
    expect(biddingState("2026-12-19T12:00:00Z", now, 3)).not.toBe("open");
  });
  it("goes to the highest bidder when it ends with bids", () => {
    expect(biddingState("2026-12-18T12:00:00Z", now, 1)).toBe("won");
  });
  it("is a fixed-price item again when it ends without bids, or never had a round", () => {
    expect(biddingState("2026-12-18T12:00:00Z", now, 0)).toBe("unsold");
    expect(biddingState(null, now, 0)).toBe("none");
  });
});
