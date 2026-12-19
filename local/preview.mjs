import { createServer, request } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve, extname, sep } from "node:path";
import { homedir } from "node:os";
import { createShop, requireThat } from "./shop.mjs";

const home = resolve(import.meta.dirname, "..");
const mobile = join(home, "expo", "dist");
const website = join(home, ".output", "server", "index.mjs");
const host = "127.0.0.1";
const app = "http://127.0.0.1:4178";
const site = "http://127.0.0.1:4179";
const data = join(process.env.LOCALAPPDATA || homedir(), "SecondTry", "local-shop");
const shop = createShop(data, app);
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".html": "text/html; charset=utf-8",
  ".json": "application/json",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};
const json = (res, status, content) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(content));
};
async function body(req, limit) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    requireThat(size <= limit, 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
function file(res, root, path, type) {
  const target = resolve(root, "." + path);
  requireThat(
    target.startsWith(root + sep) && existsSync(target) && statSync(target).isFile(),
    404,
  );
  res.setHeader("Content-Type", type ?? types[extname(target)] ?? "application/octet-stream");
  res.end(readFileSync(target));
}
function forward(req, res) {
  const proxy = request(
    {
      hostname: host,
      port: 4180,
      path: req.url,
      method: "GET",
      headers: { host: "127.0.0.1:4179", accept: req.headers.accept ?? "*/*" },
    },
    (reply) => {
      res.writeHead(reply.statusCode, reply.headers);
      reply.pipe(res);
    },
  );
  proxy.on("error", () => {
    if (!res.headersSent) json(res, 503, { error: "Website is starting. Reload in a moment." });
  });
  proxy.end();
}
function server(port) {
  const origin = port === 4178 ? app : site;
  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      requireThat(req.headers.host === host + ":" + port, 403);
      requireThat(!req.headers.origin || [app, site].includes(req.headers.origin), 403);
      if (req.headers.origin) res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Allow-Headers":
            "Content-Type, Authorization, API-Version, App-Version, App-Platform, App-Env, apikey, X-Client-Info, X-Supabase-Api-Version, Prefer",
        });
        return res.end();
      }
      const url = new URL(req.url, origin);
      const path = decodeURIComponent(url.pathname);
      requireThat(url.origin === origin && !path.includes("\\") && !path.includes("\0"), 400);
      if (path === "/local-health") return json(res, 200, { product: "second-try-local", port });
      if (path.startsWith("/api/public/") || path.startsWith("/auth/v1/")) {
        const input =
          req.method === "POST"
            ? JSON.parse((await body(req, 65536)).toString() || "{}")
            : JSON.parse(url.searchParams.get("input") || "{}");
        requireThat(input && typeof input === "object" && !Array.isArray(input));
        const token = req.headers.authorization?.replace(/^Bearer /, "");
        return json(res, 200, shop.call(req.method, path, input, token));
      }
      if (/^\/photos\/[a-f0-9-]{36}$/.test(path)) {
        requireThat(["GET", "PUT"].includes(req.method), 405);
        const photo = shop.photo(
          path.slice(8),
          req.method === "PUT" ? await body(req, 10485760) : null,
        );
        if (req.method === "PUT") return json(res, 200, { ok: true });
        res.setHeader("Content-Type", photo.type);
        return res.end(readFileSync(photo.target));
      }
      requireThat(req.method === "GET" || req.method === "HEAD", 405);
      if (path.startsWith("/samples/"))
        return file(res, join(home, "local", "samples"), path.slice(8));
      if (port === 4179) return forward(req, res);
      if (path === "/favicon.ico") return file(res, join(home, "expo", "assets"), "/icon.png");
      if (path.startsWith("/_expo/") || path.startsWith("/assets/")) return file(res, mobile, path);
      return file(res, mobile, "/index.html");
    } catch (err) {
      if (!res.headersSent)
        json(res, err.status || 400, { error: err.status ? err.message : "Invalid request" });
      else res.end();
    }
  }).listen(port, host);
}

if (!existsSync(join(mobile, "index.html")) || !existsSync(website))
  throw new Error("Build the two apps first with node local/build.mjs");
Object.assign(process.env, {
  NITRO_HOST: host,
  HOST: host,
  PORT: "4180",
  NITRO_PORT: "4180",
  SUPABASE_URL: app,
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_second_try_local",
});
await import("../.output/server/index.mjs");
server(4178);
server(4179);
console.log("Second Try · Lokal testbutikk");
console.log("Mobilapp   " + app);
console.log("Nettbutikk " + site);
console.log("Testkunde  buyer@example.com  /  second-try");
console.log("Ansatt     staff@example.com   /  second-try-staff");
