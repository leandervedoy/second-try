import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiGet, apiHandlers } from "@/lib/api-route";
import { Listing, LISTING_SORTS } from "@/lib/api-schemas/vedoy";
import { LISTING_COLUMNS, listingsOut, requireStaff } from "@/lib/vedoy.server";

export const Route = createFileRoute("/api/public/listings")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listListings",
        public: true,
        input: z.object({
          q: z.string().trim().max(80).optional(),
          category: z.string().max(40).optional(),
          conditions: z.array(z.string().max(20)).max(3).optional(),
          minPrice: z.number().int().min(0).max(1_000_000).optional(),
          maxPrice: z.number().int().min(0).max(1_000_000).optional(),
          availableOnly: z.boolean().optional(),
          sort: z.enum(LISTING_SORTS).optional(),
          // Exactly these items (recently viewed), or everything but this one (similar items).
          ids: z.array(z.uuid()).max(12).optional(),
          exclude: z.uuid().optional(),
          limit: z.number().int().min(1).max(100).optional(),
        }),
        output: z.object({ listings: z.array(Listing) }),
        handler: async ({ input, supabase, userId }) => {
          let query = supabase.from("listings").select(LISTING_COLUMNS).neq("status", "sold");
          if (input.category) query = query.eq("category", input.category);
          const q = input.q?.replace(/[%_,()\\]/g, " ").trim();
          if (q) query = query.ilike("title", `%${q}%`);
          if (input.conditions?.length) query = query.in("condition", input.conditions);
          if (input.minPrice !== undefined) query = query.gte("price", input.minPrice);
          if (input.maxPrice !== undefined) query = query.lte("price", input.maxPrice);
          if (input.ids) query = query.in("id", input.ids);
          if (input.exclude) query = query.neq("id", input.exclude);
          if (input.availableOnly) query = query.eq("status", "available");
          const ordered = input.sort === "price_asc" ? query.order("price", { ascending: true }) : input.sort === "price_desc" ? query.order("price", { ascending: false }) : query.order("created_at", { ascending: false });
          const { data, error } = await ordered.order("id").limit(input.limit ?? 100);
          if (error) throw error;
          return { listings: await listingsOut(supabase, userId, data) };
        },
      }),
      apiDelete({
        name: "clearExampleListings",
        output: z.object({ removed: z.number() }),
        handler: async ({ supabase, userId }) => {
          await requireStaff(supabase, userId);
          const { data, error } = await supabase.from("listings").delete().eq("is_example", true).select("id");
          if (error) throw error;
          return { removed: data.length };
        },
      }),
    ),
  },
});
