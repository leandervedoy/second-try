import { createReadStream, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";

const types = {
  ".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".ico": "image/x-icon", ".ttf": "font/ttf", ".otf": "font/otf",
  ".woff": "font/woff", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
};

export function sendFile(res, root, path) {
  const target = resolve(root, "." + path);
  const stat = target.startsWith(root + sep) && statSync(target, { throwIfNoEntry: false });
  if (!stat || !stat.isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader("Content-Type", types[extname(target)] ?? "application/octet-stream");
  res.setHeader("Content-Length", stat.size);
  if (res.req.method === "HEAD") return res.end();
  createReadStream(target).on("error", () => res.destroy()).pipe(res);
}

// Both servers use the same Expo export and support direct links and reloads.
export function serveApp(root) {
  if (!statSync(resolve(root, "index.html"), { throwIfNoEntry: false })?.isFile()) {
    throw new Error("Mangler den ferdigbygde appen i " + root);
  }
  return (res, url) => {
    if (!["GET", "HEAD"].includes(res.req.method)) {
      return res.writeHead(405, { Allow: "GET, HEAD" }).end();
    }
    const path = decodeURIComponent(url.pathname);
    if (path.includes("\\") || path.includes("\0")) return res.writeHead(400).end();
    if (path === "/auth") return res.writeHead(302, { Location: "/sign-in" + url.search }).end();
    if (path.startsWith("/_expo/") || path.startsWith("/assets/") || path === "/favicon.ico" || path === "/robots.txt") {
      return sendFile(res, root, path);
    }
    return sendFile(res, root, "/index.html");
  };
}
