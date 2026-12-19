import type { ListListingsOutput, ListMySellRequestsOutput } from "./api.gen";

export type Listing = ListListingsOutput["listings"][number];
export type SellRequest = ListMySellRequestsOutput["requests"][number];

export const CATEGORIES = ["Phones", "Laptops", "Tablets", "Audio", "Cameras", "Gaming", "Wearables", "Accessories"] as const;
// The three condition grades, best first; the backend accepts the same names (src/lib/api-schemas/vedoy.ts).
export const CONDITIONS = ["Like new", "Used", "Damaged"] as const;
export type Condition = (typeof CONDITIONS)[number];

// `share` is the seller's usual share for the grade, in percent. It is guidance shown before sending in:
// staff still set each item's share themselves, anywhere inside SHARE_MIN_PERCENT–SHARE_MAX_PERCENT.
export const CONDITION_INFO: Record<Condition, { grade: number; detail: string; price: string; share: readonly [number, number] }> = {
  "Like new": { grade: 1, detail: "Barely used, with almost no marks or damage.", price: "Highest shop price", share: [65, 80] },
  Used: { grade: 2, detail: "Used, but nothing is cracked, scratched or broken.", price: "Lower shop price", share: [45, 65] },
  Damaged: { grade: 3, detail: "Cracked or broken. The more damage, the more it lowers the price and your share.", price: "Lowest shop price", share: [30, 45] },
};

// Who pays to get the item to Vedoy, in one sentence, wherever the app explains sending in.
export const SHIPPING_NOTE = "Vedoy pays the shipping to us up front. The cost is taken out of your share once your item sells.";

export const LISTING_SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
] as const;
export type ListingSort = (typeof LISTING_SORTS)[number]["value"];

// Where the contact buttons send people.
export const CONTACT_EMAIL = "hei@vedoystudio.no";

// A bid must beat the highest by this much; the backend enforces it (src/lib/bidding.ts).
export const BID_STEP = 50;

/** How long until a bidding round ends, in words: "2 days 4 hours left", "35 min left", "Ended". */
export function timeLeft(endsAt: string, now: number = Date.now()): string {
  const minutes = Math.floor((new Date(endsAt).getTime() - now) / 60_000);
  if (minutes < 0) return "Ended";
  if (minutes < 1) return "Under a minute left";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (days > 0) return `${plural(days, "day")}${hours > 0 ? ` ${plural(hours, "hour")}` : ""} left`;
  if (hours > 0) return `${plural(hours, "hour")}${minutes % 60 > 0 ? ` ${minutes % 60} min` : ""} left`;
  return `${minutes} min left`;
}

export function conditionInfo(condition: string) {
  return CONDITION_INFO[condition as Condition] as (typeof CONDITION_INFO)[Condition] | undefined;
}

// How many photos a sent-in item can carry; the backend allows the same number (src/routes/api/public/sell-requests.ts).
export const MAX_PHOTOS = 3;

// Vedoy sets each item's seller share within these bounds; the backend holds the same numbers (src/lib/payout.ts).
export const SHARE_MIN_PERCENT = 30;
export const SHARE_MAX_PERCENT = 80;

export function kr(amount: number): string {
  return `${Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} kr`;
}

// The loop a sent-in item travels, in order.
export const STEPS = ["received", "approved", "arrived", "listed", "sold", "paid"] as const;

const STATUS_TEXT: Record<string, { label: string; detail: string }> = {
  received: { label: "We're looking at it", detail: "You'll see here whether we can take it." },
  approved: { label: "Send it to us", detail: "We'd like to sell this. Pack it well and send it in." },
  declined: { label: "Not this time", detail: "Sorry, we can't sell this item." },
  arrived: { label: "Being cleaned and checked", detail: "It has arrived. We're getting it ready for the shop." },
  listed: { label: "In the shop", detail: "It's for sale now." },
  sold: { label: "Sold", detail: "Your share is on its way." },
  paid: { label: "Paid out", detail: "Thanks for giving it a second try." },
};

export function statusText(status: string) {
  return STATUS_TEXT[status] ?? { label: "In progress", detail: "" };
}
