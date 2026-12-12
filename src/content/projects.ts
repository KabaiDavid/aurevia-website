/**
 * Selected work — the single source of truth for every project.
 *
 * Every fact here comes from the project's own repository (README, styles,
 * structured data) or from its live preview. Nothing is invented: there are no
 * client quotes, no results and no metrics that were not measured and written
 * down in the project itself.
 *
 * This file is plain data so that Node scripts (screenshot capture, sitemap)
 * can import it directly: keep it free of imports other than `import type`.
 */

export interface Swatch {
  name: string;
  hex: string;
}

export interface Highlight {
  title: string;
  body: string;
}

export interface Project {
  slug: string;
  name: string;
  /** What the business is, in a few words. */
  sector: string;
  location: string;
  year: string;
  /** Nature of the work, as the project itself describes it. */
  type: string;
  /** The site being reimagined. */
  source: string;
  /** Real preview URL published by the developer. */
  liveUrl: string;
  /** False when the preview currently does not respond. */
  live: boolean;
  /** False when the preview forbids being framed (X-Frame-Options). */
  embeddable: boolean;
  /** The project's own headline, as published. */
  headline: string;
  /** Name of the creative idea. */
  concept: string;
  /** One sentence for cards and meta descriptions. */
  summary: string;
  /** Case-study narrative. */
  idea: string[];
  highlights: Highlight[];
  stack: string[];
  typefaces: string[];
  palette: Swatch[];
  /** UI tint drawn from the project's own palette. */
  accent: string;
}

export const projects: Project[] = [
  {
    slug: 'havana-rumba',
    name: 'Havana Rumba',
    sector: 'Four Cuban restaurants & tapas bars',
    location: 'Louisville, KY',
    year: '2026',
    type: 'Website rebuild',
    source: 'havanarumbaonline.com',
    liveUrl: 'https://havana-rumba.pages.dev/',
    live: true,
    embeddable: true,
    headline: 'Come for the flavor. Stay for the rhythm.',
    concept: 'The Rhythm',
    summary:
      'An editorial rebuild for a family of four Cuban restaurants, built around the one thing they do every single night: live music.',
    idea: [
      'The audit crawled all eleven public pages and found a strong brand hidden behind a template: menus published only as nine poster images, ordering buried in pop-ups, and a headline assembled from pictures of text.',
      'The verified differentiator was live music every night — and rumba is a rhythm. So the site moves like an evening out: discover, feel, desire, trust, visit, order. Every section is composed differently, and the brand’s own ¿Dónde? ¿Qué? ¿Cómo? finally takes the stage.',
    ],
    highlights: [
      { title: 'A real, searchable menu', body: 'Around 180 items transcribed from poster images into accessible HTML, with live search, dietary filters and a scroll-spy category bar.' },
      { title: 'Ordering in one click', body: 'One dialog lists all four locations with pickup, delivery and a live open-now status computed in Louisville time.' },
      { title: 'Facts carried over verbatim', body: 'Hours, prices, history and guest reviews were verified against the live site — lightly trimmed, never reworded.' },
      { title: 'No framework at all', body: 'Static HTML, one stylesheet and one small script. Responsive WebP imagery with explicit dimensions, so nothing shifts as it loads.' },
    ],
    stack: ['Static HTML', 'CSS', 'Vanilla JS', 'Python build', 'WebP pipeline'],
    typefaces: ['Bodoni Moda', 'Archivo'],
    palette: [
      { name: 'Midnight ink', hex: '#15110E' },
      { name: 'Cuban red', hex: '#A2271F' },
      { name: 'Rum amber', hex: '#D4923A' },
      { name: 'Jungle green', hex: '#1F3328' },
      { name: 'Warm ivory', hex: '#F4ECDF' },
    ],
    accent: '#D4923A',
  },
  {
    slug: 'bucks-moon-garden',
    name: 'Buck’s Moon Garden',
    sector: 'Continental fine dining & bar',
    location: 'Old Louisville, KY',
    year: '2026',
    type: 'Digital experience concept',
    source: 'buckslou.com',
    liveUrl: 'https://bucks-moon-garden.pages.dev/',
    live: false,
    embeddable: false,
    headline: 'A little magic after dark.',
    concept: 'The Moon Garden',
    summary:
      'A concept that turns a visit to the website into walking into the restaurant after dark — white flowers on deep green walls, candlelight, bourbon and live piano.',
    idea: [
      'Buck’s lives in the historic Mayflower building in Old Louisville. The concept treats the website like the dining room after dark: white flowers against deep green walls, antique china, candlelight and the piano.',
      'Nine chapters carry the evening from the garden gate to the last course — including a scroll-driven moonrise that reveals the Moon Garden itself.',
    ],
    highlights: [
      { title: 'A scroll-driven moonrise', body: 'The Moon Garden chapter reveals itself as the moon rises with the visitor’s scroll. With reduced motion, every effect turns off and the page shows its finished state.' },
      { title: 'Every bourbon, searchable', body: 'The full bourbon and bottled-in-bond list, plus the wine list, rendered as real HTML with instant search.' },
      { title: 'Menus that know the time', body: 'The menus page opens on whichever menu is being served next, in Louisville time. Deep links work for lunch, dinner and dessert.' },
      { title: 'One consistent grade', body: 'Buck’s own photography, unified by a custom grading pipeline: shadows lean green, highlights lean warm. No stock and no AI imagery.' },
    ],
    stack: ['Static HTML', 'CSS', 'Vanilla JS', 'Python build', 'Pillow + NumPy grading'],
    typefaces: ['Cormorant Garamond', 'Jost'],
    palette: [
      { name: 'Moon Garden green', hex: '#10251B' },
      { name: 'Deep emerald', hex: '#192F24' },
      { name: 'Muted champagne', hex: '#C5B18A' },
      { name: 'Warm ivory', hex: '#F4EFE5' },
      { name: 'Soft black', hex: '#171714' },
    ],
    accent: '#C5B18A',
  },
  {
    slug: 'seviche',
    name: 'Seviche',
    sector: 'Latin restaurant · Chef Anthony Lamas',
    location: 'Bardstown Road, Louisville, KY',
    year: '2026',
    type: 'Website redesign',
    source: 'sevicherestaurant.com',
    liveUrl: 'https://seviche-premium-website.pages.dev/',
    live: true,
    embeddable: false,
    headline: 'Latin soul. Southern roots.',
    concept: 'Latin soul, Southern roots',
    summary:
      'A bespoke redesign for Chef Anthony Lamas’ Latin restaurant — prerendered, typed, and crowned by a lime drawn with its own ray-tracing shader.',
    idea: [
      'Seviche pairs Latin tradition with classic Southern ingredients. The redesign gives that pairing an editorial voice: Bodoni Moda against Hanken Grotesk, burgundy and terracotta against warm ivory.',
      'Instead of a 3D library, the signature lime is a compact WebGL ray-tracing shader — about eighty lines — while motion runs on a single observer and a single animation loop.',
    ],
    highlights: [
      { title: 'A ray-traced lime', body: 'Roughly eighty lines of WebGL: a real-time ray tracer instead of a downloaded 3D model or library.' },
      { title: 'Prerendered Preact', body: 'Every page ships as complete HTML from a Vite + TypeScript + Preact build, then hydrates.' },
      { title: 'A menu that guards itself', body: 'The full menu lives in one data file. Homepage dishes are looked up by name, so the build fails if a featured dish disappears.' },
      { title: 'Nothing left behind', body: 'Redirects preserve the old Squarespace URLs, so existing links and search rankings keep working.' },
    ],
    stack: ['Vite', 'TypeScript', 'Preact', 'Static prerendering', 'WebGL shader'],
    typefaces: ['Bodoni Moda', 'Hanken Grotesk'],
    palette: [
      { name: 'Burgundy 900', hex: '#2A0C11' },
      { name: 'Burgundy 500', hex: '#85303D' },
      { name: 'Terracotta', hex: '#B85B3C' },
      { name: 'Charcoal', hex: '#0E0C0C' },
      { name: 'Ivory', hex: '#F4EEE3' },
    ],
    accent: '#B85B3C',
  },
  {
    slug: '8020-at-kaelins',
    name: '80/20 at Kaelin’s',
    sector: 'Birthplace of the cheeseburger',
    location: 'Newburg Road, Louisville, KY',
    year: '2026',
    type: 'Website redesign',
    source: '8020atkaelins.com',
    liveUrl: 'https://8020-at-kaelins.pages.dev/',
    live: true,
    embeddable: false,
    headline: 'The Original. Reimagined.',
    concept: 'The Original. Reimagined.',
    summary:
      'An editorial in five chapters for the reputed birthplace of the cheeseburger: the burger is the icon, the history is the story, the restaurant is the experience.',
    idea: [
      'The page reads like a short editorial in five chapters — Story, The Icon, The House, Private Events, Visit. Bodoni Moda echoes 1930s menu printing and the neon script; Schibsted Grotesk keeps it contemporary.',
      'Motion is cinematic but restrained: a slow push-in on the hero photograph, masked headline reveals, an 80/20 counter that tallies up with its ratio bar, and a sticky image stage that follows the room you are reading about.',
    ],
    highlights: [
      { title: 'An editorial in five chapters', body: 'Story · The Icon · The House · Private Events · Visit — one narrative instead of a stack of templates.' },
      { title: 'The 80/20 counter', body: 'The name is the recipe: a counter tallies up beside its own ratio bar.' },
      { title: 'Accessibility, measured', body: 'An axe-core audit reported zero WCAG 2 A/AA violations, with a skip link, landmarks and a keyboard-closable menu.' },
      { title: 'Fast first paint', body: 'A Vite build with no runtime framework, AVIF and WebP imagery, preloaded fonts and a map that loads only on request.' },
    ],
    stack: ['Vite', 'Vanilla JS', 'CSS', 'AVIF/WebP pipeline'],
    typefaces: ['Bodoni Moda', 'Schibsted Grotesk'],
    palette: [
      { name: 'Oxblood', hex: '#4B1218' },
      { name: 'Burgundy', hex: '#7A1F2B' },
      { name: 'Antique brass', hex: '#B48A4F' },
      { name: 'Dark walnut', hex: '#2A1A14' },
      { name: 'Warm cream', hex: '#F2E8D8' },
    ],
    accent: '#D6B47C',
  },
  {
    slug: 'molly-malones',
    name: 'Molly Malone’s',
    sector: 'Irish pubs & restaurants',
    location: 'Louisville & Covington, KY',
    year: '2026',
    type: 'Website rebuild',
    source: 'mollymalonesirishpub.com',
    liveUrl: 'https://molly-malones-premium-website.pages.dev/',
    live: true,
    embeddable: true,
    headline: 'Good people. Great pours. No ordinary nights.',
    concept: 'The Pour',
    summary:
      'Two Irish pubs, one perfect pint: a WebGL stout that pours as you scroll — and drains when you scroll back.',
    idea: [
      'It begins with a clean glass. The homepage centrepiece is The Pour: the stout’s level is set directly by scroll position, with a nitrogen cascade that settles to black under a creamy head.',
      'The rest of the site is built for the way a pub actually runs — live open-until badges for the bar and kitchen, and an events calendar that works out the next dates by itself.',
    ],
    highlights: [
      { title: 'The Pour', body: 'Transmissive glass with refraction and dispersion, a cascading stout and a micro-bubble head — all driven by scroll.' },
      { title: 'Graceful by design', body: 'three.js loads only near the section and is skipped on Save-Data, slow networks and low-memory devices; an SVG pint shares the same timeline as the fallback.' },
      { title: 'Events that schedule themselves', body: 'Weekly, monthly and one-off events are computed from data. Past events disappear automatically.' },
      { title: 'Cache-proof deploys', body: 'Content-hashed CSS and JS, so a visitor can never see new pages with an old stylesheet.' },
    ],
    stack: ['Static Node build', 'Vanilla JS', 'three.js', 'WebGL', 'View Transitions'],
    typefaces: ['Cormorant Garamond', 'Manrope'],
    palette: [
      { name: 'Oak', hex: '#15100C' },
      { name: 'Emerald', hex: '#0C3428' },
      { name: 'Burgundy', hex: '#7B2530' },
      { name: 'Brass', hex: '#B48A4A' },
    ],
    accent: '#3F8F72',
  },
  {
    slug: 'varanese',
    name: 'Varanese',
    sector: 'New American restaurant · Chef John Varanese',
    location: 'Frankfort Avenue, Louisville, KY',
    year: '2026',
    type: 'Website redesign',
    source: 'varanese.com',
    liveUrl: 'https://varanese-premium-website.pages.dev/',
    live: true,
    embeddable: true,
    headline: 'An evening worth remembering.',
    concept: 'The Art of an Evening',
    summary:
      'A homepage that plays out as one evening on Frankfort Avenue — from 5 PM to 11 PM — while an evening clock moves forward with your scroll.',
    idea: [
      'The story moves through arrival, the bar, the kitchen, the chef, the Veranda, recognition, this week’s events and private dining, and ends at your table.',
      'A fixed evening clock advances as you scroll. The palette darkens from dusk ivory to late-night espresso, with brass as the light source and the logo’s burgundy used sparingly.',
    ],
    highlights: [
      { title: 'An evening clock', body: 'Scroll position becomes the time of night, from 5:00 PM to 11:00 PM.' },
      { title: 'The water wall', body: 'A canvas artwork suggests the Veranda’s twenty-foot slate water wall. It pauses off-screen and stills under reduced motion.' },
      { title: 'Prerendered React', body: 'Every route is rendered to real HTML at build time with its own metadata and structured data — and works with JavaScript disabled.' },
      { title: 'QA at eight widths', body: 'A Playwright script visits every route from 375 to 1920 pixels and checks errors, overflow, images, alt text and links.' },
    ],
    stack: ['React 18', 'Vite', 'TypeScript', 'Static prerendering', 'Canvas 2D', 'Playwright QA'],
    typefaces: ['Fraunces', 'Hanken Grotesk'],
    palette: [
      { name: 'Espresso', hex: '#18110E' },
      { name: 'Brass', hex: '#A9834D' },
      { name: 'Burgundy', hex: '#7C1D2C' },
      { name: 'Champagne', hex: '#DCCAA9' },
      { name: 'Dusk ivory', hex: '#F4EDE2' },
    ],
    accent: '#CFAE74',
  },
  {
    slug: 'wild-swann',
    name: 'Wild Swann',
    sector: 'Restaurant & bourbon bar · The Grady Hotel',
    location: 'Downtown Louisville, KY',
    year: '2026',
    type: 'Website rebuild',
    source: 'wildswann.com',
    liveUrl: 'https://wild-swann-premium.pages.dev/',
    live: true,
    embeddable: false,
    headline: 'Where Kentucky comes alive.',
    concept: 'The Liquid Portrait',
    summary:
      'A cinematic, fully static rebuild for a bourbon bar inside The Grady Hotel — with a WebGL glass whose colour follows the cocktail you are reading.',
    idea: [
      'Wild Swann is built on defying convention, so the rebuild leans cinematic: a pinned timeline, parallax and text that lights up as it scrolls into view.',
      'Its signature is a liquid portrait — a top-down view into the glass, rendered in about 2 KB of WebGL, whose tint follows whichever cocktail is on screen.',
    ],
    highlights: [
      { title: 'A liquid portrait', body: 'About 2 KB of WebGL, no three.js. It renders only while visible and falls back to a CSS gradient.' },
      { title: 'Scroll-lit storytelling', body: 'GSAP ScrollTrigger drives a pinned timeline and parallax — loaded only after the page itself.' },
      { title: 'Menus rendered at build time', body: 'Full, crawlable menus come from one data file; curated highlights pull their prices from the same source.' },
      { title: 'Every URL preserved', body: 'Page addresses match the existing site exactly, so search rankings and shared links carry over.' },
    ],
    stack: ['Vite', 'Vanilla JS', 'GSAP', 'WebGL', 'Build-time HTML transforms'],
    typefaces: ['Bodoni Moda', 'Instrument Sans'],
    palette: [
      { name: 'Ink', hex: '#0C0A08' },
      { name: 'Walnut', hex: '#16110D' },
      { name: 'Amber', hex: '#C98A3C' },
      { name: 'Brass', hex: '#B59A6A' },
      { name: 'Emerald', hex: '#17332A' },
    ],
    accent: '#E9B56B',
  },
  {
    slug: 'grind-burger-kitchen',
    name: 'Grind Burger Kitchen',
    sector: 'Chef-driven burgers',
    location: 'NuLu, Louisville, KY',
    year: '2026',
    type: 'Website rebuild',
    source: 'grindburgerkitchen.com',
    liveUrl: 'https://grind-burger-kitchen.pages.dev/',
    live: true,
    embeddable: true,
    headline: 'From the grind up.',
    concept: 'The Grinder Plate',
    summary:
      'The logo is a meat-grinder die — so the homepage shows the food only through the plate’s holes, until scrolling turns the plate and pushes through.',
    idea: [
      'The Grind logo is a meat-grinder die, and that plate became the whole idea. On the homepage the real food photo is visible only through its holes; scrolling turns the plate and pushes through the centre bore into the full image.',
      'The palette comes from the printed menu rather than a luxury template: butcher-paper cream, ink, char and Grind red.',
    ],
    highlights: [
      { title: 'The Grinder Plate', body: 'One GSAP ScrollTrigger timeline, loaded on demand, turns the plate and pushes through the centre bore.' },
      { title: 'From Wix to static', body: 'A ground-up Next.js static export with unique metadata per page — and every old URL preserved.' },
      { title: 'An indexable menu', body: 'Transcribed from the printed menu into real HTML with Menu and FAQ structured data — no PDFs, no images of text.' },
      { title: 'Ordering untouched', body: 'Ordering, reservations and gift cards stay on their existing platforms — none of the ordering infrastructure was rebuilt.' },
    ],
    stack: ['Next.js static export', 'TypeScript', 'GSAP ScrollTrigger', 'sharp'],
    typefaces: ['Alfa Slab One', 'Archivo', 'Instrument Serif'],
    palette: [
      { name: 'Butcher paper', hex: '#F1EADF' },
      { name: 'Ink', hex: '#141110' },
      { name: 'Char', hex: '#0F0D0C' },
      { name: 'Grind red', hex: '#A3182F' },
    ],
    accent: '#E0485C',
  },
  {
    slug: 'garage-on-market',
    name: 'Garage on Market',
    sector: 'Wood-fired pizza & cocktails · Garage Bar',
    location: 'NuLu, Louisville, KY',
    year: '2026',
    type: 'Website rebuild',
    source: 'garageonmarket.com',
    liveUrl: 'https://garage-on-market.pages.dev/',
    live: true,
    embeddable: true,
    headline: 'Where horsepower meets happy hour.',
    concept: 'Service Bay',
    summary:
      'A former auto service garage, told as numbered service bays — from the brick oven to the bar, the art and the lot.',
    idea: [
      'Garage Bar lives in a former auto service garage. The concept shows that past as numbered bays: The Building, The Oven, The Bar, Art at Garage, The Lot, Book the Garage and Find the Garage.',
      'It is a static site with no framework and no runtime dependencies — plain HTML, CSS and JavaScript put together by a small Node build.',
    ],
    highlights: [
      { title: 'Seven service bays', body: 'The page is organised like the building itself, one numbered bay at a time.' },
      { title: 'Zero dependencies', body: 'A dependency-free Node build that also checks every referenced asset exists before anything ships.' },
      { title: 'The original hero loop', body: 'The brand’s own video, re-encoded for every device as WebM VP9 and MP4 H.264.' },
      { title: 'Responsive photography', body: 'Restaurant photography in AVIF, WebP and JPEG at three widths, served through one template tag.' },
    ],
    stack: ['Static HTML', 'CSS', 'Vanilla JS', 'Node build', 'AVIF/WebP/JPEG'],
    typefaces: ['Big Shoulders Display', 'Archivo', 'Instrument Serif', 'IBM Plex Mono'],
    palette: [
      { name: 'Ink', hex: '#0E0D0C' },
      { name: 'Steel', hex: '#26231F' },
      { name: 'Bone', hex: '#EFE8DC' },
      { name: 'Ember', hex: '#FF5B1F' },
      { name: 'Neon', hex: '#8DFF5A' },
    ],
    accent: '#FF7A3D',
  },
];

export const projectBySlug = (slug: string): Project | undefined => projects.find((p) => p.slug === slug);

export const projectIndex = (slug: string): number => projects.findIndex((p) => p.slug === slug);

export const nextProject = (slug: string): Project => {
  const i = projectIndex(slug);
  return projects[(i + 1) % projects.length];
};
