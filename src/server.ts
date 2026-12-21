import { addRoute, createRouter, findRoute } from "rou3";

import type { ApiHandlers, ApiMethod } from "./lib/api-route";
import { managedShop, usesManagedShop } from "./lib/managed-shop.server";
import { routePath } from "./lib/route-path";

type Methods = Pick<ApiHandlers, ApiMethod | "OPTIONS">;
const router = createRouter<Methods>();
const routes = import.meta.glob<Methods>(["./routes/api/public/**/*.ts", "!**/*.test.ts", "!**/-*.ts"], {
  eager: true,
  import: "handlers",
});

for (const [file, methods] of Object.entries(routes)) {
  const name = file.slice("./routes/api/public/".length);
  const path = routePath(name).replaceAll("/$", "/:");
  addRoute(router, "", path, methods);
}

export async function handleApi(request: Request): Promise<Response> {
  const match = findRoute(router, "", new URL(request.url).pathname);
  if (!match) return Response.json({ error: "Not found" }, { status: 404 });

  const method = request.method as keyof Methods;
  const handler = Object.hasOwn(match.data, method) && match.data[method];
  if (!handler) {
    return Response.json({ error: "Method not allowed" }, {
      status: 405,
      headers: { Allow: Object.keys(match.data).join(", ") },
    });
  }
  if (usesManagedShop(request)) return managedShop(request);
  return handler({ request, params: match.params });
}
