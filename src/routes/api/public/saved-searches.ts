import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { LISTING_SORTS, SavedSearch } from "@/lib/api-schemas/vedoy";
import { hasSearchTerms, MAX_SAVED_SEARCHES } from "@/lib/saved-search";

const COLUMNS = "id, name, q, category, conditions, min_price, max_price, available_only, sort, created_at";

type Row = { id: string; name: string; q: string | null; category: string | null; conditions: string[]; min_price: number | null; max_price: number | null; available_only: boolean; sort: string; created_at: string };

function out(row: Row) {
  return {
    id: row.id,
    name: row.name,
    q: row.q,
    category: row.category,
    conditions: row.conditions,
    minPrice: row.min_price,
    maxPrice: row.max_price,
    availableOnly: row.available_only,
    sort: LISTING_SORTS.find((s) => s === row.sort) ?? "newest",
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export const Route = createFileRoute("/api/public/saved-searches")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listSavedSearches",
        output: z.object({ searches: z.array(SavedSearch) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase.from("saved_searches").select(COLUMNS).eq("user_id", userId).order("created_at", { ascending: false }).order("id").limit(MAX_SAVED_SEARCHES);
          if (error) throw error;
          return { searches: data.map(out) };
        },
      }),
      apiPost({
        name: "saveSearch",
        input: z.object({
          name: z.string().trim().min(1).max(60),
          q: z.string().trim().max(80).optional(),
          category: z.string().max(40).optional(),
          conditions: z.array(z.string().max(20)).max(3).optional(),
          minPrice: z.number().int().min(0).max(1_000_000).optional(),
          maxPrice: z.number().int().min(0).max(1_000_000).optional(),
          availableOnly: z.boolean().optional(),
          sort: z.enum(LISTING_SORTS).optional(),
        }),
        output: SavedSearch,
        handler: async ({ input, supabase, userId }) => {
          if (!hasSearchTerms(input)) throw apiError(400, "Search or filter first, then save");
          const { count, error: countError } = await supabase.from("saved_searches").select("id", { count: "exact", head: true }).eq("user_id", userId);
          if (countError) throw countError;
          if ((count ?? 0) >= MAX_SAVED_SEARCHES) throw apiError(409, `You can keep ${MAX_SAVED_SEARCHES} saved searches. Remove one first.`);
          const { data, error } = await supabase
            .from("saved_searches")
            .insert({
              user_id: userId,
              name: input.name,
              q: input.q || null,
              category: input.category || null,
              conditions: input.conditions ?? [],
              min_price: input.minPrice ?? null,
              max_price: input.maxPrice ?? null,
              available_only: input.availableOnly ?? false,
              sort: input.sort ?? "newest",
            })
            .select(COLUMNS)
            .single();
          if (error) throw error;
          return out(data);
        },
      }),
      apiDelete({
        name: "removeSavedSearch",
        input: z.object({ id: z.uuid() }),
        output: z.object({ removed: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase.from("saved_searches").delete().eq("user_id", userId).eq("id", input.id).select("id");
          if (error) throw error;
          return { removed: data.length > 0 };
        },
      }),
    ),
  },
});
