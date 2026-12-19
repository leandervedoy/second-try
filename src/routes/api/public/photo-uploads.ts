import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";

const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

export const Route = createFileRoute("/api/public/photo-uploads")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createPhotoUpload",
        input: z.object({ contentType: z.enum(["image/jpeg", "image/png", "image/webp"]) }),
        output: z.object({ path: z.string(), uploadUrl: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const path = `requests/${userId}/${crypto.randomUUID()}.${EXT[input.contentType]}`;
          const { data, error } = await supabase.storage.from("listing-images").createSignedUploadUrl(path);
          if (error) throw error;
          return { path, uploadUrl: data.signedUrl };
        },
      }),
    ),
  },
});
