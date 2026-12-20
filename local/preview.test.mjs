import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { host } from "./config.mjs";
import { createPreview } from "./preview.mjs";

async function preview(t) {
  const dir = mkdtempSync(join(tmpdir(), "second-try-preview-"));
  writeFileSync(join(dir, "index.html"), "Expo app");
  const server = createPreview(join(dir, "data"), dir).listen(0, host);
  await once(server, "listening");
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    rmSync(dir, { recursive: true, force: true });
  });
  const url = `http://${host}:${server.address().port}`;
  return (path, options) => fetch(url + path, options);
}

test("phone and PC open the same app, including on a deep link", async (t) => {
  const request = await preview(t);
  for (const path of ["/", "/account", "/staff", "/saved", "/send-in", "/item/123", "/policy/privacy"]) {
    assert.equal(await (await request(path)).text(), "Expo app");
  }
  const auth = await request("/auth", { redirect: "manual" });
  assert.equal(auth.headers.get("location"), "/sign-in");
});

test("API requests and missing files do not receive the app shell", async (t) => {
  const request = await preview(t);
  const items = await (await request("/api/public/listings")).json();
  assert.equal(items.listings.length, 8);
  assert.equal((await request("/samples/phone.jpg")).headers.get("content-type"), "image/jpeg");
  assert.equal((await request("/assets/missing.js")).status, 404);
  assert.equal((await request("/api/unknown")).status, 404);
  assert.equal((await request("/api/public/me")).status, 401);
  assert.equal((await request("/", { headers: { origin: "https://example.invalid" } })).status, 403);
});
