// Use the existing shop's authenticated API for operations requiring its private storage
// or account credentials. The staff product endpoint stays here, under the caller's RLS.
const managedOrigin = "https://kringloop-tech-market.lovable.app";
const operations = new Set([
  "GET listings", "GET favorites", "GET reservations", "POST bids",
  "GET sell-requests", "POST sell-requests", "GET staff-requests", "POST staff-requests",
  "POST staff-reservations", "POST condition-suggestions", "DELETE me",
]);
const apiPath = "/api/public/";
const allowedHeaders = ["Content-Type", "Authorization", "API-Version", "App-Platform", "App-Version", "App-Env"];

export function usesManagedShop(request: Request) {
  if (process.env["SECOND_TRY_MANAGED_API"] !== "1") return false;
  const path = new URL(request.url).pathname;
  if (!path.startsWith(apiPath)) return false;
  const route = path.slice(apiPath.length);
  return operations.has(request.method + " " + route) ||
    (request.method === "GET" && /^listings\/[0-9a-f-]{36}$/i.test(route));
}

export async function managedShop(request: Request) {
  // Only dispatch known methods on the configured shop. Never forward cookies or redirects.
  if (!usesManagedShop(request)) return Response.json({ error: "Not found" }, { status: 404 });
  const incoming = new URL(request.url);
  const target = new URL(incoming.pathname, managedOrigin);
  const input = incoming.searchParams.get("input");
  if (input !== null) target.searchParams.set("input", input);
  const headers = new Headers();
  for (const key of allowedHeaders) {
    const value = request.headers.get(key);
    if (value !== null) headers.set(key, value);
  }
  const respond = (body: unknown, status: number) => Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
  });
  try {
    const body = request.body ? await request.arrayBuffer() : null;
    if (body && body.byteLength > 1_048_576) return respond({ error: "Request body too large" }, 413);
    const upstream = await fetch(target, {
      method: request.method, headers, body, redirect: "error", cache: "no-store",
      signal: AbortSignal.timeout(25000),
    });
    if (!upstream.headers.get("content-type")?.includes("application/json") || upstream.status >= 500) {
      return respond({ error: "The shop is temporarily unavailable." }, 502);
    }
    const result = await upstream.json();
    if (upstream.ok) {
      if (result?.isExample === true || result?.listing?.isExample === true) {
        return respond({ error: "Item not found" }, 404);
      }
      if (Array.isArray(result?.listings)) {
        result.listings = result.listings.filter((item: { isExample?: boolean }) => item.isExample === false);
      }
    }
    return respond(result, upstream.status);
  } catch {
    return respond({ error: "The shop is temporarily unavailable." }, 502);
  }
}
