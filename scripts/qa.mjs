#!/usr/bin/env node
/**
 * Release check for the built site, in a real browser (headless Chromium).
 *
 * Every page (the sitemap, everything it links to, and the not-found page) is
 * loaded at phone, tablet, laptop and desktop sizes and scrolled through. Each
 * load must have:
 *   - status 200 (404 for the not-found page), no console errors, no uncaught
 *     exceptions, no failed requests and no requests to other origins
 *   - every image decoded and every scroll-revealed block revealed
 *   - no text or control cut off by the screen edge or by its container
 *   - a title, description, canonical URL and social image, one h1, alt text on
 *     every image and an accessible name on every link, button and field
 * Then, once:
 *   - every internal link resolves, and every #fragment exists on its page
 *     (with --external, every external link answers as well)
 *   - with reduced motion, all content is visible without animation
 *   - the real-time 3D hero starts (WebGL through SwiftShader: slow, but it runs
 *     on any machine)
 *   - the contact endpoint is deployed (GET /api/contact answers 405)
 *
 * Usage:
 *   npm run build && npm run qa
 *   npm run qa -- --base https://example.pages.dev    check a deployed site instead
 *   npm run qa -- --widths 390,1440 --no-3d --external
 *
 * Exits with status 1 if anything fails. Needs Playwright with Chromium
 * (npm i -D playwright && npx playwright install chromium).
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const option = (name) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
const flag = (name) => argv.includes(`--${name}`);

const VIEWPORTS = [
  { name: 'small phone', width: 320, height: 568, touch: true },
  { name: 'iPhone', width: 390, height: 844, touch: true },
  { name: 'Android', width: 412, height: 915, touch: true },
  { name: 'tablet', width: 768, height: 1024, touch: true },
  { name: 'tablet landscape', width: 1024, height: 768, touch: true },
  { name: 'laptop', width: 1440, height: 900, touch: false },
  { name: 'desktop', width: 1920, height: 1080, touch: false },
];
const widths = option('widths')?.split(',').map(Number);
const viewports = widths ? VIEWPORTS.filter((v) => widths.includes(v.width)) : VIEWPORTS;
const CONCURRENCY = Number(option('concurrency') ?? 3);
const NOT_FOUND_PATH = '/qa-this-page-does-not-exist';

/*
 * Containers whose content is meant to run past their edge: the horizontal
 * work reel shows the next slides partly off screen. Matched on the CSS module
 * class name, which keeps the source name (`_track_x1y2z_12`).
 */
const ALLOWED_TO_OVERFLOW = ['#work [class*="_track_"]'];

let failures = 0;
const fail = (where, message) => {
  failures++;
  console.log(`  ✗ ${where}: ${message}`);
};
const pass = (message) => console.log(`  ✓ ${message}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadChromium() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright').chromium;
  } catch {
    console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
    process.exit(1);
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.once('error', reject);
    srv.listen(0, () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function startServer() {
  if (!existsSync(path.join(root, 'dist/index.html'))) {
    console.error('dist/ is missing: run `npm run build` first.');
    process.exit(1);
  }
  const port = await freePort();
  // No contact delivery settings: nothing this check does can send a message.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('CONTACT_') && k !== 'RESEND_API_KEY'));
  const child = spawn(process.execPath, ['scripts/serve.mjs', 'dist', String(port)], { cwd: root, env, stdio: ['ignore', 'ignore', 'inherit'] });
  const base = `http://localhost:${port}`;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/')).ok) return { base, stop: () => child.kill() };
    } catch {
      /* not up yet */
    }
    await sleep(100);
  }
  child.kill();
  throw new Error('The preview server did not start.');
}

/* ── Static crawl: the sitemap and every internal link in the served HTML ── */
async function crawl(base) {
  const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
  const queue = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const seen = new Map(); // path → status
  const sitemapPaths = new Set(queue);
  while (queue.length) {
    const p = queue.shift();
    if (seen.has(p)) continue;
    const res = await fetch(base + p, { redirect: 'manual' });
    seen.set(p, res.status);
    if (res.status !== 200 || !(res.headers.get('content-type') ?? '').includes('text/html')) continue;
    const html = await res.text();
    for (const m of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
      const url = new URL(m[1].replace(/&amp;/g, '&'), base + p);
      if (url.origin === base && !seen.has(url.pathname)) queue.push(url.pathname);
    }
  }
  return { statuses: seen, sitemapPaths };
}

/* ── In-page audit (runs in the browser) ─────────────────────────────────── */
function audit({ allowed }) {
  const vw = document.documentElement.clientWidth;
  const result = { cut: [], images: [], noAlt: [], unnamed: [], unrevealed: [], ids: [], links: [], head: {} };

  // aria-hidden marks decoration: shapes, duplicates, the honeypot.
  const decorative = (el) => Boolean(el.closest('[aria-hidden="true"], [hidden], [inert]'));
  const isAllowed = (el) => allowed.some((sel) => el.closest(sel));
  // Screen-reader-only text lives in a 1px box on purpose.
  const srOnly = (el) => {
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const r = a.getBoundingClientRect();
      if (r.width <= 1 && r.height <= 1 && getComputedStyle(a).overflow !== 'visible') return true;
    }
    return false;
  };
  const short = (s) => (s ?? '').trim().replace(/\s+/g, ' ').slice(0, 48);
  const label = (el) => {
    const cls = typeof el.className === 'string' ? el.className.split(/\s+/).find((c) => c && c !== 'mono') : '';
    const local = cls ? cls.replace(/^_(.+)_[a-z0-9]{5}_\d+$/i, '$1') : '';
    return `<${el.tagName.toLowerCase()}${local ? '.' + local : ''}>`;
  };

  // The horizontal span content of `from` may occupy: the screen, narrowed by
  // `from` and every ancestor that clips overflow.
  const clipBox = (from) => {
    let left = 0;
    let right = vw;
    for (let a = from; a && a !== document.documentElement; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.position === 'fixed') break;
      if (s.overflowX !== 'visible' || /paint|strict|content/.test(s.contain)) {
        const r = a.getBoundingClientRect();
        left = Math.max(left, r.left + a.clientLeft);
        right = Math.min(right, r.left + a.clientLeft + a.clientWidth);
      }
    }
    return { left, right };
  };

  // 1. Text cut off by the screen edge or a clipping container.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const reported = new Set();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim()) continue;
    const el = node.parentElement;
    if (!el || reported.has(el) || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TITLE'].includes(el.tagName)) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none' || decorative(el) || isAllowed(el) || srOnly(el)) continue;
    // Text truncated with an ellipsis is cut on purpose: then only its box must fit.
    const ellipsis = s.textOverflow === 'ellipsis' && s.overflowX !== 'visible';
    range.selectNodeContents(node);
    const r = ellipsis ? el.getBoundingClientRect() : range.getBoundingClientRect();
    if (!r.width || !r.height || r.right <= 0 || r.left >= vw) continue; // off screen on purpose (skip link, honeypot)
    const box = clipBox(ellipsis ? el.parentElement : el);
    if (r.left < box.left - 1 || r.right > box.right + 1) {
      reported.add(el);
      result.cut.push(`${label(el)} "${short(node.textContent)}" spans ${Math.round(r.left)}…${Math.round(r.right)}px, visible ${Math.round(box.left)}…${Math.round(box.right)}px`);
    }
  }
  for (const el of document.querySelectorAll('input:not([type="hidden"]), textarea, select, button')) {
    const r = el.getBoundingClientRect();
    if (!r.width || r.right <= 0 || r.left >= vw || decorative(el) || isAllowed(el)) continue;
    const box = clipBox(el.parentElement);
    if (r.left < box.left - 1 || r.right > box.right + 1) result.cut.push(`${label(el)} spans ${Math.round(r.left)}…${Math.round(r.right)}px, visible ${Math.round(box.left)}…${Math.round(box.right)}px`);
  }

  // 2. Images: decoded, described.
  for (const img of document.images) {
    if (!img.hasAttribute('alt')) result.noAlt.push(img.currentSrc || img.src);
    if (img.complete && img.naturalWidth === 0 && (img.currentSrc || img.src)) result.images.push(img.currentSrc || img.src);
    else if (!img.complete && img.loading !== 'lazy') result.images.push(`${img.currentSrc || img.src} (still loading)`);
  }

  // 3. Accessible names for everything interactive.
  const nameOf = (el) => {
    const byIds = el.getAttribute('aria-labelledby');
    if (byIds) return byIds.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim();
    if (el.getAttribute('aria-label')) return el.getAttribute('aria-label').trim();
    if (el.labels?.length) return [...el.labels].map((l) => l.textContent).join(' ').trim();
    const text = el.textContent?.trim();
    if (text) return text;
    return [...el.querySelectorAll('img[alt], svg title')].map((n) => n.getAttribute?.('alt') ?? n.textContent).join(' ').trim() || el.getAttribute('title') || '';
  };
  for (const el of document.querySelectorAll('a[href], button, input:not([type="hidden"]), textarea, select, [role="button"]')) {
    if (decorative(el)) continue;
    if (!nameOf(el)) result.unnamed.push(`${label(el)}${el.getAttribute('href') ? ` → ${el.getAttribute('href')}` : ''}`);
  }

  // 4. Content left hidden by an entrance that never ran.
  for (const el of document.querySelectorAll('[data-reveal], [data-enter-reveal]')) {
    if (decorative(el)) continue;
    if (Number(getComputedStyle(el).opacity) < 0.95) result.unrevealed.push(`${label(el)} "${short(el.textContent)}"`);
  }
  for (const line of document.querySelectorAll('[data-reveal-lines] .split-line')) {
    const m = new DOMMatrixReadOnly(getComputedStyle(line).transform);
    if (Math.abs(m.m42) > 1) result.unrevealed.push(`line "${short(line.textContent)}"`);
  }

  // 5. Links and anchors, for the cross-page checks.
  result.ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
  result.links = [...document.querySelectorAll('a[href]')].map((a) => a.href);

  // 6. Head.
  const meta = (sel) => document.querySelector(sel)?.getAttribute('content') ?? null;
  result.head = {
    title: document.title,
    lang: document.documentElement.lang,
    description: meta('meta[name="description"]'),
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
    ogImage: meta('meta[property="og:image"]'),
    h1: document.querySelectorAll('h1').length,
    jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => {
      try {
        JSON.parse(s.textContent);
        return true;
      } catch {
        return false;
      }
    }),
  };
  return result;
}

async function scrollThrough(page) {
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const step = Math.round(window.innerHeight * 0.6);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await wait(120);
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await wait(400);
  });
}

/* ── One page at one size ───────────────────────────────────────────────── */
async function checkPage(context, base, vp, route) {
  const where = `${route} @ ${vp.width}px`;
  const url = base + route;
  const page = await context.newPage();
  const problems = [];
  const notes = [];
  const foreign = new Set();
  let recording = true;
  page.on('console', (m) => {
    if (!recording) return;
    if (m.type() === 'error') {
      // The not-found page is served with status 404, and Chromium logs that.
      if (route === NOT_FOUND_PATH && m.location()?.url === url) return;
      problems.push(`console error: ${m.text()}`);
    } else if (m.type() === 'warning') notes.push(`console warning: ${m.text()}`);
  });
  page.on('pageerror', (e) => recording && problems.push(`uncaught: ${e.message}`));
  page.on('requestfailed', (r) => {
    if (!recording) return;
    const err = r.failure()?.errorText ?? '';
    (err === 'net::ERR_ABORTED' ? notes : problems).push(`request failed (${err}): ${r.url()}`);
  });
  page.on('response', (r) => {
    if (!recording || r.status() < 400) return;
    if (route === NOT_FOUND_PATH && r.url() === url && r.status() === 404) return;
    problems.push(`HTTP ${r.status()}: ${r.url()}`);
  });
  page.on('request', (r) => {
    const u = r.url();
    if (recording && !u.startsWith(base) && !/^(data|blob):/.test(u)) foreign.add(u);
  });

  const res = await page.goto(url, { waitUntil: 'load', timeout: 60_000 });
  const expected = route === NOT_FOUND_PATH ? 404 : 200;
  if (res?.status() !== expected) problems.push(`status ${res?.status()} (expected ${expected})`);
  await page.waitForTimeout(1800); // the page's own entrance
  await scrollThrough(page);
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(1800); // the last reveals finish
  const a = await page.evaluate(audit, { allowed: ALLOWED_TO_OVERFLOW });
  recording = false;
  await page.close();

  for (const c of a.cut) problems.push(`cut off: ${c}`);
  for (const i of a.images) problems.push(`image did not load: ${i}`);
  for (const i of a.noAlt) problems.push(`image without alt: ${i}`);
  for (const u of a.unnamed) problems.push(`no accessible name: ${u}`);
  for (const u of a.unrevealed) problems.push(`never revealed: ${u}`);
  for (const f of foreign) problems.push(`request to another origin: ${f}`);
  const h = a.head;
  if (!h.title) problems.push('no <title>');
  if (!h.lang) problems.push('no <html lang>');
  if (!h.description) problems.push('no meta description');
  if (route !== NOT_FOUND_PATH && !h.canonical) problems.push('no canonical URL');
  if (!h.ogImage) problems.push('no og:image');
  if (h.h1 !== 1) problems.push(`${h.h1} <h1> elements (expected 1)`);
  if (h.jsonLd.includes(false)) problems.push('invalid JSON-LD');

  return { where, route, vp, problems: [...new Set(problems)], notes: [...new Set(notes)], audit: a };
}

async function pool(items, size, fn) {
  const out = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

/* ── Main ───────────────────────────────────────────────────────────────── */
const chromium = loadChromium();
const server = option('base') ? { base: option('base').replace(/\/$/, ''), stop() {} } : await startServer();
const { base } = server;
console.log(`QA for ${base}\n`);

try {
  // Routes.
  console.log('Routes');
  const { statuses, sitemapPaths } = await crawl(base);
  const routes = [...statuses].filter(([, s]) => s === 200).map(([p]) => p);
  for (const [p, s] of statuses) if (s !== 200) fail(p, `linked or listed, but answers ${s}`);
  for (const p of sitemapPaths) if (statuses.get(p) !== 200) fail(p, 'listed in the sitemap but not served');
  pass(`${routes.length} pages: ${routes.join(', ')}`);
  for (const file of ['/robots.txt', '/sitemap.xml', '/site.webmanifest', '/favicon.svg']) {
    const r = await fetch(base + file);
    if (r.ok) pass(`${file} served`);
    else fail(file, `answers ${r.status}`);
  }
  const manifest = await (await fetch(base + '/site.webmanifest')).json().catch(() => ({ icons: [] }));
  for (const icon of manifest.icons ?? []) {
    const r = await fetch(new URL(icon.src, base + '/'));
    if (!r.ok) fail('site.webmanifest', `icon ${icon.src} answers ${r.status}`);
  }

  // Pages at every size.
  const browser = await chromium.launch();
  const results = [];
  const pages = [...routes, NOT_FOUND_PATH];
  for (const vp of viewports) {
    console.log(`\n${vp.name} ${vp.width}×${vp.height}`);
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
      isMobile: vp.touch,
      hasTouch: vp.touch,
    });
    const done = await pool(pages, CONCURRENCY, (route) => checkPage(context, base, vp, route));
    await context.close();
    for (const r of done) {
      results.push(r);
      if (r.problems.length) r.problems.forEach((p) => fail(r.where, p));
      else pass(r.route);
    }
  }

  // Links and fragments.
  console.log('\nLinks');
  const idsByPath = new Map();
  for (const r of results) if (!idsByPath.has(r.route)) idsByPath.set(r.route, new Set(r.audit.ids));
  const internal = new Map(); // href → first page that links it
  const external = new Map();
  for (const r of results) {
    for (const href of r.audit.links) {
      const u = new URL(href);
      if (u.origin === new URL(base).origin) {
        if (!internal.has(href)) internal.set(href, r.route);
      } else if (/^https?:$/.test(u.protocol) && !external.has(href)) external.set(href, r.route);
    }
  }
  let linkFailures = 0;
  for (const [href, from] of internal) {
    const u = new URL(href);
    if (u.pathname.startsWith('/api/')) continue;
    if (u.pathname === from) {
      // Same page (the skip link, section anchors): only the fragment matters.
      if (u.hash && !idsByPath.get(from)?.has(decodeURIComponent(u.hash.slice(1)))) {
        linkFailures++;
        fail(from, `link to ${u.hash}: no element with that id`);
      }
      continue;
    }
    const status = statuses.get(u.pathname) ?? (await fetch(base + u.pathname, { redirect: 'manual' })).status;
    if (status !== 200) {
      linkFailures++;
      fail(from, `link to ${u.pathname} answers ${status}`);
    } else if (u.hash && !idsByPath.get(u.pathname)?.has(decodeURIComponent(u.hash.slice(1)))) {
      linkFailures++;
      fail(from, `link to ${u.pathname}${u.hash}: no element with that id`);
    }
  }
  if (!linkFailures) pass(`${internal.size} internal links resolve`);
  if (flag('external')) {
    for (const [href, from] of external) {
      let status = 0;
      try {
        const head = await fetch(href, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(15_000) });
        status = head.status;
        if (status === 405 || status === 403) status = (await fetch(href, { redirect: 'follow', signal: AbortSignal.timeout(15_000) })).status;
      } catch (e) {
        status = String(e.cause?.code ?? e.name);
      }
      if (typeof status === 'number' && status < 400) pass(`${href} → ${status}`);
      else fail(from, `external link ${href} → ${status}`);
    }
  } else {
    console.log(`  · ${external.size} external links not checked (pass --external to check them)`);
  }

  // Reduced motion: nothing may depend on an animation to become visible.
  console.log('\nReduced motion');
  const reduced = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  for (const route of routes.slice(0, 2)) {
    const r = await checkPage(reduced, base, { width: 390, name: 'reduced motion' }, route);
    if (r.problems.length) r.problems.forEach((p) => fail(`${route} (reduced motion)`, p));
    else pass(`${route}: all content visible`);
  }
  await reduced.close();
  await browser.close();

  // The real-time hero.
  if (!flag('no-3d')) {
    console.log('\n3D hero');
    const gl = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const page = await gl.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    const t0 = Date.now();
    // SwiftShader is a software renderer, which the site would normally spare
    // the stage; ?tier= forces it.
    await page.goto(`${base}/?tier=low`, { waitUntil: 'load' });
    const live = await page
      .waitForSelector('#top[data-live] canvas', { timeout: 90_000 })
      .then(() => true)
      .catch(() => false);
    await page.waitForTimeout(1500);
    if (live) pass(`stage running after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    else fail('/?tier=low', 'the 3D stage did not start');
    errors.forEach((e) => fail('/?tier=low', `console error: ${e}`));
    await gl.close();
  }

  // The contact endpoint.
  console.log('\nContact endpoint');
  const contact = await fetch(`${base}/api/contact`);
  if (contact.status === 405) pass('GET /api/contact → 405 (the Pages Function is deployed)');
  else fail('/api/contact', `GET answers ${contact.status}, expected 405 from the Pages Function`);

  // Chromium's software GL (no GPU in headless mode) reports its own read-backs
  // as performance warnings; they are not the page's doing.
  const warnings = [...new Set(results.flatMap((r) => r.notes))].filter((n) => !/GL Driver Message/.test(n));
  if (warnings.length) {
    console.log('\nNotes (not failures)');
    warnings.slice(0, 20).forEach((n) => console.log(`  · ${n}`));
  }
} finally {
  server.stop();
}

console.log(failures ? `\n${failures} problem${failures === 1 ? '' : 's'} found.` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
