import { spawnSync } from "node:child_process";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { clientSettings } from "./release-config.mjs";

const cwd = resolve(import.meta.dirname, "../expo");
const settingsFile = resolve(cwd, ".env.local");
const settings = clientSettings({
  ...(existsSync(settingsFile) ? parseEnv(readFileSync(settingsFile, "utf8")) : {}),
  ...process.env,
});
const output = resolve(cwd, "../dist/web");
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("EXPO_PUBLIC_")));
const result = spawnSync(process.execPath, [
  "node_modules/expo/bin/cli", "export", "--platform", "web",
  "--output-dir", output, "--max-workers", "2",
], {
  cwd,
  stdio: "inherit",
  env: {
    ...env, ...settings, NODE_ENV: "production", EXPO_PUBLIC_LOVABLE_BUILD_KIND: "web",
    EXPO_NO_DOTENV: "1", EXPO_NO_TELEMETRY: "1", CI: "true",
  },
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

const js = readdirSync(output, { recursive: true }).filter((file) => file.endsWith(".js"));
const bundle = js.map((file) => readFileSync(resolve(output, file), "utf8")).join("\n");
for (const value of [settings.EXPO_PUBLIC_LOVABLE_API_URL, settings.EXPO_PUBLIC_SUPABASE_URL, settings.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY]) {
  if (!bundle.includes(value)) throw new Error("Missing public configuration in the web build");
}
if (/127\.0\.0\.1:4178|sb_publishable_second_try_local|staff@example\.com|buyer@example\.com|sb_secret_\w{15,}/.test(bundle)) {
  throw new Error("Unexpected test data or credentials in the web build");
}
console.log("Production web configuration verified.");
