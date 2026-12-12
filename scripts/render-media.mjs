#!/usr/bin/env node
/**
 * Renders the site's own imagery from the real thing — nothing is drawn by hand
 * or generated:
 *
 *   hero poster   the 3D hero, drawn by the production build in headless Chromium,
 *                 for devices that do not run the live stage
 *                 → public/hero/poster-<w>.<hash>.{avif,webp} + src/content/poster.json
 *   social cards  1200×630: the home hero as rendered, and each case study's
 *                 live-preview capture (.capture/<slug>/desktop.png)
 *                 → public/og/aurevia.jpg, public/og/<slug>.jpg
 *   app icons     from public/favicon.svg → favicon-32, apple-touch-icon, icon-192/512, maskable
 *
 * Usage (after `npm run build`, then build again so the poster ships):
 *   node scripts/render-media.mjs            # everything
 *   node scripts/render-media.mjs --only poster|social|icons
 *
 * Headless Chromium draws WebGL with SwiftShader, so this runs on any machine,
 * slowly: allow a minute or two. Needs Playwright with Chromium.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { projects } from '../src/content/projects.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const want = (job) => !only || only === job;
const PORT = 4199;
const BASE = `http://localhost:${PORT}`;
const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 10);

function loadChromium() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright').chromium;
  } catch {
    console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
    process.exit(1);
  }
}

async function startServer() {
  if (!existsSync(path.join(root, 'dist/index.html'))) {
    console.error('dist/ is missing: run `npm run build` first.');
    process.exit(1);
  }
  const server = spawn(process.execPath, [path.join(root, 'scripts/serve.mjs'), 'dist', String(PORT)], {
    cwd: root,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(BASE + '/')).ok) return server;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  server.kill();
  throw new Error('preview server did not start');
}

const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/** Waits until the hero stage reports live, then lets the entrance and blades settle. */
async function waitForStage(page, settleMs) {
  await page.waitForSelector('#top[data-live]', { timeout: 120_000 });
  await page.waitForTimeout(settleMs);
}

/* ── Hero poster ──────────────────────────────────────────────────── */
async function renderPoster(browser) {
  // The anchor normally sits right of centre; for the still it is centred so
  // the frame (1.5× the anchor, for the glow) fits the viewport. The camera is
  // fitted to the anchor, so the object is drawn exactly as on the live page.
  const ANCHOR = 640;
  const SCALE = 1.5;
  const OUT = 1600;
  const frame = ANCHOR * SCALE;
  const context = await browser.newContext({
    viewport: { width: 1000, height: 1000 },
    deviceScaleFactor: OUT / frame,
  });
  const page = await context.newPage();
  await page.addInitScript(
    ({ anchor }) => {
      const css = `
        [data-hero-anchor] { --size: ${anchor}px !important; position: absolute !important;
          left: calc(50% - ${anchor / 2}px) !important; top: calc(50% - ${anchor / 2}px) !important; }
        #top > :not(:first-child) { visibility: hidden !important; }
        header, .grain, body > :not(#root) { visibility: hidden !important; }
        html, body { overflow: hidden !important; }`;
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = css;
        document.head.append(style);
      });
    },
    { anchor: ANCHOR },
  );
  await page.goto(`${BASE}/?tier=high`, { waitUntil: 'load' });
  await waitForStage(page, 20_000);
  const shot = await page.screenshot({
    clip: { x: 500 - frame / 2, y: 500 - frame / 2, width: frame, height: frame },
    type: 'png',
  });
  await context.close();

  const dir = path.join(root, 'public/hero');
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const meta = await sharp(shot).metadata();
  const entry = { width: meta.width, height: meta.height, avif: [], webp: [], lqip: '' };
  for (const width of [640, 960, 1280, 1600].filter((w) => w <= meta.width)) {
    for (const fmt of ['avif', 'webp']) {
      const pipeline = sharp(shot).resize({ width });
      const buf = await (fmt === 'avif' ? pipeline.avif({ quality: 56, effort: 5 }) : pipeline.webp({ quality: 80, effort: 5 })).toBuffer();
      const name = `poster-${width}.${hash(buf)}.${fmt}`;
      await writeFile(path.join(dir, name), buf);
      entry[fmt].push({ src: `/hero/${name}`, width, bytes: buf.length });
    }
  }
  const tiny = await sharp(shot).resize({ width: 24 }).blur(0.6).webp({ quality: 40 }).toBuffer();
  entry.lqip = `data:image/webp;base64,${tiny.toString('base64')}`;
  await writeFile(path.join(root, 'src/content/poster.json'), JSON.stringify(entry, null, 2) + '\n');
  const kb = Math.round(entry.avif.reduce((s, v) => s + v.bytes, 0) / 1024);
  console.log(`poster: ${meta.width}px, ${entry.avif.length} widths (${kb} KB of AVIF in all)`);
}

/* ── Social cards ─────────────────────────────────────────────────── */
async function renderSocial(browser) {
  const dir = path.join(root, 'public/og');
  await mkdir(dir, { recursive: true });

  // Home: the hero as rendered, with the brand mark and headline only.
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = `
        header > div > :not(:first-child), [data-hero-copy], [data-hero-meta], .grain { visibility: hidden !important; }
        #top { min-height: 0 !important; height: 630px !important; }`;
      document.head.append(style);
    });
  });
  await page.goto(`${BASE}/?tier=high`, { waitUntil: 'load' });
  await waitForStage(page, 20_000);
  const shot = await page.screenshot({ type: 'png' });
  await context.close();
  await sharp(shot).resize(1200, 630).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(dir, 'aurevia.jpg'));
  console.log('social: og/aurevia.jpg');

  // Case studies: the opening screen of each live preview, as captured.
  for (const p of projects) {
    const src = path.join(root, '.capture', p.slug, 'desktop.png');
    if (!existsSync(src)) {
      console.warn(`social: no capture for ${p.slug} (run npm run capture) — skipped`);
      continue;
    }
    await sharp(src)
      .resize(1200, 630, { fit: 'cover', position: 'top' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(path.join(dir, `${p.slug}.jpg`));
  }
  console.log(`social: og/<slug>.jpg for ${projects.length} projects`);
}

/* ── App icons ────────────────────────────────────────────────────── */
async function renderIcons() {
  const svg = await readFile(path.join(root, 'public/favicon.svg'));
  const pub = (name) => path.join(root, 'public', name);
  const at = (size) => sharp(svg, { density: (72 * size) / 32 }).resize(size, size);
  await at(32).png().toFile(pub('favicon-32.png'));
  await at(192).png().toFile(pub('icon-192.png'));
  await at(512).png().toFile(pub('icon-512.png'));

  // Full-bleed variants: iOS rounds its own corners, and maskable icons need
  // the mark inside the central safe zone.
  const mark = (await readFile(path.join(root, 'public/favicon.svg'), 'utf8'))
    .replace(/<rect width="32" height="32" rx="7" fill="#050608"\/>/, '')
    .replace(/<svg[^>]*>/, '')
    .replace('</svg>', '');
  const fullBleed = (size, markScale) =>
    sharp(
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}">
          <rect width="32" height="32" fill="#050608"/>
          <g transform="translate(16 16) scale(${markScale}) translate(-16 -16)">${mark}</g>
        </svg>`,
      ),
    ).png();
  await fullBleed(180, 0.86).toFile(pub('apple-touch-icon.png'));
  await fullBleed(512, 0.66).toFile(pub('icon-maskable-512.png'));
  console.log('icons: favicon-32, apple-touch-icon, icon-192, icon-512, icon-maskable-512');
}

/* ── Run ──────────────────────────────────────────────────────────── */
if (want('icons')) await renderIcons();
if (want('poster') || want('social')) {
  const chromium = loadChromium();
  const server = await startServer();
  const browser = await chromium.launch({ args: GL_ARGS });
  try {
    if (want('poster')) await renderPoster(browser);
    if (want('social')) await renderSocial(browser);
  } finally {
    await browser.close();
    server.kill();
  }
}
const files = existsSync(path.join(root, 'public/og')) ? await readdir(path.join(root, 'public/og')) : [];
if (files.length) console.log(`public/og: ${files.length} files`);
