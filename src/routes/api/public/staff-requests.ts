import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { SellRequest } from "@/lib/api-schemas/vedoy";
import { MAX_BIDDING_DAYS } from "@/lib/bidding";
import { SHARE_MAX_PERCENT, SHARE_MIN_PERCENT } from "@/lib/payout";
import { markListingSold, REQUEST_COLUMNS, requestsOut, requireStaff } from "@/lib/vedoy.server";

// Which step a request must be at for each staff action.
const FROM = { approve: "received", decline: "received", arrived: "approved", list: "arrived", sold: "listed", paid: "sold" } as const;

export const Route = createFileRoute("/api/public/staff-requests")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "staffListRequests",
        output: z.object({ requests: z.array(SellRequest) }),
        handler: async ({ supabase, userId }) => {
          await requireStaff(supabase, userId);
          const { data, error } = await supabase.from("sell_requests").select(REQUEST_COLUMNS).order("created_at", { ascending: false }).limit(200);
          if (error) throw error;
          return { requests: await requestsOut(supabase, data) };
        },
      }),
      apiPost({
        name: "staffUpdateRequest",
        input: z.object({
          id: z.uuid(),
          action: z.enum(["approve", "decline", "arrived", "list", "sold", "paid"]),
          price: z.number().int().min(1).max(1_000_000).optional(),
          // With "list": run a bidding round for this many days, starting at `price`. Left out, the item has a fixed price.
          biddingDays: z.number().int().min(1).max(MAX_BIDDING_DAYS).optional(),
          shippingCost: z.number().int().min(0).max(100_000).optional(),
          sharePercent: z.number().int().min(SHARE_MIN_PERCENT).max(SHARE_MAX_PERCENT).optional(),
          note: z.string().trim().max(500).optional(),
        }),
        output: SellRequest,
        handler: async ({ input, supabase, userId }) => {
          await requireStaff(supabase, userId);
          const { data: current, error: readError } = await supabase.from("sell_requests").select("id, title, category, condition, description, image_path, status, listing_id").eq("id", input.id).maybeSingle();
          if (readError) throw readError;
          if (!current) throw apiError(404, "Request not found");
          if (current.status !== FROM[input.action]) throw apiError(409, "This item has already moved on");
          const now = new Date().toISOString();
          const note = input.note ? { staff_note: input.note } : {};

          if (input.action === "list") {
            if (!input.price) throw apiError(400, "Set a shop price");
            let imagePath: string | null = null;
            if (current.image_path) {
              imagePath = `shop/${current.id}.${current.image_path.split(".").pop() ?? "jpg"}`;
              const { error: copyError } = await supabase.storage.from("listing-images").copy(current.image_path, imagePath);
              if (copyError) imagePath = null;
            }
            const { data: listing, error: listError } = await supabase
              .from("listings")
              .insert({ title: current.title, description: current.description, price: input.price, category: current.category, condition: current.condition, image_path: imagePath, ...(input.biddingDays ? { bidding_ends_at: new Date(Date.now() + input.biddingDays * 86_400_000).toISOString() } : {}) })
              .select("id")
              .single();
            if (listError) throw listError;
            const { error } = await supabase.from("sell_requests").update({ status: "listed", listing_id: listing.id, updated_at: now, ...note }).eq("id", current.id);
            if (error) throw error;
          } else if (input.action === "sold") {
            if (!current.listing_id) throw apiError(409, "This item is not in the shop");
            await markListingSold(supabase, current.listing_id);
          } else if (input.action === "approve") {
            if (input.sharePercent === undefined) throw apiError(400, "Set the seller's share");
            const { error } = await supabase.from("sell_requests").update({ status: "approved", share_percent: input.sharePercent, ...(input.price ? { proposed_price: input.price } : {}), updated_at: now, ...note }).eq("id", current.id);
            if (error) throw error;
          } else if (input.action === "arrived") {
            // What Vedoy paid to get the item in; it comes out of the seller's share when the item sells.
            const { error } = await supabase.from("sell_requests").update({ status: "arrived", ...(input.shippingCost !== undefined ? { shipping_cost: input.shippingCost } : {}), updated_at: now, ...note }).eq("id", current.id);
            if (error) throw error;
          } else {
            const status = { decline: "declined", paid: "paid" }[input.action];
            const { error } = await supabase.from("sell_requests").update({ status, updated_at: now, ...note }).eq("id", current.id);
            if (error) throw error;
          }

          const { data, error } = await supabase.from("sell_requests").select(REQUEST_COLUMNS).eq("id", current.id).single();
          if (error) throw error;
          const [request] = await requestsOut(supabase, [data]);
          if (!request) throw apiError(500, "Could not load");
          return request;
        },
      }),
    ),
  },
});
