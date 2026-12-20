import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { MAX_BIDDING_DAYS } from "@/lib/bidding";
import { CATEGORIES, CONDITIONS } from "@/lib/catalog";
import { requireStaff } from "@/lib/vedoy.server";

export const handlers = apiHandlers(
  apiPost({
    name: "staffCreateListing",
    input: z.object({
      // Keep this ID across retries so a lost response never creates a second product.
      id: z.uuidv4(),
      title: z.string().trim().min(2).max(100),
      description: z.string().trim().max(1000),
      category: z.enum(CATEGORIES),
      condition: z.enum(CONDITIONS),
      price: z.number().int().min(1).max(1_000_000),
      imagePath: z.string().max(160).optional(),
      biddingDays: z.number().int().min(1).max(MAX_BIDDING_DAYS).optional(),
    }),
    output: z.object({ id: z.uuid() }),
    handler: async ({ input, userId, supabase }) => {
      await requireStaff(supabase, userId);
      const { id, title, description, category, condition, price, imagePath, biddingDays } = input;
      let photo: string | null = null;
      if (imagePath !== undefined) {
        const [prefix, owner, filename, ...extra] = imagePath.split("/");
        if (
          prefix !== "requests" ||
          owner !== userId ||
          extra.length ||
          !filename ||
          !/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(filename) ||
          !z.uuidv4().safeParse(filename.split(".")[0]).success
        ) {
          throw apiError(400, "Choose an image you uploaded.");
        }
        // Keep shop photos independent of the admin's temporary uploads and account.
        photo = "shop/" + id + "-" + filename;
        const bucket = supabase.storage.from("listing-images");
        const { error } = await bucket.copy(imagePath, photo);
        // A previous attempt may already have copied this exact upload.
        if (error && !(await bucket.exists(photo)).data) {
          throw apiError(400, "Could not save this photo. Choose it again.");
        }
      }

      const { error } = await supabase.from("listings").insert({
        id,
        title,
        description,
        category,
        condition,
        price,
        status: "available",
        is_example: false,
        image_path: photo,
        bidding_ends_at: biddingDays
          ? new Date(Date.now() + biddingDays * 86_400_000).toISOString()
          : null,
      });
      if (error?.code === "23505") {
        const { data: row, error: readError } = await supabase
          .from("listings")
          .select(
            "title,description,category,condition,price,image_path,bidding_ends_at,is_example",
          )
          .eq("id", id)
          .maybeSingle();
        if (readError) throw readError;
        if (
          !row ||
          row.is_example ||
          row.title !== title ||
          row.description !== description ||
          row.category !== category ||
          row.condition !== condition ||
          row.price !== price ||
          row.image_path !== photo ||
          Boolean(row.bidding_ends_at) !== Boolean(biddingDays)
        ) {
          throw apiError(409, "This product already exists. Check the shop before posting again.");
        }
      } else if (error) {
        throw error;
      }
      return { id };
    },
  }),
);
