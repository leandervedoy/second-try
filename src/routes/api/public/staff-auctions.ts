import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { markListingSold, requireStaff } from "@/lib/vedoy.server";

export const Route = createFileRoute("/api/public/staff-auctions")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "staffListAuctions",
        output: z.object({
          auctions: z.array(
            z.object({
              listingId: z.uuid(),
              title: z.string(),
              startPrice: z.number(),
              endsAt: z.iso.datetime({ offset: true }),
              open: z.boolean(),
              highestBid: z.number().nullable(),
              bidCount: z.number(),
              // The highest bidder's email, so staff can arrange payment once the round has ended.
              leaderEmail: z.string().nullable(),
            }),
          ),
        }),
        handler: async ({ supabase, userId }) => {
          await requireStaff(supabase, userId);
          const { data, error } = await supabase.from("listings").select("id, title, price, bidding_ends_at").eq("status", "available").not("bidding_ends_at", "is", null).order("bidding_ends_at").order("id").limit(200);
          if (error) throw error;
          const ids = data.map((l) => l.id);
          // Staff can read every bid; highest first, so the first one seen per item leads.
          const { data: bids, error: bidError } = ids.length ? await supabase.from("bids").select("listing_id, amount, contact_email").in("listing_id", ids).order("amount", { ascending: false }).order("created_at").limit(5000) : { data: [], error: null };
          if (bidError) throw bidError;
          const now = Date.now();
          return {
            auctions: data.flatMap((l) => {
              if (!l.bidding_ends_at) return [];
              const mine = bids.filter((b) => b.listing_id === l.id);
              const top = mine[0];
              return [{ listingId: l.id, title: l.title, startPrice: l.price, endsAt: new Date(l.bidding_ends_at).toISOString(), open: new Date(l.bidding_ends_at).getTime() > now, highestBid: top?.amount ?? null, bidCount: mine.length, leaderEmail: top?.contact_email ?? null }];
            }),
          };
        },
      }),
      apiPost({
        name: "staffResolveAuction",
        // "sold": the highest bidder bought it at their bid. "released": the round is dropped and the item is fixed-price again.
        input: z.object({ listingId: z.uuid(), outcome: z.enum(["sold", "released"]) }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          await requireStaff(supabase, userId);
          if (input.outcome === "sold") {
            const { data: top, error } = await supabase.from("bids").select("amount").eq("listing_id", input.listingId).order("amount", { ascending: false }).order("created_at").limit(1).maybeSingle();
            if (error) throw error;
            if (!top) throw apiError(409, "Nobody has bid on this item");
            // The winning bid is what the item sold for, so the seller's share is worked out from it.
            const { error: priceError } = await supabase.from("listings").update({ price: top.amount }).eq("id", input.listingId).eq("status", "available");
            if (priceError) throw priceError;
            await markListingSold(supabase, input.listingId);
          } else {
            const { error: bidError } = await supabase.from("bids").delete().eq("listing_id", input.listingId);
            if (bidError) throw bidError;
            const { error } = await supabase.from("listings").update({ bidding_ends_at: null }).eq("id", input.listingId);
            if (error) throw error;
          }
          return { ok: true };
        },
      }),
    ),
  },
});
