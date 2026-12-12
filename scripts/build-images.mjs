#!/usr/bin/env node
/**
 * Encodes the raw captures in .capture/<slug>/ into responsive, content-hashed
 * AVIF + WebP files in public/work/<slug>/, and writes src/content/media.json
 * (dimensions, srcsets and a tiny blurred placeholder for every image).
 *
 *   node scripts/build-images.mjs            # every project with captures
 *   node scripts/build-images.mjs havana-rumba
 *
 * Hashed names let public/_headers cache /work/* as immutable.
 */
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const captureDir = path.join(root, '.capture');
const publicDir = path.join(root, 'public');
const manifestPath = path.join(root, 'src/content/media.json');

/** Variant recipes: which widths to emit, and the encoder settings. */
const RECIPES = {
  desktop: { widths: [640, 1024, 1600, 2400], avif: { quality: 52, effort: 4 }, webp: { quality: 74, effort: 5 } },
  mobile: { widths: [390, 780], avif: { quality: 54, effort: 4 }, webp: { quality: 76, effort: 5 } },
  // The long page is shown small and slowly scrolled: one modest width is plenty.
  page: { widths: [760, 1200], avif: { quality: 48, effort: 4 }, webp: { quality: 66, effort: 5 } },
};

const only = process.argv[2];
const manifest = existsSync(manifestPath) ? JSON.parse(await readFile(manifestPath, 'utf8')) : {};

const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 10);

async function encode(slug, kind, srcFile) {
  const recipe = RECIPES[kind];
  const src = sharp(srcFile);
  const meta = await src.metadata();
  const outDir = path.join(publicDir, 'work', slug);
  const entry = { width: meta.width, height: meta.height, avif: [], webp: [], lqip: '' };

  for (const w of recipe.widths) {
    const width = Math.min(w, meta.width);
    const pipeline = sharp(srcFile).resize({ width, withoutEnlargement: true });
    for (const fmt of ['avif', 'webp']) {
      const buf = await pipeline.clone()[fmt](recipe[fmt]).toBuffer();
      const name = `${kind}-${width}.${hash(buf)}.${fmt}`;
      await writeFile(path.join(outDir, name), buf);
      entry[fmt].push({ src: `/work/${slug}/${name}`, width, bytes: buf.length });
    }
  }
  // 24px-wide blurred placeholder, inlined as a data URI.
  const tiny = await sharp(srcFile).resize({ width: 24 }).blur(0.6).webp({ quality: 40 }).toBuffer();
  entry.lqip = `data:image/webp;base64,${tiny.toString('base64')}`;
  return entry;
}

const slugs = (await readdir(captureDir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
for (const slug of slugs) {
  if (only && slug !== only) continue;
  const outDir = path.join(publicDir, 'work', slug);
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  manifest[slug] = {};
  for (const kind of Object.keys(RECIPES)) {
    const file = path.join(captureDir, slug, `${kind}.png`);
    if (!existsSync(file)) continue;
    manifest[slug][kind] = await encode(slug, kind, file);
  }
  const total = Object.values(manifest[slug]).flatMap((e) => [...e.avif, ...e.webp]).reduce((s, f) => s + f.bytes, 0);
  console.log(`✓ ${slug.padEnd(22)} ${(total / 1024).toFixed(0)} KB across ${Object.keys(manifest[slug]).length} images`);
}

const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
await writeFile(manifestPath, JSON.stringify(sorted, null, 2) + '\n');
console.log(`Wrote ${path.relative(root, manifestPath)}`);
