import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { serveApp, sendFile } from "../scripts/web.mjs";
import { host, port, origin } from "./config.mjs";
import { createShop, requireThat } from "./shop.mjs";

const samples = join(import.meta.dirname, "samples");
const webRoot = resolve(import.meta.dirname, "../expo/dist");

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
export function createPreview(data, root = webRoot) {
  const app = serveApp(root);
  const shop = createShop(data, origin);
  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      requireThat(req.headers.host === host + ":" + req.socket.localPort, 403);
      requireThat(!req.headers.origin || req.headers.origin === origin, 403);
      const url = new URL(req.url, origin);
      const path = decodeURIComponent(url.pathname);
      requireThat(url.origin === origin && !path.includes("\\") && !path.includes("\0"), 400);
      if (path === "/local-health") return json(res, 200, { product: "second-try-local", port: req.socket.localPort });
      if (path.startsWith("/api/public/") || path.startsWith("/auth/v1/")) {
        const input =
          req.method === "POST"
            ? JSON.parse((await body(req, 65536)).toString() || "{}")
            : JSON.parse(url.searchParams.get("input") || "{}");
        requireThat(input && typeof input === "object" && !Array.isArray(input));
        const token = req.headers.authorization?.replace(/^Bearer /, "");
        return json(res, 200, shop.call(req.method, path, input, token));
      }
      if (path.startsWith("/api/")) return json(res, 404, { error: "Not found" });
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
      if (path.startsWith("/samples/")) return sendFile(res, samples, path.slice(8));
      return app(res, url);
    } catch (err) {
      if (!res.headersSent)
        json(res, err.status || 400, { error: err.status ? err.message : "Invalid request" });
      else res.end();
    }
  });
}

export function startPreview() {
  const data = join(process.env.LOCALAPPDATA || homedir(), "SecondTry", "local-shop");
  return createPreview(data).listen(port, host, () => {
    console.log("Second Try · " + origin);
    console.log("Testkunde  buyer@example.com  /  second-try");
    console.log("Ansatt     staff@example.com   /  second-try-staff");
  });
}

if (import.meta.main) startPreview();
