import { BID_STEP, CONDITION_INFO, CONDITIONS, SHARE_MAX_PERCENT, SHARE_MIN_PERCENT, SHIPPING_NOTE } from "./vedoy";

export type PolicyId = "buying" | "returns" | "send-in" | "privacy";

export type Policy = { id: PolicyId; title: string; icon: "bag" | "arrow.uturn.backward" | "shippingbox" | "lock"; sections: readonly (readonly [string, string])[] };

// The wording customers read under Account. One entry per policy; the screen in app/policy/[id].tsx draws them all.
export const POLICIES: readonly Policy[] = [
  {
    id: "buying",
    title: "Buying from Vedoy",
    icon: "bag",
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
    icon: "arrow.uturn.backward",
    sections: [
      ["Changed your mind", "You can return an item within 14 days of receiving it and get your money back. Send it back in the condition you received it."],
      ["Not as described", "If an item doesn't work as the description said, tell us as soon as you notice. We repair it, replace it or give you your money back."],
      ["How to return", "Reply to the email we sent you about the item. We tell you where to send it and refund you once it has arrived."],
    ],
  },
  {
    id: "send-in",
    title: "Sending in an item",
    icon: "shippingbox",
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
    icon: "lock",
    sections: [
      ["What we store", "Your email address and password (the password is stored encrypted), the items you save or reserve, and the items you send in to Vedoy with their photo and description."],
      ["What we use it for", "To run your account, to contact you about an item you reserved or sent in, and to pay you your share when your item sells."],
      ["Who sees it", "Only you and Vedoy staff. We don't sell your information or use it for advertising."],
      ["Deleting your data", "You can delete your account under Account. That removes your account and saved items. Items already sent to Vedoy are kept until they are sold and paid out."],
    ],
  },
];
