import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { origin } from "./config.mjs";

const cwd = resolve(import.meta.dirname, "../expo");
const cli = resolve(cwd, "node_modules/expo/bin/cli");
if (!existsSync(cli)) throw new Error("Installer pakkene i expo-mappen først.");

const result = spawnSync(process.execPath, [cli, "export", "--platform", "web", "--max-workers", "2"], {
  cwd,
  stdio: "inherit",
  env: {
    ...process.env,
    CI: "true",
    EXPO_NO_TELEMETRY: "1",
    EXPO_NO_DOTENV: "1",
    EXPO_PUBLIC_LOVABLE_BUILD_KIND: "preview",
    EXPO_PUBLIC_LOVABLE_API_URL: origin,
    EXPO_PUBLIC_SUPABASE_URL: origin,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_second_try_local",
  },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
