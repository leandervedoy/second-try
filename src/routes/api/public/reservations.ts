import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Listing } from "@/lib/api-schemas/vedoy";
import { LISTING_COLUMNS, listingsOut } from "@/lib/vedoy.server";

export const Route = createFileRoute("/api/public/reservations")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMyReservations",
        output: z.object({ listings: z.array(Listing) }),
        handler: async ({ supabase, userId }) => {
          const { data: mine, error: mineError } = await supabase.from("reservations").select("listing_id").eq("user_id", userId).order("created_at", { ascending: false });
          if (mineError) throw mineError;
          const ids = mine.map((r) => r.listing_id);
          if (ids.length === 0) return { listings: [] };
          const { data, error } = await supabase.from("listings").select(LISTING_COLUMNS).in("id", ids);
          if (error) throw error;
          return { listings: await listingsOut(supabase, userId, data) };
        },
      }),
      apiPost({
        name: "reserveListing",
        input: z.object({ listingId: z.uuid() }),
        output: z.object({ reserved: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.rpc("reserve_listing", { _listing_id: input.listingId });
          if (error) throw error;
          return { reserved: data === true };
        },
      }),
    ),
  },
});
