import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { markListingSold, requireStaff } from "@/lib/vedoy.server";

export const Route = createFileRoute("/api/public/staff-reservations")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "staffListReservations",
        output: z.object({
          reservations: z.array(z.object({ listingId: z.uuid(), title: z.string(), price: z.number(), contactEmail: z.string().nullable(), createdAt: z.iso.datetime({ offset: true }) })),
        }),
        handler: async ({ supabase, userId }) => {
          await requireStaff(supabase, userId);
          const { data, error } = await supabase.from("reservations").select("listing_id, contact_email, created_at, listings!inner(title, price, status)").eq("listings.status", "reserved").order("created_at", { ascending: false }).limit(200);
          if (error) throw error;
          return {
            reservations: data.map((r) => ({ listingId: r.listing_id, title: r.listings.title, price: r.listings.price, contactEmail: r.contact_email, createdAt: new Date(r.created_at).toISOString() })),
          };
        },
      }),
      apiPost({
        name: "staffResolveReservation",
        input: z.object({ listingId: z.uuid(), outcome: z.enum(["sold", "released"]) }),
        output: z.object({ ok: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          await requireStaff(supabase, userId);
          if (input.outcome === "sold") {
            await markListingSold(supabase, input.listingId);
          } else {
            // Staff were verified above; removing a reservation needs the privileged client.
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const { error: removeError } = await supabaseAdmin.from("reservations").delete().eq("listing_id", input.listingId);
            if (removeError) throw removeError;
            const { error } = await supabase.from("listings").update({ status: "available" }).eq("id", input.listingId).eq("status", "reserved");
            if (error) throw error;
          }
          return { ok: true };
        },
      }),
    ),
  },
});
