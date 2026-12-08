#!/usr/bin/env node
// Dependency-free static server for e2e. Usage: node serve-static.mjs <dir> <port> [basePath]
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const [dirArg, portArg, basePathArg = ""] = process.argv.slice(2);
if (!dirArg || !portArg) {
  console.error("usage: serve-static.mjs <dir> <port> [basePath]");
  process.exit(2);
}
const root = path.resolve(dirArg);
const port = Number(portArg);
const basePath = basePathArg.replace(/\/+$/, "");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

async function isFile(p) {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}

async function send(res, status, file, method) {
  const body = await readFile(file);
  res.writeHead(status, {
    "content-type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    "content-length": body.length,
    "cache-control": "no-store",
  });
  res.end(method === "HEAD" ? undefined : body);
}

const server = createServer(async (req, res) => {
  try {
    const method = req.method ?? "GET";
    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405, { allow: "GET, HEAD" }).end();
      return;
    }
    const url = new URL(req.url ?? "/", "http://localhost");
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400).end("Bad request");
      return;
    }
    if (pathname.includes("\0") || pathname.split(/[\\/]/).includes("..")) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    if (basePath) {
      if (pathname === basePath) {
        res.writeHead(308, { location: `${basePath}/${url.search}` }).end();
        return;
      }
      if (!pathname.startsWith(`${basePath}/`)) {
        res.writeHead(302, { location: `${basePath}/` }).end();
        return;
      }
      pathname = pathname.slice(basePath.length);
    }
    let rel = pathname.replace(/^\/+/, "");
    if (rel === "" || rel.endsWith("/")) rel += "index.html";
    const file = path.resolve(root, rel);
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    if (await isFile(file)) return await send(res, 200, file, method);
    // extensionless path without trailing slash: try dir index
    if (!path.extname(rel) && (await isFile(path.join(file, "index.html")))) {
      res.writeHead(308, { location: `${url.pathname}/${url.search}` }).end();
      return;
    }
    // Nearest 404.html up the directory tree (like Cloudflare Pages), so /blueprint/* gets Blueprint's.
    let dir = path.dirname(file);
    while (dir === root || dir.startsWith(root + path.sep)) {
      const notFound = path.join(dir, "404.html");
      if (await isFile(notFound)) return await send(res, 404, notFound, method);
      if (dir === root) break;
      dir = path.dirname(dir);
    }
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
  } catch (err) {
    console.error(err);
    res.writeHead(500).end("Internal error");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`serving ${root} at http://127.0.0.1:${port}${basePath}/`);
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => server.close(() => process.exit(0)));
