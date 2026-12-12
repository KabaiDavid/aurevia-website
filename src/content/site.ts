/**
 * Studio-level facts. Fields that are not confirmed stay `null` and are simply
 * not rendered — nothing is made up to fill a layout.
 */

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};

const trimSlash = (url: string) => url.replace(/\/+$/, '');

export const site = {
  name: 'AUREVIA',
  legalName: 'AUREVIA Development Technologies',
  shortDescriptor: 'Development Technologies',
  headline: ['We create', 'what’s next.'],
  description:
    'Digital experiences, intelligent technology and exceptional websites engineered to move businesses forward.',
  manifesto: 'We don’t follow digital standards. We create new ones.',
  /** Canonical origin. Set VITE_SITE_URL at build time when a custom domain is attached. */
  url: trimSlash(env.VITE_SITE_URL || 'https://aurevia-website.pages.dev'),
  /** Public contact address. Set VITE_CONTACT_EMAIL to show it; the contact form works without it. */
  email: (env.VITE_CONTACT_EMAIL || null) as string | null,
  locale: 'en',
  year: __BUILD_YEAR__,
} as const;

export interface NavLink {
  label: string;
  href: string;
  index: string;
}

/** Desktop navigation: sections 02–06. Section 07 is the "Start a project" call to action beside it. */
export const navLinks: NavLink[] = [
  { label: 'Work', href: '/#work', index: '02' },
  { label: 'Capabilities', href: '/#capabilities', index: '03' },
  { label: 'Studio', href: '/#why', index: '04' },
  { label: 'Process', href: '/#process', index: '05' },
  { label: 'Technology', href: '/#technology', index: '06' },
];

/** Section registry: drives the live section label in the navigation. */
export const sections = [
  { id: 'top', index: '01', label: 'We create what’s next' },
  { id: 'work', index: '02', label: 'Selected work' },
  { id: 'capabilities', index: '03', label: 'Our capabilities' },
  { id: 'why', index: '04', label: 'Why AUREVIA' },
  { id: 'process', index: '05', label: 'Our process' },
  { id: 'technology', index: '06', label: 'Technology & innovation' },
  { id: 'contact', index: '07', label: 'Let’s build' },
] as const;
