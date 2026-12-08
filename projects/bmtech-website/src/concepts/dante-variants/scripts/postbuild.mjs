// After `vite build`: copy dist/index.html to dist/{a,b,c}/index.html (one bundle, three paths)
// and to dist/404.html so GitHub Pages deep links fall back to the SPA.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dist = process.env.DIST_DIR || "dist";
for (const v of ["a", "b", "c"]) {
  mkdirSync(join(dist, v), { recursive: true });
  copyFileSync(join(dist, "index.html"), join(dist, v, "index.html"));
}
mkdirSync(join(dist, "__ab"), { recursive: true });
copyFileSync(join(dist, "index.html"), join(dist, "__ab", "index.html"));
copyFileSync(join(dist, "index.html"), join(dist, "404.html"));
writeFileSync(join(dist, ".nojekyll"), "");
console.log("postbuild: dist/{a,b,c}/index.html and dist/404.html written");

// GitHub Pages answers an unknown path with 404.html and an HTTP 404 status. With PAGES_ROUTE_COPIES=1 every known
// route (the oracle inventory plus the static routes in each variant's router) also gets its own index.html,
// so deep links like /c/book return 200. Unknown paths still fall back to 404.html (the SPA renders there too).
if (process.env.PAGES_ROUTE_COPIES === "1") {
  let n = 0;
  mkdirSync(join(dist, "showcase"), { recursive: true });
  copyFileSync(join(dist, "index.html"), join(dist, "showcase", "index.html")); n++;
  const srcFiles = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? srcFiles(p) : /\.tsx$/.test(f) ? [p] : []; });
  for (const v of ["a", "b", "c"]) {
    const routes = new Set();
    const inv = `oracle/controls-inventory.${v}.json`;
    if (existsSync(inv)) for (const r of JSON.parse(readFileSync(inv, "utf8")).routes) routes.add(r.path);
    for (const f of srcFiles(`src/variants/${v}`)) for (const m of readFileSync(f, "utf8").matchAll(/path="([^"*:]+)"/g)) routes.add("/" + m[1].replace(/^\//, ""));
    for (const r of routes) {
      if (r === "/" || r.startsWith("*") || r.includes(":") || r.includes("__ab")) continue;
      const dir = join(dist, v, ...r.split("/").filter(Boolean));
      mkdirSync(dir, { recursive: true });
      copyFileSync(join(dist, "index.html"), join(dir, "index.html")); n++;
    }
  }
  console.log(`postbuild: ${n} route index.html copies written`);
}
