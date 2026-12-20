import { spawn } from "node:child_process";
import { origin } from "./config.mjs";
import { startPreview } from "./preview.mjs";

const link = origin + "/";
const ready = async () => {
  try {
    const result = await fetch(link + "local-health", { signal: AbortSignal.timeout(1500) });
    return (await result.json()).product === "second-try-local";
  } catch {
    return false;
  }
};
if (!(await ready())) {
  startPreview();
  if (!(await ready())) throw new Error("Kunne ikke starte den lokale butikken.");
  console.log(
    "La dette vinduet stå åpent mens du bruker testbutikken. Trykk Ctrl+C for å avslutte.",
  );
}
spawn("explorer.exe", [link], { detached: true, stdio: "ignore", windowsHide: true }).unref();
