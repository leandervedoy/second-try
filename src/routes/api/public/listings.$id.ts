import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { Listing } from "@/lib/api-schemas/vedoy";
import { LISTING_COLUMNS, listingsOut } from "@/lib/vedoy.server";

export const Route = createFileRoute("/api/public/listings/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getListing",
        public: true,
        input: z.object({ id: z.uuid() }),
        output: Listing,
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase.from("listings").select(LISTING_COLUMNS).eq("id", input.id).maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Item not found");
          const [listing] = await listingsOut(supabase, userId, [data]);
          if (!listing) throw apiError(404, "Item not found");
          return listing;
        },
      }),
    ),
  },
});
