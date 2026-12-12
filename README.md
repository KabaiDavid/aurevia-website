# AUREVIA Development Technologies — website

The studio's official site: a real-time 3D hero, nine portfolio case studies captured from the live
preview sites, and a working contact form, prerendered to static HTML and served from Cloudflare Pages.

## Stack

- **Vite + React 19 + TypeScript**, React Router. Every route is prerendered to its own HTML file at
  build time (`scripts/prerender.mjs`), then hydrated, so pages load fast, are indexable and read
  without JavaScript.
- **Three.js through React Three Fiber** (+ postprocessing) for the hero aperture: machined geometry,
  physical materials, a studio-lit environment and bloom.
- **GSAP** (ScrollTrigger, SplitText, ScrambleText) for scroll choreography and text reveals,
  **Lenis** for smooth scrolling, **Framer Motion** for interface state changes.
- **Cloudflare Pages** for hosting, with a **Pages Function** (`functions/api/contact.ts`) for the form.

## Commands

Node 22 (see `.nvmrc`). The production build itself needs Node ≥ 20.19. The helper scripts and the
local preview load TypeScript files directly, so they need Node 22.18 or later.

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Typecheck, client build, SSR build, prerender every route into `dist/` |
| `npm run preview` | Serve `dist/` at http://localhost:4173 the way Cloudflare Pages does: clean URLs, `_headers`, the 404 page and the real `/api/contact` function |
| `npm run qa` | Check the built site in headless Chromium (see [Quality checks](#quality-checks)) |
| `npm run capture` | Capture fresh screenshots of every portfolio project from its live preview into `.capture/` |
| `npm run images` | Encode `.capture/` into responsive, content-hashed AVIF/WebP in `public/work/` and `src/content/media.json` |
| `npm run media` | Render the hero poster, social cards and app icons from the built site |

`qa`, `capture` and `media` need Playwright with Chromium, which is not a project dependency:
`npm i -D playwright && npx playwright install chromium`.

## Deploying to Cloudflare Pages

In the Cloudflare dashboard go to **Workers & Pages → Create → Pages → Connect to Git**, choose this
repository and set:

| Setting | Value |
| --- | --- |
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | *(empty)* |

`.nvmrc` selects Node 22. Everything in `functions/` is deployed as Pages Functions automatically, and
`public/_headers` sets the security and caching headers. To deploy from a terminal instead, run
`npm run build && npx wrangler pages deploy` (`wrangler.toml` names the project and output folder).

### Build variables

Set these under **Settings → Variables and Secrets** for the build. Vite writes them into the pages.

| Variable | Purpose |
| --- | --- |
| `VITE_SITE_URL` | The public origin, used for canonical links, Open Graph URLs, `sitemap.xml` and `robots.txt`. Defaults to `https://aurevia-website.pages.dev`; set it to the custom domain or the project's actual `*.pages.dev` address. |
| `VITE_CONTACT_EMAIL` | A public email address to show in the contact section, menu and footer. When unset, no address is shown and the form is the only channel. |

### Contact form delivery

The form posts to `/api/contact`. The function validates the message, rejects foreign origins, filters
bots (a honeypot field and a minimum fill time) and limits size. It then delivers the message
through every channel that is configured:

| Setting | Channel |
| --- | --- |
| `RESEND_API_KEY` (secret) + `CONTACT_TO_EMAIL` | Email through [Resend](https://resend.com). `CONTACT_FROM_EMAIL` sets a sender on your verified domain. |
| `CONTACT_WEBHOOK_URL` | JSON POST to any webhook. The payload includes `text` (Slack) and `content` (Discord). |
| KV binding `CONTACT_SUBMISSIONS` | Stores each message in Workers KV and enables per-IP rate limiting. |
| `ALLOWED_ORIGINS` | Optional, comma-separated: other origins allowed to post (the site's own origin always is). |

Until at least one channel is configured, the endpoint answers `503` and the form tells visitors the
contact service is not connected yet. It never pretends a message was sent. To try delivery locally:
`CONTACT_WEBHOOK_URL=https://… npm run preview`.

## Content

All copy lives in `src/content/`:

- `projects.ts`: the nine portfolio projects, their live preview URLs and case-study text.
- `services.ts`: the six capabilities, each with its own generative visual (`src/visuals/`).
- `studio.ts`: principles and process.
- `site.ts`: name, navigation and the variables above.

The case studies describe what each live site shows. There are no invented clients, results,
statistics or testimonials, and fields with no confirmed answer are left out rather than filled. A
project whose preview is offline is marked `live: false`: its page shows the captured screens and
says the live preview is offline (Bucks Moon Garden's preview currently answers 522).

### Refreshing portfolio images

```sh
npm run capture             # or: npm run capture -- --only seviche
npm run images
npm run build && npm run media && npm run build   # poster and social cards from the new build
```

## How the hero behaves

- The 3D stage loads only after the headline has animated in. Its shaders compile asynchronously and
  rendering pauses when it is off screen.
- A quality tier is chosen per device (blade count, pixel ratio, shadows). If frames run slow, the
  pixel ratio drops; if they stay slow, the stage hands over to a still poster rendered from the same
  scene (`public/hero/`).
- Software renderers, reduced-motion settings and browsers without WebGL 2 get the poster
  straight away.
- For testing, `?tier=high`, `medium`, `low` or `off` forces a tier (a forced tier never falls back).

## Accessibility and motion

Semantic landmarks and headings, a skip link, visible focus states and labelled controls. The menu
traps focus. Form errors are announced and focus moves to them. The custom cursor appears only
with a fine pointer. With `prefers-reduced-motion`, smooth scrolling, reveals, parallax and the live
3D stage are switched off and all content is shown at once.

## Quality checks

`npm run qa` serves `dist/` (or checks a deployed site with `--base https://…`) and loads every page at
320, 390, 412, 768, 1024, 1440 and 1920 px. It scrolls through each page and fails on:

- console errors, uncaught exceptions, failed or third-party requests
- images that do not load, content that never reveals, and text or controls cut off by the screen
  edge or their container
- missing titles, descriptions, canonical URLs, social images, alt text or accessible names, and
  more or fewer than one `h1`
- broken internal links or `#fragments`

It also checks reduced motion, the live 3D stage and the deployed contact function. Add `--external`
to test outbound links, `--widths 390,1440` to narrow the run, and `--no-3d` to skip the WebGL check.

## Structure

```
functions/api/contact.ts   contact form endpoint (Cloudflare Pages Function)
public/                    static files: _headers, icons, manifest, portfolio images, poster, social cards
scripts/                   prerender, local preview, QA, capture and image pipelines
src/
  sections/                the home page, sections 01–08
  routes/                  home, case study, privacy, not found
  three/                   the hero stage: geometry, materials, quality tiers
  visuals/                 the capability visuals (canvas)
  motion/                  GSAP setup, reveals, smooth scrolling
  transition/              page transitions (shutter, and the image that opens into a case study)
  components/              navigation, menu, cursor, buttons, contact form
  seo/                     per-route head tags and structured data
  content/                 all copy and media manifests
```
