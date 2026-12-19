import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { CATEGORIES, CONDITIONS } from "@/lib/api-schemas/vedoy";
import { suggestCondition } from "@/lib/condition-suggestion.server";
import { signPaths } from "@/lib/vedoy.server";

export const Route = createFileRoute("/api/public/condition-suggestions")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "suggestCondition",
        summary: "Suggests one of the three condition grades from the seller's photos and description of the wear.",
        input: z.object({
          title: z.string().trim().max(100).default(""),
          category: z.enum(CATEGORIES),
          description: z.string().trim().max(1000).default(""),
          imagePaths: z.array(z.string().max(200)).max(3).default([]),
        }),
        output: z.object({ condition: z.enum(CONDITIONS), reason: z.string() }),
        handler: async ({ input, userId }) => {
          if (input.imagePaths.length === 0 && input.description.length < 10) throw apiError(400, "Add a photo or describe the wear");
          // Only photos this person uploaded are shown to the model.
          if (input.imagePaths.some((p) => !p.startsWith(`requests/${userId}/`) || p.includes(".."))) throw apiError(400, "Photo not found");
          const urls = await signPaths(input.imagePaths);
          const photoUrls = input.imagePaths.flatMap((p) => urls.get(p) ?? []);
          if (photoUrls.length < input.imagePaths.length) throw apiError(400, "Photo not found");
          return suggestCondition(input, photoUrls);
        },
      }),
    ),
  },
});
