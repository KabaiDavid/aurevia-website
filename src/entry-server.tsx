import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { App } from './App';
import { headFor, renderHead } from './seo/head';
import { projects, projectBySlug } from './content/projects';
import { getMedia, srcSet, type MediaEntry } from './content/media';
import { site } from './content/site';

/** Every URL that is prerendered to its own HTML file. */
export const routes: { url: string; file: string }[] = [
  { url: '/', file: 'index.html' },
  ...projects.map((p) => ({ url: `/work/${p.slug}`, file: `work/${p.slug}.html` })),
  { url: '/privacy', file: 'privacy.html' },
  { url: '/404', file: '404.html' },
];

export const siteUrl = site.url;

const imagePreload = (entry: MediaEntry, sizes: string, media?: string) =>
  `<link rel="preload" as="image" type="image/avif" imagesrcset="${srcSet(entry.avif)}" imagesizes="${sizes}"${media ? ` media="${media}"` : ''} fetchpriority="high">`;

/**
 * The largest image above the fold on each route, fetched with the HTML. The
 * home page has none: its hero is type and a real-time render (the still
 * poster only loads on devices that will not run the 3D stage).
 */
export function preloadsFor(url: string): string[] {
  const m = url.match(/^\/work\/([^/]+)$/);
  const p = m && projectBySlug(m[1]);
  if (!p) return [];
  // The case hero is art-directed (ProjectImage, SMALL_SCREEN): preload only
  // the capture each screen will actually show.
  const desktop = getMedia(p.slug, 'desktop');
  const mobile = getMedia(p.slug, 'mobile');
  if (desktop && mobile) {
    return [imagePreload(desktop, '100vw', '(min-width: 821px)'), imagePreload(mobile, '100vw', '(max-width: 820px)')];
  }
  return desktop ? [imagePreload(desktop, '100vw')] : [];
}

export function render(url: string) {
  const html = renderToString(
    <StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </StrictMode>,
  );
  const head = headFor(url);
  return { html, head: renderHead(head), status: head.status, noindex: Boolean(head.noindex) };
}
