import type { CSSProperties, Ref } from 'react';
import { getMedia, pick, srcSet, type MediaKind } from '../content/media';
import type { ImageRequest } from '../transition/Transition';

interface ProjectImageProps {
  slug: string;
  kind: MediaKind;
  /** Art direction: use this capture instead on screens up to 820px wide. */
  smallKind?: MediaKind;
  alt: string;
  sizes: string;
  smallSizes?: string;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
  imgRef?: Ref<HTMLImageElement>;
  /** Fallback width used for the plain `src`. */
  fallbackWidth?: number;
  onLoad?: () => void;
}

export const SMALL_SCREEN = '(max-width: 820px)';

/** Responsive AVIF/WebP picture of a real project capture, with a blurred placeholder. */
export function ProjectImage({
  slug,
  kind,
  smallKind,
  alt,
  sizes,
  smallSizes,
  className,
  style,
  priority = false,
  imgRef,
  fallbackWidth = 1024,
  onLoad,
}: ProjectImageProps) {
  const entry = getMedia(slug, kind);
  if (!entry) return null;
  const small = smallKind ? getMedia(slug, smallKind) : undefined;
  return (
    <picture>
      {small && (
        <>
          <source media={SMALL_SCREEN} type="image/avif" srcSet={srcSet(small.avif)} sizes={smallSizes ?? sizes} width={small.width} height={small.height} />
          <source media={SMALL_SCREEN} type="image/webp" srcSet={srcSet(small.webp)} sizes={smallSizes ?? sizes} width={small.width} height={small.height} />
        </>
      )}
      <source type="image/avif" srcSet={srcSet(entry.avif)} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(entry.webp)} sizes={sizes} />
      <img
        ref={imgRef}
        className={className}
        src={pick(entry, fallbackWidth)}
        width={entry.width}
        height={entry.height}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        onLoad={onLoad}
        style={{ backgroundImage: `url(${entry.lqip})`, backgroundSize: 'cover', backgroundPosition: 'top center', ...style }}
      />
    </picture>
  );
}

/** Describes an on-screen image so a page transition can expand it. */
export function imageRequestFrom(img: HTMLImageElement | null, frame: HTMLElement | null): ImageRequest | null {
  if (!img || !frame || !img.complete || !img.naturalWidth) return null;
  return {
    src: img.currentSrc || img.src,
    frame: frame.getBoundingClientRect(),
    box: img.getBoundingClientRect(),
    naturalWidth: img.naturalWidth,
    naturalHeight: img.naturalHeight,
    align: 'top',
  };
}
