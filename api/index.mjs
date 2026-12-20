// Vercel and the standalone Node server serve the same authenticated operations.
import { handleApi } from "../dist/api/server.js";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    // Some hosts expose the rewrite destination instead of the original path.
    if (url.pathname === "/api" && url.searchParams.has("route")) {
      url.pathname = "/api/public/" + url.searchParams.get("route");
      url.searchParams.delete("route");
      request = new Request(url, request);
    }
    const response = await handleApi(request);
    response.headers.set("Cache-Control", "no-store");
    return response;
  },
};
