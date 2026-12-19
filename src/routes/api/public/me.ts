import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMe",
        output: z.object({ isStaff: z.boolean() }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
          if (error) throw error;
          return { isStaff: data === true };
        },
      }),
      apiDelete({
        name: "deleteAccount",
        output: z.object({ deleted: z.boolean() }),
        handler: async ({ userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          // Only this caller's own rows and account, checked by the verified userId.
          const { data: photos } = await supabaseAdmin.storage.from("listing-images").list(`requests/${userId}`);
          if (photos?.length) await supabaseAdmin.storage.from("listing-images").remove(photos.map((p) => `requests/${userId}/${p.name}`));
          await supabaseAdmin.from("favorites").delete().eq("user_id", userId);
          await supabaseAdmin.from("saved_searches").delete().eq("user_id", userId);
          await supabaseAdmin.from("sell_requests").delete().eq("user_id", userId).in("status", ["received", "declined", "paid"]);
          const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
          if (error) throw error;
          return { deleted: true };
        },
      }),
    ),
  },
});
