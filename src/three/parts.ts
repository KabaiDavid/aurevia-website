import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ════════════════════════════════════════════════════════════════════
   Geometry for the Kinetic Aperture: machined louvre blades and turned
   rings, all generated in code — no model files to download.
   ════════════════════════════════════════════════════════════════════ */

/**
 * A louvre blade: a wedge spanning r0 → r1 along +X, sized so `count` of them
 * tile an annulus (minus a hairline gap), with chamfered edges. Its pivot is
 * its own radial centre line (the X axis).
 */
export function bladeGeometry(r0: number, r1: number, count: number, thickness: number, fill = 0.94): THREE.BufferGeometry {
  const half = Math.tan(Math.PI / count) * fill;
  const h0 = r0 * half;
  const h1 = r1 * half;
  const c = Math.min(h0 * 0.4, 0.018);

  const shape = new THREE.Shape();
  shape.moveTo(r0 + c, -h0);
  shape.lineTo(r1 - c, -h1);
  shape.quadraticCurveTo(r1, -h1, r1, -h1 + c);
  shape.lineTo(r1, h1 - c);
  shape.quadraticCurveTo(r1, h1, r1 - c, h1);
  shape.lineTo(r0 + c, h0);
  shape.quadraticCurveTo(r0, h0, r0, h0 - c);
  shape.lineTo(r0, -h0 + c);
  shape.quadraticCurveTo(r0, -h0, r0 + c, -h0);

  const bevel = thickness * 0.3;
  const depth = thickness - bevel * 2;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
    curveSegments: 3,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeBoundingSphere();
  return geo;
}

type Profile = [r: number, z: number][];

/**
 * A turned (lathed) ring from an (r, z) cross-section. Every segment is its
 * own lathe so edges stay crisp, like a part cut on a lathe — normals are
 * smooth around the ring and sharp across it. The profile runs
 * counter-clockwise (outer wall up, top inwards, inner wall down) so all
 * normals face out of the metal.
 */
export function turnedGeometry(profile: Profile, segments: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, z0] = profile[i];
    const [r1, z1] = profile[i + 1];
    if (r0 === r1 && z0 === z1) continue;
    parts.push(new THREE.LatheGeometry([new THREE.Vector2(r0, z0), new THREE.Vector2(r1, z1)], segments));
  }
  const merged = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  merged.rotateX(Math.PI / 2);
  return merged;
}

/** A single flat annulus from the lathe (u around the ring, v across it). */
export function faceGeometry(rOuter: number, rInner: number, z: number, segments: number): THREE.BufferGeometry {
  const geo = new THREE.LatheGeometry([new THREE.Vector2(rOuter, z), new THREE.Vector2(rInner, z)], segments);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/* Cross-sections (r, z), in world units. */

/** Outer bezel: a raised rim, a recessed engraved face, an inner lip. */
export const BEZEL: { body: Profile; face: [outer: number, inner: number, z: number] } = {
  body: [
    [2.84, -0.2],
    [2.84, 0.05],
    [2.8, 0.1],
    [2.71, 0.1],
    [2.69, 0.08],
    [2.67, 0.06],
    // engraved face 2.67 → 2.45 at z = 0.06 (separate mesh)
    [2.45, 0.06],
    [2.43, 0.085],
    [2.41, 0.085],
    [2.385, 0.06],
    [2.385, -0.14],
    [2.41, -0.2],
    [2.84, -0.2],
  ],
  face: [2.67, 2.45, 0.06],
};

/** Separator ring between the two louvre rings. */
export const SEPARATOR: Profile = [
  [1.45, -0.16],
  [1.45, 0.03],
  [1.43, 0.055],
  [1.37, 0.055],
  [1.35, 0.03],
  [1.35, -0.16],
  [1.45, -0.16],
];

/** Hub: a stepped, grooved collar around the lens. */
export const HUB: Profile = [
  [0.88, -0.18],
  [0.88, 0.05],
  [0.855, 0.08],
  [0.8, 0.08],
  [0.79, 0.07],
  [0.77, 0.07],
  [0.76, 0.08],
  [0.71, 0.08],
  [0.7, 0.07],
  [0.68, 0.07],
  [0.67, 0.085],
  [0.62, 0.135],
  [0.59, 0.135],
  [0.57, 0.11],
  [0.57, -0.04],
  [0.55, -0.06],
  [0.55, -0.18],
  [0.88, -0.18],
];

export const RINGS = {
  outer: { r0: 1.47, r1: 2.375, thickness: 0.05 },
  inner: { r0: 0.9, r1: 1.33, thickness: 0.04 },
  lens: 0.57,
  back: { r: 2.4, z: -0.46 },
};

/* ════════════════════════════════════════════════════════════════════
   Textures, drawn once on a 2D canvas.
   ════════════════════════════════════════════════════════════════════ */

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

const ENGRAVING = 'AUREVIA ◆ DEVELOPMENT TECHNOLOGIES ◆ WE CREATE WHAT’S NEXT ◆ ';

/**
 * The bezel's laser engraving, as surface data rather than colour:
 *   R — height (engraving sits lower), G — roughness, B — metalness.
 * Covers half the ring; it repeats once around. Redrawn once the mono face
 * has loaded, so the lettering is never set in a fallback font.
 */
export function engravingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const W = 4096;
  const H = 112;
  const [c, ctx] = canvas(W, H);
  const font = '500 34px "Martian Mono Variable", "Martian Mono", ui-monospace, monospace';

  const draw = () => {
    const base = 'rgb(255, 70, 255)';
    const cut = 'rgb(70, 225, 200)';
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);

    // Graduations along the outer edge (the top of the canvas faces outwards).
    ctx.fillStyle = cut;
    const ticks = 60;
    for (let i = 0; i < ticks; i++) {
      const x = (i / ticks) * W;
      const major = i % 5 === 0;
      ctx.fillRect(x - (major ? 3 : 1.5), 6, major ? 6 : 3, major ? 30 : 16);
    }

    // Lettering, tracked out evenly along the remaining band.
    ctx.font = font;
    ctx.textBaseline = 'alphabetic';
    const chars = [...ENGRAVING];
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const natural = widths.reduce((a, b) => a + b, 0);
    const track = (W - natural) / chars.length;
    let x = track / 2;
    chars.forEach((ch, i) => {
      ctx.fillText(ch, x, 88);
      x += widths[i] + track;
    });
  };
  draw();

  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(-2, 1);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.NoColorSpace;

  if (document.fonts && !document.fonts.check(font)) {
    document.fonts
      .load(font)
      .then(() => {
        draw();
        tex.needsUpdate = true;
      })
      .catch(() => {});
  }
  return tex;
}

/**
 * Light behind the louvres: a soft blue field with bright edges where the
 * blades meet the rings, so every gap glows.
 */
export function backlightTexture(): THREE.CanvasTexture {
  const S = 1024;
  const [c, ctx] = canvas(S, S);
  const R = S / 2;
  const scale = R / 2.4; // texture radius ↔ back plate radius
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, S, S);
  ctx.translate(R, R);

  const band = (r0: number, r1: number, inner: number, mid: number, outer: number) => {
    const g = ctx.createRadialGradient(0, 0, r0 * scale, 0, 0, r1 * scale);
    g.addColorStop(0, `rgba(255,255,255,${inner})`);
    g.addColorStop(0.5, `rgba(255,255,255,${mid})`);
    g.addColorStop(1, `rgba(255,255,255,${outer})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r1 * scale, 0, Math.PI * 2);
    ctx.arc(0, 0, r0 * scale, 0, Math.PI * 2, true);
    ctx.fill();
  };
  band(RINGS.outer.r0 - 0.02, RINGS.outer.r1 + 0.02, 0.95, 0.35, 0.7);
  band(RINGS.inner.r0 - 0.02, RINGS.inner.r1 + 0.02, 0.9, 0.3, 0.8);

  const ring = (r: number, width: number, alpha: number) => {
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = width * scale;
    ctx.beginPath();
    ctx.arc(0, 0, r * scale, 0, Math.PI * 2);
    ctx.stroke();
  };
  ring(RINGS.outer.r0 + 0.01, 0.025, 1);
  ring(RINGS.inner.r1 - 0.01, 0.02, 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The lens: fine concentric rings and a faint core, like coated glass. */
export function lensTexture(): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  const R = S / 2;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, S, S);
  ctx.translate(R, R);
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.5);
  core.addColorStop(0, 'rgba(255,255,255,0.55)');
  core.addColorStop(0.35, 'rgba(255,255,255,0.12)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.fillRect(-R, -R, S, S);
  const rings: [number, number, number][] = [
    [0.22, 1.2, 0.9],
    [0.5, 0.8, 0.35],
    [0.74, 1.6, 0.75],
    [0.93, 1, 0.3],
  ];
  rings.forEach(([r, w, a]) => {
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.lineWidth = w * 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * R, 0, Math.PI * 2);
    ctx.stroke();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A soft additive halo — stands in for bloom on devices without post-processing. */
export function haloTexture(): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(120,160,255,0.55)');
  g.addColorStop(0.25, 'rgba(70,120,255,0.22)');
  g.addColorStop(0.6, 'rgba(40,90,255,0.06)');
  g.addColorStop(1, 'rgba(40,90,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
