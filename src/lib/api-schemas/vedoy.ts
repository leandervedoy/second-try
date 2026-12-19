import { z } from "zod/v4";

export const CATEGORIES = ["Phones", "Laptops", "Tablets", "Audio", "Cameras", "Gaming", "Wearables", "Accessories"] as const;
// The three condition grades; expo/lib/vedoy.ts holds the same names with their explanations.
export const CONDITIONS = ["Like new", "Used", "Damaged"] as const;

// How the shop list can be ordered.
export const LISTING_SORTS = ["newest", "price_asc", "price_desc"] as const;

const timestamp = z.iso.datetime({ offset: true });

export const Listing = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string(),
  price: z.number(),
  category: z.string(),
  condition: z.string(),
  imageUrl: z.string().nullable(),
  status: z.enum(["available", "reserved", "sold"]),
  isExample: z.boolean(),
  saved: z.boolean(),
  createdAt: timestamp,
  // Set when the item has (or had) a bidding round; null for a fixed-price item. `price` is then the starting price.
  bidding: z
    .object({
      endsAt: timestamp,
      open: z.boolean(),
      highestBid: z.number().nullable(),
      bidCount: z.number(),
      minNextBid: z.number(),
      // The caller holds the highest bid.
      leading: z.boolean(),
    })
    .nullable(),
});

export const SavedSearch = z.object({
  id: z.uuid(),
  name: z.string(),
  q: z.string().nullable(),
  category: z.string().nullable(),
  conditions: z.array(z.string()),
  minPrice: z.number().nullable(),
  maxPrice: z.number().nullable(),
  availableOnly: z.boolean(),
  sort: z.enum(LISTING_SORTS),
  createdAt: timestamp,
});

export const RequestStatus = z.enum(["received", "approved", "declined", "arrived", "listed", "sold", "paid"]);

export const SellRequest = z.object({
  id: z.uuid(),
  title: z.string(),
  category: z.string(),
  condition: z.string(),
  description: z.string(),
  askingPrice: z.number().nullable(),
  imageUrl: z.string().nullable(),
  // Every photo of the item, the main one first.
  imageUrls: z.array(z.string()),
  status: RequestStatus,
  sharePercent: z.number(),
  // The price Vedoy proposed when accepting the item; the seller decides whether to send it in.
  proposedPrice: z.number().nullable(),
  shippingCost: z.number().nullable(),
  shopPrice: z.number().nullable(),
  salePrice: z.number().nullable(),
  payoutAmount: z.number().nullable(),
  staffNote: z.string().nullable(),
  contactEmail: z.string().nullable(),
  createdAt: timestamp,
});
