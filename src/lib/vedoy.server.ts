import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";
import { biddingState, minNextBid } from "./bidding";
import { payoutFor } from "./payout";

type Db = SupabaseClient<Database>;
type ListingRow = Database["public"]["Tables"]["listings"]["Row"];
type RequestRow = Database["public"]["Tables"]["sell_requests"]["Row"];

const BUCKET = "listing-images";
const DAY = 60 * 60 * 24;

// Photos live in a private bucket nobody can read directly; the phone gets links that work for a day.
// Callers pass only paths from rows the caller was allowed to read, so signing with the privileged client is safe.
export async function signPaths(paths: (string | null)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(paths.filter((p): p is string => !!p))];
  const urls = new Map<string, string>();
  if (wanted.length === 0) return urls;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(wanted, DAY);
  for (const entry of data ?? []) if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
  return urls;
}

export const LISTING_COLUMNS = "id, title, description, price, category, condition, image_path, status, is_example, created_at, bidding_ends_at";

export function toListing(row: Pick<ListingRow, "id" | "title" | "description" | "price" | "category" | "condition" | "image_path" | "status" | "is_example" | "created_at" | "bidding_ends_at">, urls: Map<string, string>, saved: Set<string>, bids: Map<string, BidInfo> = new Map()) {
  const info = bids.get(row.id);
  const state = biddingState(row.bidding_ends_at, new Date(), info?.bid_count ?? 0);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    price: row.price,
    category: row.category,
    condition: row.condition,
    imageUrl: row.image_path ? (urls.get(row.image_path) ?? null) : null,
    // An item whose round ended with bids is held for the highest bidder.
    status: (state === "won" && row.status === "available" ? "reserved" : row.status) as "available" | "reserved" | "sold",
    isExample: row.is_example,
    saved: saved.has(row.id),
    createdAt: new Date(row.created_at).toISOString(),
    bidding: row.bidding_ends_at
      ? { endsAt: new Date(row.bidding_ends_at).toISOString(), open: state === "open", highestBid: info?.highest ?? null, bidCount: info?.bid_count ?? 0, minNextBid: minNextBid(row.price, info?.highest ?? null), leading: info?.is_leading ?? false }
      : null,
  };
}

type BidInfo = { highest: number; bid_count: number; is_leading: boolean };

// Highest bid and bid count for the items that have a bidding round; nothing about who bid.
async function bidInfo(supabase: Db, rows: { id: string; bidding_ends_at: string | null }[]): Promise<Map<string, BidInfo>> {
  const ids = rows.filter((r) => r.bidding_ends_at).map((r) => r.id);
  const out = new Map<string, BidInfo>();
  if (ids.length === 0) return out;
  const { data, error } = await supabase.rpc("listing_bids", { _ids: ids });
  if (error) throw error;
  for (const row of data) out.set(row.listing_id, row);
  return out;
}

export async function savedIds(supabase: Db, userId: string | null): Promise<Set<string>> {
  if (!userId) return new Set();
  const { data, error } = await supabase.from("favorites").select("listing_id").eq("user_id", userId);
  if (error) throw error;
  return new Set(data.map((f) => f.listing_id));
}

export async function listingsOut(supabase: Db, userId: string | null, rows: Parameters<typeof toListing>[0][]) {
  const [urls, saved, bids] = await Promise.all([signPaths(rows.map((r) => r.image_path)), savedIds(supabase, userId), bidInfo(supabase, rows)]);
  return rows.map((row) => toListing(row, urls, saved, bids));
}

export const REQUEST_COLUMNS =
  "id, title, category, condition, description, asking_price, image_path, extra_image_paths, status, share_percent, proposed_price, shipping_cost, sale_price, payout_amount, staff_note, contact_email, created_at, listing_id, listings(price)";

type RequestWithListing = Pick<RequestRow, "id" | "title" | "category" | "condition" | "description" | "asking_price" | "image_path" | "extra_image_paths" | "status" | "share_percent" | "proposed_price" | "shipping_cost" | "sale_price" | "payout_amount" | "staff_note" | "contact_email" | "created_at"> & {
  listings: { price: number } | null;
};

export async function requestsOut(_supabase: Db, rows: RequestWithListing[]) {
  const urls = await signPaths(rows.flatMap((r) => [r.image_path, ...r.extra_image_paths]));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    condition: row.condition,
    description: row.description,
    askingPrice: row.asking_price,
    imageUrl: row.image_path ? (urls.get(row.image_path) ?? null) : null,
    imageUrls: [row.image_path, ...row.extra_image_paths].flatMap((path) => (path ? (urls.get(path) ?? []) : [])),
    status: row.status as "received" | "approved" | "declined" | "arrived" | "listed" | "sold" | "paid",
    sharePercent: row.share_percent,
    proposedPrice: row.proposed_price,
    shippingCost: row.shipping_cost,
    shopPrice: row.listings?.price ?? null,
    salePrice: row.sale_price,
    payoutAmount: row.payout_amount,
    staffNote: row.staff_note,
    contactEmail: row.contact_email,
    createdAt: new Date(row.created_at).toISOString(),
  }));
}

export async function requireStaff(supabase: Db, userId: string): Promise<void> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw error;
  if (!data) throw apiError(403, "Only Vedoy staff can do this");
}

// Marks a shop item sold and works out the seller's share when it came from a send-in.
export async function markListingSold(supabase: Db, listingId: string): Promise<void> {
  const { data: listing, error } = await supabase.from("listings").update({ status: "sold" }).eq("id", listingId).select("id, price").single();
  if (error) throw error;
  const { data: request, error: findError } = await supabase.from("sell_requests").select("id, share_percent, shipping_cost").eq("listing_id", listingId).maybeSingle();
  if (findError) throw findError;
  if (!request) return;
  const { error: updateError } = await supabase
    .from("sell_requests")
    .update({ status: "sold", sale_price: listing.price, payout_amount: payoutFor(listing.price, request.share_percent, request.shipping_cost ?? 0), updated_at: new Date().toISOString() })
    .eq("id", request.id);
  if (updateError) throw updateError;
}
