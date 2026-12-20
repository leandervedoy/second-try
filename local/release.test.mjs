import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clientSettings } from "../scripts/release-config.mjs";

const settings = {
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_" + "x".repeat(28),
  EXPO_PUBLIC_SUPABASE_URL: "https://accounts.example.com",
  EXPO_PUBLIC_LOVABLE_API_URL: "https://api.example.com",
};

test("publishable settings exclude test and server credentials", () => {
  const built = clientSettings({ ...settings, SUPABASE_SERVICE_ROLE_KEY: "private" });
  assert.equal(built.SUPABASE_SERVICE_ROLE_KEY, undefined);
  for (const key of ["", "sb_secret_" + "x".repeat(30), "sb_publishable_second_try_local"]) {
    assert.throws(() => clientSettings({ ...settings, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key }));
  }
});

test("release URLs are public HTTPS origins", () => {
  for (const url of ["http://127.0.0.1:4178", "https://127.0.0.1", "https://dev.local", "https://example.com/?token=private"]) {
    assert.throws(() => clientSettings({ ...settings, EXPO_PUBLIC_LOVABLE_API_URL: url }));
  }
});

test("this branch cannot auto-publish to Vercel", () => {
  const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.equal(vercel.git.deploymentEnabled["codex/second-try-release"], false);
  assert.equal(vercel.outputDirectory, "dist/web");
});
