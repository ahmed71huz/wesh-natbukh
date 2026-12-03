/**
 * FILE: scripts/serve.mjs
 * PURPOSE: Tiny static file server (Node built-ins only). Serves the built site and adds the security headers from headers.config.json to EVERY response.
 * USED BY: `npm run preview`, Playwright (webServer), Lighthouse, the verify round.
 *
 * Environment variables (both optional):
 *   PORT      port to listen on (default 4173)
 *   DIST_DIR  folder to serve, must be inside the project (default "dist")
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The project folder (this file lives in <project>/scripts).
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// File extension -> Content-Type. Anything not listed is sent as a plain download type.
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

/** Reads the security headers once at start-up. */
function loadHeaders() {
  const cfg = JSON.parse(readFileSync(path.join(root, 'headers.config.json'), 'utf8'));
  return cfg.headers;
}

/**
 * Reads PORT. Throws an Error that names the variable if the value is not a valid port.
 * Why: a typo like PORT=abc should give a clear message, not a confusing crash.
 */
export function readPort(env = process.env) {
  const raw = env.PORT;
  if (raw === undefined || raw === '') return 4173;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a whole number from 1 to 65535 (got "${raw}")`);
  }
  return port;
}

/**
 * Reads DIST_DIR and returns an absolute path. Throws an Error that names the variable
 * if the folder is not inside the project (so we never serve arbitrary folders).
 */
export function readDistDir(env = process.env) {
  const requested = env.DIST_DIR || 'dist';
  const resolved = path.resolve(root, requested);
  if (resolved === root || !resolved.startsWith(root + path.sep)) {
    throw new Error(`DIST_DIR must be a folder inside the project (got "${requested}")`);
  }
  return resolved;
}

/** Starts the server and resolves with the http.Server once it is listening. */
export function startServer({ port, distDir, host = '127.0.0.1' }) {
  const headers = loadHeaders();
  const distRoot = path.resolve(distDir);

  // Sends a small text response (404, 405). Security headers are always included.
  function send(res, status, type, body, method, extra = {}) {
    res.writeHead(status, {
      ...headers,
      'Content-Type': type,
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'no-cache',
      ...extra,
    });
    res.end(method === 'HEAD' ? undefined : body);
  }

  const notFound = (res, method) => send(res, 404, TYPES['.txt'], 'Not found', method);

  const server = createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    // Only reading is allowed: GET and HEAD.
    if (method !== 'GET' && method !== 'HEAD') {
      send(res, 405, TYPES['.txt'], 'Method not allowed', method, { Allow: 'GET, HEAD' });
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    } catch {
      notFound(res, method);
      return;
    }
    // Reject null bytes and backslashes (tricks used to escape the folder).
    if (pathname.includes('\0') || pathname.includes('\\')) {
      notFound(res, method);
      return;
    }
    if (pathname.endsWith('/')) pathname += 'index.html';
    // Path traversal guard: the final path must stay inside the dist folder.
    const filePath = path.resolve(distRoot, '.' + pathname);
    if (filePath !== distRoot && !filePath.startsWith(distRoot + path.sep)) {
      notFound(res, method);
      return;
    }
    try {
      const info = await stat(filePath);
      if (!info.isFile()) {
        notFound(res, method);
        return;
      }
      const data = await readFile(filePath);
      const type = TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
      res.writeHead(200, {
        ...headers,
        'Content-Type': type,
        'Content-Length': data.length,
        'Cache-Control': 'no-cache',
      });
      res.end(method === 'HEAD' ? undefined : data);
    } catch {
      notFound(res, method);
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}

// Run directly (`node scripts/serve.mjs`): read the env vars and start.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const port = readPort();
    const distDir = readDistDir();
    await startServer({ port, distDir });
    process.stdout.write(`Serving ${path.basename(distDir)} at http://127.0.0.1:${port}/\n`);
  } catch (err) {
    process.stderr.write(`Server failed: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}
