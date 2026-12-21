import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { handleApi } from "../server";

const call = (route: string, method = "GET") => handleApi(new Request(
  "https://secondtry.vedoystudio.no/api/public/" + route,
  { method, headers: { "API-Version": "1", Cookie: "ignore=this", "X-Forwarded-Host": "untrusted.invalid" } },
));

describe("managed shop in production", () => {
  beforeEach(() => {
    vi.stubEnv("SECOND_TRY_MANAGED_API", "1");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("keeps samples off lists and direct product pages", async () => {
    const sample = { id: "01000000-0000-4000-8000-000000000008", isExample: true };
    const real = { id: "b50104b7-1b38-4d29-8137-60bdf84a2d51", isExample: false };
    const upstream = vi.fn(async (url: URL) => Response.json(
      url.pathname.endsWith(sample.id) ? sample : { listings: [sample, real] },
    ));
    vi.stubGlobal("fetch", upstream);
    for (const operation of ["listings", "favorites", "reservations"]) {
      expect(await (await call(operation)).json()).toEqual({ listings: [real] });
    }
    expect((await call("listings/" + sample.id)).status).toBe(404);
  });

  it("limits forwarding to the original shop and its supported headers", async () => {
    const upstream = vi.fn(async (_url: URL, _init: RequestInit) => Response.json({ listings: [] }));
    vi.stubGlobal("fetch", upstream);
    const result = await call("listings?input=%7B%7D&redirect=other");
    const [target, init] = upstream.mock.calls[0]!;
    expect(target.href).toBe("https://kringloop-tech-market.lovable.app/api/public/listings?input=%7B%7D");
    expect(init.redirect).toBe("error");
    expect(Object.fromEntries(new Headers(init.headers).entries())).toEqual({ "api-version": "1" });
    expect(result.headers.get("cache-control")).toBe("no-store");
  });

  it("keeps product creation on our server behind an authenticated session", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    expect((await call("staff-listings", "POST")).status).toBe(401);
    expect((await call("staff-listings", "GET")).status).toBe(405);
    expect((await call("unknown")).status).toBe(404);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("preserves the sign-in requirement and does not expose upstream errors", async () => {
    const upstream = vi.fn()
      .mockResolvedValueOnce(Response.json({ error: "Sign-in required" }, { status: 401 }))
      .mockResolvedValueOnce(new Response("private service error", { status: 500 }));
    vi.stubGlobal("fetch", upstream);
    expect((await call("staff-requests")).status).toBe(401);
    const failure = await call("listings");
    expect(failure.status).toBe(502);
    expect(await failure.text()).not.toContain("private service error");
  });
});
