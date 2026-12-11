import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const appDir = fileURLToPath(new URL("../app", import.meta.url));
const SAMPLE_ID = "00000000-0000-4000-8000-000000000000";

/** Every page in `app/` as a URL path; route groups dropped, dynamic segments filled in. */
export function pageRoutes(): string[] {
  const routes: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "page.tsx") {
        const segments = relative(appDir, dir)
          .split(sep)
          .filter((s) => s && !(s.startsWith("(") && s.endsWith(")")))
          .map((s) => (s.startsWith("[") ? SAMPLE_ID : s));
        routes.push("/" + segments.join("/"));
      }
    }
  };
  walk(appDir);
  return routes.sort();
}
