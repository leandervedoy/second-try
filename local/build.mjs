import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { existsSync } from "node:fs";

const root = resolve(import.meta.dirname, "..");
const app = "http://127.0.0.1:4178";
const key = "sb_publishable_second_try_local";
const env = {
  ...process.env,
  NITRO_PRESET: "node-server",
  CI: "true",
  EXPO_NO_TELEMETRY: "1",
  EXPO_PUBLIC_SUPABASE_URL: app,
  EXPO_PUBLIC_LOVABLE_API_URL: app,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  VITE_SUPABASE_URL: app,
  VITE_SUPABASE_PUBLISHABLE_KEY: key,
  SUPABASE_URL: app,
  SUPABASE_PUBLISHABLE_KEY: key,
};
function run(dir, script, ...args) {
  const cwd = resolve(root, dir);
  if (!existsSync(resolve(cwd, script)))
    throw new Error("Install dependencies in " + cwd + " first.");
  const result = spawnSync(process.execPath, [script, ...args], { cwd, env, stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
run(".", "node_modules/vite/bin/vite.js", "build");
run(
  "expo",
  "node_modules/expo/bin/cli",
  "export",
  "--platform",
  "web",
  "--max-workers",
  "2",
  "--output-dir",
  "dist",
);
