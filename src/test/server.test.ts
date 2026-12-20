import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { handleApi } from "../server";

const contract = JSON.parse(readFileSync(new URL("../../expo/lib/api-contract.json", import.meta.url), "utf8")) as {
  operations: { name: string; method: string; path: string; public: boolean }[];
};
const api = (path: string, method = "GET") =>
  handleApi(new Request("http://localhost" + path, { method }));

describe("Expo API", () => {
  it("matches the methods in the generated app, including product links", async () => {
    expect(contract.operations).toHaveLength(23);
    for (const op of contract.operations) {
      const url = op.path.replace("$id", "01000000-0000-4000-8000-000000000008");
      const response = await api(url, "OPTIONS");
      expect(response.status, op.name).toBe(204);
      expect(response.headers.get("Access-Control-Allow-Methods")?.split(", "), op.name).toContain(op.method);
    }
  });

  it("keeps private operations behind sign-in", async () => {
    for (const op of contract.operations.filter((op) => !op.public)) {
      const response = await api(op.path, op.method);
      expect(response.status, op.name).toBe(401);
    }
  });

  it("validates an item ID before querying the database", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.invalid");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
    try {
      expect((await api("/api/public/listings/invalid")).status).toBe(400);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("serves version checks and returns JSON for unknown routes and methods", async () => {
    expect(await (await api("/api/public/version")).json()).toMatchObject({ allowed: true });
    expect((await api("/api/public/nonexistent")).status).toBe(404);
    const wrong = await api("/api/public/version", "POST");
    expect(wrong.status).toBe(405);
    expect(wrong.headers.get("Allow")).toContain("GET");
  });
});
