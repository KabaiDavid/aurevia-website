/**
 * Local preview that behaves like Cloudflare Pages:
 *   - clean URLs (/work/slug → work/slug.html, /x.html → 308 /x)
 *   - 404.html with status 404 for unknown paths
 *   - headers from dist/_headers
 *   - brotli / gzip for text, as Cloudflare compresses it
 *   - /api/* handled by the real Pages Functions in functions/ (Node strips the types)
 *
 * Usage: node scripts/serve.mjs [dir=dist] [port=4173]
 * Contact delivery can be exercised with env vars, e.g. CONTACT_WEBHOOK_URL=… npm run preview
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, constants as zlib, gzipSync } from 'node:zlib';

const [, , dirArg = 'dist', portArg = '4173'] = process.argv;
const root = resolve(dirArg);
const port = Number(portArg);
const functionsDir = resolve('functions');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const COMPRESSIBLE = /^(text\/|application\/(json|xml|manifest\+json)|image\/svg\+xml)/;

/* _headers: "pattern" lines followed by indented "Name: value" lines */
async function loadHeaderRules() {
  let raw = '';
  try {
    raw = await readFile(join(root, '_headers'), 'utf8');
  } catch {
    return [];
  }
  const rules = [];
  let current = null;
  for (const lineRaw of raw.split('\n')) {
    if (!lineRaw.trim() || lineRaw.trim().startsWith('#')) continue;
    if (!/^\s/.test(lineRaw)) {
      const pattern = lineRaw.trim();
      const re = new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/:\w+/g, '[^/]+') + '$');
      current = { pattern, re, headers: [] };
      rules.push(current);
    } else if (current) {
      const i = lineRaw.indexOf(':');
      if (i > 0) current.headers.push([lineRaw.slice(0, i).trim(), lineRaw.slice(i + 1).trim()]);
    }
  }
  return rules;
}
const headerRules = await loadHeaderRules();

async function isFile(p) {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}

async function resolveStatic(pathname) {
  const rel = decodeURIComponent(pathname).replace(/^\/+/, '');
  const base = resolve(root, rel);
  if (base !== root && !base.startsWith(root + sep)) return null;
  if (pathname.endsWith('/')) return (await isFile(join(base, 'index.html'))) ? join(base, 'index.html') : null;
  if (await isFile(base)) return base;
  if (await isFile(base + '.html')) return base + '.html';
  if (await isFile(join(base, 'index.html'))) return join(base, 'index.html');
  return null;
}

function toWebRequest(req, url) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  headers.set('cf-connecting-ip', req.socket.remoteAddress ?? '127.0.0.1');
  const hasBody = !['GET', 'HEAD'].includes(req.method ?? 'GET');
  return new Request(url, { method: req.method, headers, body: hasBody ? Readable.toWeb(req) : undefined, duplex: 'half' });
}

async function runFunction(req, res, url) {
  const file = join(functionsDir, url.pathname.replace(/^\/+/, '') + '.ts');
  if (!file.startsWith(functionsDir + sep) || !(await isFile(file))) return false;
  const mod = await import(pathToFileURL(file).href);
  const method = (req.method ?? 'GET').toUpperCase();
  const handler = mod[`onRequest${method[0]}${method.slice(1).toLowerCase()}`] ?? mod.onRequest;
  if (!handler) return false;
  const request = toWebRequest(req, url);
  const response = await handler({ request, env: { ...process.env }, params: {}, data: {}, waitUntil() {}, next: () => new Response(null, { status: 404 }) });
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
  return true;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/') && (await runFunction(req, res, url))) return;

    // Pages drops ".html" and "/index" from URLs.
    if (url.pathname.endsWith('.html') || url.pathname.endsWith('/index')) {
      const clean = url.pathname.replace(/(\/index)?\.html$|\/index$/, '') || '/';
      res.writeHead(308, { location: clean + url.search });
      return res.end();
    }
    if (url.pathname.length > 1 && url.pathname.endsWith('/') && !(await isFile(join(root, url.pathname, 'index.html')))) {
      res.writeHead(308, { location: url.pathname.replace(/\/+$/, '') + url.search });
      return res.end();
    }

    let file = await resolveStatic(url.pathname);
    let status = 200;
    if (!file) {
      file = join(root, '404.html');
      status = 404;
    }
    let body = await readFile(file);
    const headers = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' };
    for (const rule of headerRules) if (rule.re.test(url.pathname)) for (const [k, v] of rule.headers) headers[k.toLowerCase()] = v;
    if (COMPRESSIBLE.test(headers['content-type']) && body.length > 1024) {
      const accepts = String(req.headers['accept-encoding'] ?? '');
      headers.vary = 'accept-encoding';
      if (/\bbr\b/.test(accepts)) {
        body = brotliCompressSync(body, { params: { [zlib.BROTLI_PARAM_QUALITY]: 5 } });
        headers['content-encoding'] = 'br';
      } else if (/\bgzip\b/.test(accepts)) {
        body = gzipSync(body);
        headers['content-encoding'] = 'gzip';
      }
    }
    res.writeHead(status, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (err) {
    console.error(err);
    res.writeHead(500, { 'content-type': 'text/plain' });
    res.end('Internal error');
  }
});

server.listen(port, () => console.log(`serving ${root} at http://localhost:${port}`));
