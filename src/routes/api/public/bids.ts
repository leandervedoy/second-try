import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { Listing } from "@/lib/api-schemas/vedoy";
import { LISTING_COLUMNS, listingsOut } from "@/lib/vedoy.server";

export const Route = createFileRoute("/api/public/bids")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "placeBid",
        input: z.object({ listingId: z.uuid(), amount: z.number().int().min(1).max(10_000_000) }),
        // "too_low": someone bid higher meanwhile, or the bid is under the minimum. "closed": the round is over or the item can't be bid on.
        output: z.object({ result: z.enum(["placed", "too_low", "closed"]), listing: Listing }),
        handler: async ({ input, supabase, userId }) => {
          // The database function checks the round and the minimum and stores the bid in one step.
          const { data: result, error } = await supabase.rpc("place_bid", { _listing_id: input.listingId, _amount: input.amount });
          if (error) throw error;
          const { data, error: readError } = await supabase.from("listings").select(LISTING_COLUMNS).eq("id", input.listingId).maybeSingle();
          if (readError) throw readError;
          if (!data) throw apiError(404, "Item not found");
          const [listing] = await listingsOut(supabase, userId, [data]);
          if (!listing) throw apiError(404, "Item not found");
          const outcome: "placed" | "too_low" | "closed" = result === "placed" || result === "too_low" ? result : "closed";
          return { result: outcome, listing };
        },
      }),
    ),
  },
});
