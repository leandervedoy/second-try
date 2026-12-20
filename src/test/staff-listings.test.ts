import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { handleApi } from "../server";

const adminId = "45000000-0000-4000-8000-000000000001";
const product = {
  id: "45000000-0000-4000-8000-000000000002",
  title: "  Camera  ",
  description: "  Includes lens.  ",
  category: "Cameras",
  condition: "Used",
  price: 2500,
};
const image = "45000000-0000-4000-8000-000000000003.png";
const imagePath = "requests/" + adminId + "/" + image;

// Substitute only the identity provider and storage/database HTTP transport.
// Requests still pass through the real router, validation, role check and Supabase client.
vi.mock("../lib/api-auth.server", async (original) => ({
  ...(await original<typeof import("../lib/api-auth.server")>()),
  authenticateApiRequest: async () => ({
    userId: adminId,
    getDataAccessToken: async () => "test-access",
  }),
}));

function post(fields: Record<string, unknown> = {}) {
  return handleApi(
    new Request("http://localhost/api/public/staff-listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...product, ...fields }),
    }),
  );
}

describe("direct shop products", () => {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  let staff: boolean;
  let copyFails: boolean;
  let duplicate: boolean;
  beforeEach(() => {
    calls.length = 0;
    staff = true;
    copyFails = false;
    duplicate = false;
    vi.stubEnv("SUPABASE_URL", "https://example.invalid");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public-test");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname;
      const body = init.body ? JSON.parse(String(init.body)) : null;
      expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-access");
      calls.push({ path, body });
      if (path === "/rest/v1/rpc/has_role") return Response.json(staff);
      if (path === "/storage/v1/object/copy") {
        return copyFails
          ? Response.json({ message: "Missing" }, { status: 404 })
          : Response.json({ Key: body.destinationKey });
      }
      if (path.startsWith("/storage/v1/object/info/"))
        return Response.json({ message: "Missing", code: "NoSuchKey" }, { status: 404 });
      if (path === "/rest/v1/listings" && init.method === "POST") {
        return duplicate
          ? Response.json({ code: "23505", message: "Duplicate" }, { status: 409 })
          : new Response(null, { status: 201 });
      }
      if (duplicate && path === "/rest/v1/listings" && init.method === "GET") {
        return Response.json([
          {
            ...product,
            title: "Camera",
            description: "Includes lens.",
            image_path: null,
            is_example: false,
            bidding_ends_at: null,
          },
        ]);
      }
      throw new Error("Unexpected request to " + path);
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("denies a customer before copying their upload or writing a listing", async () => {
    staff = false;
    expect((await post({ imagePath, isStaff: true })).status).toBe(403);
    expect(calls).toEqual([
      { path: "/rest/v1/rpc/has_role", body: { _role: "admin", _user_id: adminId } },
    ]);
  });

  it("validates the product before any write", async () => {
    for (const bad of [
      { price: 0 },
      { price: 2.5 },
      { title: " " },
      { condition: "Other" },
      { biddingDays: 15 },
      { category: "Invalid" },
      { id: "bad" },
    ]) {
      expect((await post(bad)).status).toBe(400);
    }
    expect(calls).toHaveLength(0);
  });

  it("does not accept someone else's upload, a missing photo or a nested path", async () => {
    for (const path of [
      "requests/" + product.id + "/" + image,
      "requests/" + adminId + "/../" + image,
      "shop/" + image,
    ]) {
      expect((await post({ imagePath: path })).status).toBe(400);
    }
    copyFails = true;
    expect((await post({ imagePath })).status).toBe(400);
    expect(calls.filter((call) => call.path.includes("/copy"))).toHaveLength(1);
    expect(calls.some((call) => call.path.endsWith("/listings"))).toBe(false);
  });

  it("publishes a fixed price without any seller, payout or user-supplied status", async () => {
    const response = await post({ status: "sold", isExample: true, is_example: true });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: product.id });
    expect(calls.map((call) => call.path)).toEqual(["/rest/v1/rpc/has_role", "/rest/v1/listings"]);
    expect(calls[1]?.body).toEqual({
      ...product,
      title: "Camera",
      description: "Includes lens.",
      image_path: null,
      is_example: false,
      status: "available",
      bidding_ends_at: null,
    });
  });

  it("treats a replay as success only for the same product", async () => {
    duplicate = true;
    expect((await post()).status).toBe(200);
    expect((await post({ price: 2501 })).status).toBe(409);
  });

  it("publishes an auction using a shop copy of the admin's photo", async () => {
    const start = Date.now();
    const response = await post({ imagePath, biddingDays: 2 });
    expect(response.status).toBe(200);
    const saved = "shop/" + product.id + "-" + image;
    expect(calls[1]?.body).toMatchObject({
      bucketId: "listing-images",
      sourceKey: imagePath,
      destinationKey: saved,
    });
    expect(calls[2]?.body["image_path"]).toBe(saved);
    const end = Date.parse(String(calls[2]?.body["bidding_ends_at"]));
    expect(end).toBeGreaterThanOrEqual(start + 2 * 86_400_000);
    expect(end).toBeLessThanOrEqual(Date.now() + 2 * 86_400_000);
  });
});
