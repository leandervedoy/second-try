import { createServer } from "node:http";
import { resolve } from "node:path";
import { toNodeHandler } from "srvx/node";
import { handleApi } from "../dist/api/server.js";
import { serveApp } from "./web.mjs";

const app = serveApp(resolve(import.meta.dirname, "../dist/web"));
const api = toNodeHandler(handleApi);
createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) {
      res.setHeader("Cache-Control", "no-store");
      await api(req, res);
    } else {
      app(res, url);
    }
  } catch (error) {
    if (res.headersSent) return res.destroy();
    if (error instanceof URIError) return res.writeHead(400).end();
    console.error("Request failed", error);
    res.writeHead(500).end();
  }
}).listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1");
