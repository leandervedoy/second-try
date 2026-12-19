import { CONDITIONS } from "./api-schemas/vedoy";
import { BID_STEP } from "./bidding";
import { SHARE_MAX_PERCENT, SHARE_MIN_PERCENT } from "./payout";

// The website's wording and small helpers. The phone app holds the same texts in expo/lib/vedoy.ts and
// expo/lib/policies.ts: change them together, so the website and the phone never tell customers different things.

export type Condition = (typeof CONDITIONS)[number];

export const CONDITION_INFO: Record<Condition, { grade: number; detail: string; price: string; share: readonly [number, number] }> = {
  "Like new": { grade: 1, detail: "Barely used, with almost no marks or damage.", price: "Highest shop price", share: [65, 80] },
  Used: { grade: 2, detail: "Used, but nothing is cracked, scratched or broken.", price: "Lower shop price", share: [45, 65] },
  Damaged: { grade: 3, detail: "Cracked or broken. The more damage, the more it lowers the price and your share.", price: "Lowest shop price", share: [30, 45] },
};

export function conditionInfo(condition: string) {
  return CONDITIONS.find((c) => c === condition) ? CONDITION_INFO[condition as Condition] : undefined;
}

export const SHIPPING_NOTE = "Vedoy pays the shipping to us up front. The cost is taken out of your share once your item sells.";

export const SORT_LABELS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
] as const;

export const CONTACT_EMAIL = "hei@vedoystudio.no";
export const MAX_PHOTOS = 3;

export function kr(amount: number): string {
  return `${Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} kr`;
}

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

export const HOW_SEND_IN = [
  { title: "Tell us what you have", body: "Photos and a few words about the wear are enough." },
  { title: "We propose a price and your share", body: "You choose whether to send it in." },
  { title: "Send it to us", body: SHIPPING_NOTE },
  { title: `Get ${SHARE_MIN_PERCENT}–${SHARE_MAX_PERCENT}% when it sells`, body: "A better condition means a higher price and a bigger share." },
] as const;

export type Policy = { id: string; title: string; sections: readonly (readonly [string, string])[] };

export const POLICIES: readonly Policy[] = [
  {
    id: "buying",
    title: "Buying from Vedoy",
    sections: [
      ["Who you buy from", "Every item in the shop is sold by Vedoy. We have cleaned and tested it, and the description tells you what we fixed and any marks or faults we know about."],
      ["Reserving an item", "Reserving holds the item for you. We then email you to arrange payment and delivery. If we don't hear back from you within a few days, the item goes back in the shop."],
      ["Bidding rounds", `Some items are sold in a bidding round with a deadline. The first bid must be at least the starting price, and each later bid at least ${BID_STEP} kr above the highest. A bid is binding: if yours is the highest when the round ends, the item is held for you and we email you to arrange payment and delivery.`],
      ["Prices", "Prices are in Norwegian kroner. Any delivery cost is agreed with you before you pay."],
      ["Questions about an order", "Reply to the email we sent you about the item and we will help you."],
    ],
  },
  {
    id: "returns",
    title: "Returns",
    sections: [
      ["Changed your mind", "You can return an item within 14 days of receiving it and get your money back. Send it back in the condition you received it."],
      ["Not as described", "If an item doesn't work as the description said, tell us as soon as you notice. We repair it, replace it or give you your money back."],
      ["How to return", "Reply to the email we sent you about the item. We tell you where to send it and refund you once it has arrived."],
    ],
  },
  {
    id: "send-in",
    title: "Sending in an item",
    sections: [
      ["What we take", "Used tech we believe we can sell. You tell us what you have, and we answer whether we can take it before you send anything."],
      ["Our proposal, your choice", "When we accept your item we propose a selling price and your share of it. You see both before anything is sent, and you choose whether to send the item in."],
      ["Your share", `Your share of the sale price is between ${SHARE_MIN_PERCENT}% and ${SHARE_MAX_PERCENT}%. It follows the condition: usually ${CONDITIONS.map((c) => `${CONDITION_INFO[c].share[0]}–${CONDITION_INFO[c].share[1]}% for ${c}`).join(", ")}. A better condition also gives a higher shop price.`],
      ["Shipping", SHIPPING_NOTE],
      ["Before you send it", "Only send items you own. Sign out of your accounts, remove locks and erase your personal data. We also erase anything we find on the device."],
      ["What we do with it", "We clean it, test it, fix what we can and set the price it is sold for in the shop."],
      ["Getting paid", "Once your item has sold we email you to pay out your share, minus the shipping we paid to get it here."],
      ["If it can't be sold", "If the item isn't as described when it arrives, or it doesn't sell, we contact you to agree on what happens to it."],
    ],
  },
  {
    id: "privacy",
    title: "Privacy",
    sections: [
      ["What we store", "Your email address and password (the password is stored encrypted), the items you save or reserve, and the items you send in to Vedoy with their photo and description."],
      ["What we use it for", "To run your account, to contact you about an item you reserved or sent in, and to pay you your share when your item sells."],
      ["Who sees it", "Only you and Vedoy staff. We don't sell your information or use it for advertising."],
      ["Deleting your data", "You can delete your account under Account. That removes your account and saved items. Items already sent to Vedoy are kept until they are sold and paid out."],
    ],
  },
];
