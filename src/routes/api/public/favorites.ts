import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { Listing } from "@/lib/api-schemas/vedoy";
import { LISTING_COLUMNS, listingsOut } from "@/lib/vedoy.server";

export const Route = createFileRoute("/api/public/favorites")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listFavorites",
        output: z.object({ listings: z.array(Listing) }),
        handler: async ({ supabase, userId }) => {
          const { data: favs, error: favError } = await supabase.from("favorites").select("listing_id").eq("user_id", userId).order("created_at", { ascending: false });
          if (favError) throw favError;
          const ids = favs.map((f) => f.listing_id);
          if (ids.length === 0) return { listings: [] };
          const { data, error } = await supabase.from("listings").select(LISTING_COLUMNS).in("id", ids);
          if (error) throw error;
          const out = await listingsOut(supabase, userId, data);
          return { listings: out.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)) };
        },
      }),
      apiPost({
        name: "setFavorite",
        input: z.object({ listingId: z.uuid(), saved: z.boolean() }),
        output: z.object({ saved: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          if (input.saved) {
            const { error } = await supabase.from("favorites").upsert({ user_id: userId, listing_id: input.listingId }, { onConflict: "user_id,listing_id", ignoreDuplicates: true });
            if (error) throw error;
          } else {
            const { error } = await supabase.from("favorites").delete().eq("user_id", userId).eq("listing_id", input.listingId);
            if (error) throw error;
          }
          return { saved: input.saved };
        },
      }),
    ),
  },
});
