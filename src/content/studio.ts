/**
 * How the studio works. Each statement describes a practice that is visible
 * in the projects themselves (audits, verified content, performance and
 * accessibility checks) — not aspirations, and no numbers.
 */

export interface Principle {
  index: string;
  title: string;
  body: string;
}

export const principles: Principle[] = [
  {
    index: '01',
    title: 'Bespoke, never templated',
    body: 'No themes and no page builders. Every interface starts from a blank canvas and one idea that only your brand could own.',
  },
  {
    index: '02',
    title: 'Engineering as a craft',
    body: 'Typed, prerendered, accessible code with performance budgets — the invisible work that keeps a beautiful site fast, findable and dependable.',
  },
  {
    index: '03',
    title: 'Motion with intent',
    body: 'Animation that guides attention and explains — never decoration for its own sake — and that steps aside for anyone who prefers reduced motion.',
  },
  {
    index: '04',
    title: 'Integrity in every detail',
    body: 'Every fact verified, nothing invented. No stock filler, no fabricated reviews, no inflated numbers — on the sites we build, or on our own.',
  },
];

export interface Step {
  index: string;
  title: string;
  kicker: string;
  body: string;
  outputs: string[];
}

export const process: Step[] = [
  {
    index: '01',
    title: 'Audit',
    kicker: 'Start with what exists',
    body: 'Every page crawled, every fact checked, every point of friction written down. We learn what your current presence does well before deciding what to change.',
    outputs: ['Content & technical audit', 'Verified facts inventory', 'Opportunities report'],
  },
  {
    index: '02',
    title: 'Concept',
    kicker: 'Find the one idea',
    body: 'A single concept that only your brand could own — the idea that shapes structure, story and interaction, and gives every later decision a reason.',
    outputs: ['Creative concept', 'Information architecture', 'Journey & content plan'],
  },
  {
    index: '03',
    title: 'Design',
    kicker: 'Type, light and motion together',
    body: 'Typography, art direction and motion choreographed as one system — designed and tested in the browser, at every screen size, from the start.',
    outputs: ['Design system', 'Motion language', 'Interactive prototypes'],
  },
  {
    index: '04',
    title: 'Engineer',
    kicker: 'Built to last',
    body: 'Typed, prerendered and accessible code. Optimised media, structured data and content kept as data — so the site stays fast and easy to evolve.',
    outputs: ['Production codebase', 'Content as data', 'Edge infrastructure'],
  },
  {
    index: '05',
    title: 'Launch',
    kicker: 'Measured, then shipped',
    body: 'Every route tested across devices, every link checked, performance measured — then deployed to the edge, documented and handed over with care.',
    outputs: ['Cross-device QA', 'Performance & accessibility checks', 'Deployment & handover'],
  },
];

export interface TechGroup {
  index: string;
  title: string;
  items: string[];
}

export const technology: TechGroup[] = [
  { index: 'A', title: 'Real-time graphics', items: ['WebGL 2', 'Three.js', 'React Three Fiber', 'GLSL shaders', 'Blender pipelines'] },
  { index: 'B', title: 'Motion systems', items: ['GSAP', 'ScrollTrigger', 'Lenis', 'Framer Motion', 'View Transitions'] },
  { index: 'C', title: 'Application frameworks', items: ['React', 'Next.js', 'Vite', 'TypeScript', 'Preact'] },
  { index: 'D', title: 'Intelligent systems', items: ['LLM integration', 'AI agents', 'Retrieval (RAG)', 'Workflow automation', 'Evaluation'] },
  { index: 'E', title: 'Edge infrastructure', items: ['Cloudflare Pages', 'Workers & Functions', 'Static prerendering', 'AVIF / WebP pipelines'] },
  { index: 'F', title: 'Quality engineering', items: ['WCAG 2.2 AA', 'Core Web Vitals', 'Structured data', 'Playwright & axe-core QA'] },
];
