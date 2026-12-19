import { spawn } from "node:child_process";

const link = "http://127.0.0.1:4178/";
const ready = async () => {
  try {
    const result = await fetch(link + "local-health", { signal: AbortSignal.timeout(1500) });
    return (await result.json()).product === "second-try-local";
  } catch {
    return false;
  }
};
if (!(await ready())) {
  await import("./preview.mjs");
  if (!(await ready())) throw new Error("Kunne ikke starte den lokale butikken.");
  console.log(
    "La dette vinduet stå åpent mens du bruker testbutikken. Trykk Ctrl+C for å avslutte.",
  );
}
spawn("explorer.exe", [link], { detached: true, stdio: "ignore", windowsHide: true }).unref();
