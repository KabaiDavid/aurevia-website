import manifest from './media.json';

export type MediaKind = 'desktop' | 'mobile' | 'page';

interface Variant {
  src: string;
  width: number;
  bytes: number;
}

export interface MediaEntry {
  width: number;
  height: number;
  avif: Variant[];
  webp: Variant[];
  lqip: string;
}

const media = manifest as Record<string, Partial<Record<MediaKind, MediaEntry>>>;

export function getMedia(slug: string, kind: MediaKind): MediaEntry | undefined {
  return media[slug]?.[kind];
}

export const srcSet = (variants: Variant[]) => variants.map((v) => `${v.src} ${v.width}w`).join(', ');

/** A sensible single-URL fallback: the variant closest to `target` px wide. */
export function pick(entry: MediaEntry, target: number, format: 'webp' | 'avif' = 'webp'): string {
  const list = entry[format];
  return list.reduce((best, v) => (Math.abs(v.width - target) < Math.abs(best.width - target) ? v : best), list[0]).src;
}
