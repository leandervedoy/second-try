// Bidding rounds. The database enforces the same step when a bid is placed (public.place_bid).
export const BID_STEP = 50;
// How long staff can let a round run, in days.
export const MAX_BIDDING_DAYS = 14;

/** The lowest bid accepted next: the starting price for the first bid, then the highest bid plus the step. */
export function minNextBid(startPrice: number, highestBid: number | null): number {
  return highestBid === null ? startPrice : highestBid + BID_STEP;
}

/**
 * Where an item's bidding round stands: "open" while bids are taken, "won" once it ended with at least one bid
 * (the item is held for the highest bidder), "unsold" when it ended without bids (it is a fixed-price item again).
 */
export function biddingState(endsAt: string | null, now: Date, bidCount: number): "none" | "open" | "won" | "unsold" {
  if (!endsAt) return "none";
  if (new Date(endsAt).getTime() > now.getTime()) return "open";
  return bidCount > 0 ? "won" : "unsold";
}
