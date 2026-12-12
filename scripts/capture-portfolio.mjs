#!/usr/bin/env node
/**
 * Captures real screenshots of every portfolio project from its live preview.
 *
 *   node scripts/capture-portfolio.mjs                 # all projects
 *   node scripts/capture-portfolio.mjs --only seviche  # one project
 *   node scripts/capture-portfolio.mjs --url bucks-moon-garden=http://localhost:8765/
 *
 * Writes lossless PNGs to .capture/<slug>/ (git-ignored):
 *   desktop.png  1440×900 viewport at 2×, after the intro animation has played
 *   page.png     1440-wide page at 1×, reduced motion, first ~7200 px
 *   mobile.png   390×844 viewport at 3×
 * Then run `npm run images` to encode them into public/work/<slug>/.
 *
 * Needs Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`).
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { projects } from '../src/content/projects.ts';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
  process.exit(1);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outRoot = path.join(root, '.capture');

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const overrides = new Map(
  args.flatMap((a, i) => (a === '--url' ? [args[i + 1].split('=')] : [])).map(([k, ...v]) => [k, v.join('=')]),
);

const HIDE_SCROLLBARS = `
  html { scrollbar-width: none !important; }
  ::-webkit-scrollbar { display: none !important; }
`;
const PAGE_MAX = 7200;

async function settle(page, ms) {
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.waitForTimeout(ms);
}

async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.75);
    const limit = Math.min(document.documentElement.scrollHeight, 9000);
    for (let y = 0; y < limit; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 140));
    }
    window.scrollTo(0, 0);
  });
}

async function capture(browser, project) {
  const url = overrides.get(project.slug) ?? project.liveUrl;
  const dir = path.join(outRoot, project.slug);
  await mkdir(dir, { recursive: true });
  console.log(`→ ${project.slug}  ${url}`);

  // 1 · Desktop hero, motion on, after the intro has played.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load', timeout: 60_000 });
    await page.addStyleTag({ content: HIDE_SCROLLBARS });
    await settle(page, 6500);
    await page.screenshot({ path: path.join(dir, 'desktop.png') });
    await ctx.close();
  }

  // 2 · Long page, reduced motion so every section is in its finished state.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load', timeout: 60_000 });
    await page.addStyleTag({ content: HIDE_SCROLLBARS });
    await settle(page, 1500);
    await scrollThrough(page);
    await settle(page, 1800);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.screenshot({
      path: path.join(dir, 'page.png'),
      fullPage: true,
      clip: { x: 0, y: 0, width: 1440, height: Math.min(height, PAGE_MAX) },
    });
    await ctx.close();
  }

  // 3 · Mobile hero.
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load', timeout: 60_000 });
    await page.addStyleTag({ content: HIDE_SCROLLBARS });
    await settle(page, 6500);
    await page.screenshot({ path: path.join(dir, 'mobile.png') });
    await ctx.close();
  }
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
for (const project of projects) {
  if (only && project.slug !== only) continue;
  if (!project.live && !overrides.has(project.slug)) {
    console.log(`… ${project.slug}: preview offline — pass --url ${project.slug}=<local url> to capture it`);
    continue;
  }
  try {
    await capture(browser, project);
  } catch (err) {
    failed++;
    console.error(`✗ ${project.slug}: ${err.message}`);
  }
}
await browser.close();
console.log(failed ? `Done with ${failed} failure(s).` : 'Done.');
process.exit(failed ? 1 : 0);
