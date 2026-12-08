// Zero-dependency static server for dist/ with per-variant SPA fallback.
// Usage: node scripts/serve.mjs [--port N]   (npm run start -- --port N)
// Serves <BASE_PREFIX>/... ; unknown paths under /a|b|c fall back to that variant's index.html,
// everything else to dist/index.html (the root does variant assignment).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const args = process.argv.slice(2);
const pi = args.indexOf("--port");
const PORT = Number(pi >= 0 ? args[pi + 1] : process.env.PORT || 5181);
const PREFIX = (process.env.BASE_PREFIX ?? "").replace(/\/$/, "");
const ROOT = resolve("dist");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".woff": "font/woff",
  ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".webm": "video/webm", ".mp4": "video/mp4",
};
const isFile = async (p) => { try { return (await stat(p)).isFile(); } catch { return false; } };

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (PREFIX) {
      if (!path.startsWith(PREFIX)) { res.writeHead(404).end("not found"); return; }
      path = path.slice(PREFIX.length) || "/";
    }
    const safe = normalize(path).replace(/^(\.\.[/\\])+/, "");
    let file = join(ROOT, safe);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    if (!(await isFile(file)) && (await isFile(join(file, "index.html")))) file = join(file, "index.html");
    let status = 200;
    if (!(await isFile(file))) {
      if (extname(safe) && !safe.endsWith(".html")) { res.writeHead(404).end("not found"); return; }
      const m = safe.match(/^\/(a|b|c)(\/|$)/);
      file = m ? join(ROOT, m[1], "index.html") : join(ROOT, "index.html");
    }
    const body = await readFile(file);
    const type = TYPES[extname(file)] || "application/octet-stream";
    res.writeHead(status, { "content-type": type, "cache-control": file.endsWith(".html") ? "no-cache" : "public, max-age=31536000, immutable" });
    res.end(body);
  } catch (e) {
    res.writeHead(500).end(String(e));
  }
}).listen(PORT, "127.0.0.1", () => console.log(`serve: http://127.0.0.1:${PORT}${PREFIX}/ (dist)`));
