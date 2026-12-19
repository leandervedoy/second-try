import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { CATEGORIES, CONDITIONS, SellRequest } from "@/lib/api-schemas/vedoy";
import { REQUEST_COLUMNS, requestsOut } from "@/lib/vedoy.server";

export const Route = createFileRoute("/api/public/sell-requests")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listMySellRequests",
        output: z.object({ requests: z.array(SellRequest) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase.from("sell_requests").select(REQUEST_COLUMNS).eq("user_id", userId).order("created_at", { ascending: false }).limit(100);
          if (error) throw error;
          return { requests: await requestsOut(supabase, data) };
        },
      }),
      apiPost({
        name: "createSellRequest",
        input: z.object({
          title: z.string().trim().min(2).max(100),
          category: z.enum(CATEGORIES),
          condition: z.enum(CONDITIONS),
          description: z.string().trim().max(1000).default(""),
          askingPrice: z.number().int().min(0).max(1_000_000).nullable().default(null),
          imagePath: z.string().max(200).nullable().default(null),
          extraImagePaths: z.array(z.string().max(200)).max(2).default([]),
        }),
        output: SellRequest,
        handler: async ({ input, supabase, userId }) => {
          // A photo must be one this person uploaded.
          const photos = [...(input.imagePath ? [input.imagePath] : []), ...input.extraImagePaths];
          if (photos.some((p) => !p.startsWith(`requests/${userId}/`) || p.includes(".."))) throw apiError(400, "Photo not found");
          const { data: user } = await supabase.auth.getUser();
          const { data, error } = await supabase
            .from("sell_requests")
            .insert({
              user_id: userId,
              title: input.title,
              category: input.category,
              condition: input.condition,
              description: input.description,
              asking_price: input.askingPrice,
              image_path: input.imagePath,
              extra_image_paths: input.extraImagePaths,
              contact_email: user.user?.email ?? null,
            })
            .select(REQUEST_COLUMNS)
            .single();
          if (error) throw error;
          const [request] = await requestsOut(supabase, [data]);
          if (!request) throw apiError(500, "Could not save");
          return request;
        },
      }),
    ),
  },
});
