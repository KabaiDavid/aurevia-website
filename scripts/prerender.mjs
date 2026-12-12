/**
 * Static site generation: renders every route with the SSR bundle and writes
 * real HTML into dist/, then adds sitemap.xml and robots.txt.
 *
 *   dist/index.html                 /
 *   dist/work/<slug>.html           /work/<slug>   (Cloudflare Pages serves clean URLs)
 *   dist/privacy.html               /privacy
 *   dist/404.html                   any unknown path (served with status 404)
 */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const ssrDir = join(root, 'dist-ssr');

const template = await readFile(join(dist, 'index.html'), 'utf8');
for (const mark of ['<!--app-preload-->', '<!--app-head-->', '<!--app-html-->']) {
  if (!template.includes(mark)) throw new Error(`index.html template is missing ${mark}`);
}

const { routes, render, preloadsFor, siteUrl } = await import(pathToFileURL(join(ssrDir, 'entry-server.js')).href);

// The two text faces used above the fold are preloaded on every page.
const assets = await readdir(join(dist, 'assets'));
const fonts = ['mona-sans-latin-standard-normal', 'martian-mono-latin-standard-normal'].map((stem) => {
  const file = assets.find((f) => f.startsWith(stem) && f.endsWith('.woff2'));
  if (!file) throw new Error(`font ${stem} not found in dist/assets`);
  return `<link rel="preload" href="/assets/${file}" as="font" type="font/woff2" crossorigin>`;
});

let count = 0;
for (const route of routes) {
  const { html, head } = render(route.url);
  const preload = [...fonts, ...preloadsFor(route.url)].join('\n    ');
  const page = template
    .replace('<!--app-preload-->', preload)
    .replace('<!--app-head-->', head)
    .replace('<!--app-html-->', html);
  const file = join(dist, route.file);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, page);
  count++;
}

const today = new Date().toISOString().slice(0, 10);
const indexable = routes.filter((r) => r.url !== '/404');
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable
  .map((r) => `  <url><loc>${siteUrl}${r.url === '/' ? '/' : r.url}</loc><lastmod>${today}</lastmod></url>`)
  .join('\n')}
</urlset>
`;
await writeFile(join(dist, 'sitemap.xml'), sitemap);
await writeFile(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);

await rm(ssrDir, { recursive: true, force: true });
console.log(`prerendered ${count} pages → dist/ (site URL ${siteUrl})`);
