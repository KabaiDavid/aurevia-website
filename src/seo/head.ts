import { useEffect } from 'react';
import { projectBySlug, projectIndex, projects } from '../content/projects';
import { site } from '../content/site';

const HOME_IMAGE_ALT =
  'AUREVIA Development Technologies: the headline “We create what’s next.” beside a real-time chrome aperture of machined blades lit in electric blue.';

export interface HeadData {
  title: string;
  description: string;
  path: string;
  image: string;
  imageAlt: string;
  type: 'website' | 'article';
  noindex?: boolean;
  jsonLd: object[];
  status: 200 | 404;
}

const abs = (path: string) => `${site.url}${path}`;

const organization = {
  '@type': 'Organization',
  '@id': `${site.url}/#organization`,
  name: site.legalName,
  alternateName: site.name,
  url: `${site.url}/`,
  logo: abs('/icon-512.png'),
  description: site.description,
  slogan: site.headline.join(' '),
  ...(site.email ? { email: site.email } : {}),
};

/** Head data for any pathname the site serves. */
export function headFor(pathname: string): HeadData {
  const path = pathname.replace(/\/+$/, '') || '/';

  if (path === '/') {
    return {
      title: 'AUREVIA Development Technologies — We create what’s next',
      description: `${site.description} Premium websites, e-commerce, AI automation, digital strategy, creative direction and interactive experiences.`,
      path: '/',
      image: abs('/og/aurevia.jpg'),
      imageAlt: HOME_IMAGE_ALT,
      type: 'website',
      status: 200,
      jsonLd: [
        { '@context': 'https://schema.org', ...organization },
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          '@id': `${site.url}/#website`,
          name: site.legalName,
          url: `${site.url}/`,
          publisher: { '@id': `${site.url}/#organization` },
          inLanguage: 'en',
        },
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'Selected work',
          itemListElement: projects.map((p, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: abs(`/work/${p.slug}`),
            name: p.name,
          })),
        },
      ],
    };
  }

  const work = path.match(/^\/work\/([^/]+)$/);
  if (work) {
    const p = projectBySlug(work[1]);
    if (p) {
      const n = String(projectIndex(p.slug) + 1).padStart(2, '0');
      return {
        title: `${p.name} — ${p.type} | AUREVIA`,
        description: `${p.summary} ${p.type} for ${p.sector.toLowerCase()} in ${p.location}.`,
        path,
        image: abs(`/og/${p.slug}.jpg`),
        imageAlt: `${p.name} — the live preview’s opening screen.`,
        type: 'article',
        status: 200,
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CreativeWork',
            name: `${p.name} — ${p.concept}`,
            headline: p.headline,
            description: p.summary,
            url: abs(path),
            image: abs(`/og/${p.slug}.jpg`),
            dateCreated: p.year,
            genre: p.type,
            keywords: [...p.stack, ...p.typefaces].join(', '),
            position: n,
            creator: { '@id': `${site.url}/#organization` },
            ...(p.live ? { workExample: { '@type': 'WebSite', url: p.liveUrl, name: `${p.name} — live preview` } } : {}),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'AUREVIA', item: `${site.url}/` },
              { '@type': 'ListItem', position: 2, name: 'Selected work', item: abs('/#work') },
              { '@type': 'ListItem', position: 3, name: p.name, item: abs(path) },
            ],
          },
        ],
      };
    }
  }

  if (path === '/privacy') {
    return {
      title: 'Privacy — AUREVIA Development Technologies',
      description: 'How the AUREVIA website handles the information you send through the contact form. No tracking, no advertising cookies.',
      path,
      image: abs('/og/aurevia.jpg'),
      imageAlt: HOME_IMAGE_ALT,
      type: 'website',
      status: 200,
      jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Privacy', url: abs(path), publisher: { '@id': `${site.url}/#organization` } }],
    };
  }

  return {
    title: 'Page not found — AUREVIA',
    description: 'This page does not exist. Return to the AUREVIA index.',
    path,
    image: abs('/og/aurevia.jpg'),
    imageAlt: HOME_IMAGE_ALT,
    type: 'website',
    noindex: true,
    status: 404,
    jsonLd: [],
  };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Serialises head data into tags for the prerendered HTML. */
export function renderHead(h: HeadData): string {
  const canonical = h.path === '/' ? `${site.url}/` : abs(h.path);
  const tags = [
    `<title>${esc(h.title)}</title>`,
    `<meta name="description" content="${esc(h.description)}">`,
    h.noindex ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${canonical}">`,
    `<meta property="og:site_name" content="${esc(site.legalName)}">`,
    `<meta property="og:type" content="${h.type}">`,
    `<meta property="og:title" content="${esc(h.title)}">`,
    `<meta property="og:description" content="${esc(h.description)}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:image" content="${h.image}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(h.imageAlt)}">`,
    `<meta property="og:locale" content="en">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(h.title)}">`,
    `<meta name="twitter:description" content="${esc(h.description)}">`,
    `<meta name="twitter:image" content="${h.image}">`,
    ...h.jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
  ];
  return tags.join('\n    ');
}

function setMeta(selector: string, attr: string, value: string) {
  const el = document.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector);
  if (el) el.setAttribute(attr, value);
}

/** Keeps title, description and social tags in sync during client-side navigation. */
export function useDocumentHead(pathname: string) {
  useEffect(() => {
    const h = headFor(pathname);
    document.title = h.title;
    const canonical = h.path === '/' ? `${site.url}/` : abs(h.path);
    setMeta('meta[name="description"]', 'content', h.description);
    setMeta('link[rel="canonical"]', 'href', canonical);
    setMeta('meta[property="og:title"]', 'content', h.title);
    setMeta('meta[property="og:description"]', 'content', h.description);
    setMeta('meta[property="og:url"]', 'content', canonical);
    setMeta('meta[property="og:image"]', 'content', h.image);
    setMeta('meta[name="twitter:title"]', 'content', h.title);
    setMeta('meta[name="twitter:description"]', 'content', h.description);
    setMeta('meta[name="twitter:image"]', 'content', h.image);
  }, [pathname]);
}
