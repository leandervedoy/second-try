// Server routing and client generation use the same file-to-URL mapping.
const URL_PREFIX = "/api/public";

export function routePath(file: string): string {
  const segments = file
    .replace(/\.tsx?$/, "")
    .split(/[/.]/)
    .filter(
      (segment) => segment !== "index" && segment !== "route" && !/^\(.*\)$/.test(segment) && !segment.startsWith("_"),
    )
    .map((segment) => segment.replace(/_$/, ""));
  return [URL_PREFIX, ...segments].join("/");
}
