export type ServiceVisual = 'grid' | 'commerce' | 'neural' | 'vector' | 'composition' | 'terrain';

export interface Service {
  id: string;
  index: string;
  title: string;
  /** Short line shown in the index. */
  line: string;
  description: string;
  deliverables: string[];
  visual: ServiceVisual;
  /** Caption for the live visual, describing what it depicts. */
  caption: string;
}

export const services: Service[] = [
  {
    id: 'websites',
    index: '01',
    title: 'Premium Website Development',
    line: 'Bespoke websites, engineered from a blank canvas.',
    description:
      'Hand-built, prerendered and accessible. Every layout, interaction and line of code is designed around your brand — then tuned for speed, search and the long run.',
    deliverables: [
      'Custom design systems',
      'Static-first & server-rendered architecture',
      'CMS & content modelling',
      'Core Web Vitals & performance budgets',
      'Technical SEO & structured data',
      'Accessibility to WCAG 2.2 AA',
    ],
    visual: 'grid',
    caption: 'A layout grid resolving into a page — the structure under every site we ship.',
  },
  {
    id: 'commerce',
    index: '02',
    title: 'E-commerce Development',
    line: 'Commerce that feels as considered as the product.',
    description:
      'Storefronts and checkout journeys designed to remove friction — from discovery to payment — and integrated with the platforms and systems you already run.',
    deliverables: [
      'Headless & platform storefronts',
      'Product discovery & search',
      'Checkout & payment integration',
      'Inventory, ERP & fulfilment links',
      'Conversion-focused UX',
      'Analytics & event tracking',
    ],
    visual: 'commerce',
    caption: 'A signal travelling from catalogue to confirmation, without a single dead end.',
  },
  {
    id: 'ai',
    index: '03',
    title: 'AI Automation & Intelligent Systems',
    line: 'Intelligence, built into the way you work.',
    description:
      'Assistants, agents and automated workflows that connect your tools, understand your content and take repetitive work off your team — with people kept in the loop.',
    deliverables: [
      'AI assistants & conversational interfaces',
      'Workflow & process automation',
      'Document & data processing',
      'Knowledge bases & retrieval (RAG)',
      'LLM integration & evaluation',
      'Custom internal tools',
    ],
    visual: 'neural',
    caption: 'Signals propagating through a network. Move your cursor to send an input.',
  },
  {
    id: 'strategy',
    index: '04',
    title: 'Digital Strategy',
    line: 'Clarity before code.',
    description:
      'Audits, positioning and roadmaps grounded in evidence — what exists, what works, and what will genuinely move the business forward.',
    deliverables: [
      'Website & digital audits',
      'Information architecture',
      'Content strategy',
      'Conversion & UX analysis',
      'Technology roadmaps',
      'Measurement frameworks',
    ],
    visual: 'vector',
    caption: 'A field of scattered vectors finding a shared direction.',
  },
  {
    id: 'creative',
    index: '05',
    title: 'Creative Direction',
    line: 'One idea, carried all the way through.',
    description:
      'A single, ownable concept that shapes typography, art direction, motion and story — so every touchpoint feels unmistakably yours.',
    deliverables: [
      'Concept development',
      'Art direction',
      'Typography & visual systems',
      'Motion language',
      'Brand expression online',
      'Photography & asset direction',
    ],
    visual: 'composition',
    caption: 'Proportion, crop and colour composing themselves on the light table.',
  },
  {
    id: 'interactive',
    index: '06',
    title: 'Interactive Digital Experiences',
    line: 'Experiences people remember.',
    description:
      'Real-time 3D, scroll-driven storytelling and interactive moments that turn a visit into an experience — fast, accessible and built for every device.',
    deliverables: [
      'Real-time 3D & WebGL',
      'Scroll-driven storytelling',
      'Product visualisation & configurators',
      'Creative coding & shaders',
      'Microinteractions & motion',
      'Launch & campaign experiences',
    ],
    visual: 'terrain',
    caption: 'A responsive surface in perspective. It reacts to your cursor or touch.',
  },
];
