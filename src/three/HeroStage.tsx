import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { Tier } from './tier';
import { RADIUS, type StageState } from './state';
import {
  BEZEL,
  HUB,
  RINGS,
  SEPARATOR,
  backlightTexture,
  bladeGeometry,
  engravingTexture,
  faceGeometry,
  haloTexture,
  lensTexture,
  turnedGeometry,
} from './parts';

/* ════════════════════════════════════════════════════════════════════
   The Kinetic Aperture — AUREVIA's hero object.

   Two rings of machined louvres between turned titanium collars, an
   engraved bezel and a coated lens. Electric-blue light waits behind the
   blades: they open where the pointer is, breathe in a slow travelling wave,
   and part completely as the visitor scrolls on — the aperture opening onto
   what's next.
   ════════════════════════════════════════════════════════════════════ */

// React Three Fiber 9 still builds a THREE.Clock for every canvas, which three
// r183+ reports as deprecated. Drop that one notice; forward everything else.
THREE.setConsoleFunction((type, message, ...params) => {
  if (type === 'warn' && message.startsWith('THREE.Clock: This module has been deprecated')) return;
  console[type](message, ...params);
});

export interface HeroStageProps {
  tier: Tier;
  state: RefObject<StageState>;
  /** The element the object is framed to (centre and size). */
  anchor: RefObject<HTMLElement | null>;
  /** Called once the first frames are on screen. */
  onReady: () => void;
  /** Called if this device cannot draw the scene smoothly even at the lowest resolution. */
  onFallback?: () => void;
}

export default function HeroStage({ tier, state, anchor, onReady, onFallback }: HeroStageProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  // No frame is drawn until every shader has compiled (see Scene), so the
  // page's own entrance never stalls behind a synchronous compile.
  const [prepared, setPrepared] = useState(false);

  // Render only while the hero is on screen.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '120px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const post = tier.name !== 'low';

  return (
    <div ref={wrap} style={{ position: 'absolute', inset: 0 }}>
      <Canvas
        dpr={tier.dpr}
        frameloop={visible && prepared ? 'always' : 'never'}
        shadows={tier.shadows ? 'percentage' : false}
        gl={{ antialias: !post, alpha: false, powerPreference: 'high-performance', stencil: false }}
        camera={{ fov: 26, near: 0.5, far: 80, position: [0, 0, 18] }}
        onCreated={({ gl }) => {
          gl.setClearColor('#050608', 1);
          gl.toneMapping = THREE.NeutralToneMapping;
        }}
        style={{ pointerEvents: 'none' }}
      >
        <Scene
          tier={tier}
          state={state}
          anchor={anchor}
          onReady={onReady}
          onFallback={onFallback}
          post={post}
          onPrepared={() => setPrepared(true)}
        />
        {post && (
          <EffectComposer multisampling={tier.name === 'high' ? 4 : 2} enableNormalPass={false}>
            <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.92} luminanceSmoothing={0.22} radius={0.74} />
            <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}

/* ── Helpers ──────────────────────────────────────────────────────── */

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => v * v * (3 - 2 * v);
const easeOut = (v: number) => 1 - Math.pow(1 - v, 3);
const easeInOut = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
const damp = (current: number, target: number, lambda: number, dt: number) => current + (target - current) * (1 - Math.exp(-lambda * dt));
/** Signed shortest difference between two angles. */
const angleDelta = (a: number, b: number) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

const INTRO_SECONDS = 2.9;

/* ── Scene ────────────────────────────────────────────────────────── */

interface SceneProps extends HeroStageProps {
  /** Frames go through the post-processing composer (render target) rather than straight to screen. */
  post: boolean;
  onPrepared: () => void;
}

/** Image-based lighting: a studio of soft boxes and a blue ring behind, rendered once into a PMREM. */
function buildEnvironment(gl: THREE.WebGLRenderer, size: number) {
  const studio = new THREE.Scene();
  const rect = new THREE.PlaneGeometry(1, 1);
  const ring = new THREE.RingGeometry(0.25, 0.5, 64);
  const panel = (geometry: THREE.BufferGeometry, color: string, intensity: number, position: THREE.Vector3Tuple, scale: THREE.Vector3Tuple) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };
  panel(rect, '#ffffff', 3.4, [0, 5.5, 6], [12, 1.3, 1]); // key strip above
  panel(rect, '#ffffff', 1.5, [-6.5, 0.6, 4], [0.6, 10, 1]); // side strips
  panel(rect, '#ffffff', 1.1, [6.5, -0.4, 4], [0.6, 10, 1]);
  panel(rect, '#3b7bff', 2.8, [0, -5.5, 5], [11, 1.1, 1]); // electric blue from below
  panel(rect, '#ffffff', 0.32, [0, 0, 12], [16, 11, 1]); // soft front fill
  panel(ring, '#8fb3ff', 1.6, [0, 0, -9], [6, 6, 6]); // ring behind
  const pmrem = new THREE.PMREMGenerator(gl);
  const target = pmrem.fromScene(studio, 0, 0.1, 100, { size });
  pmrem.dispose();
  studio.traverse((o) => o instanceof THREE.Mesh && (o.material as THREE.Material).dispose());
  rect.dispose();
  ring.dispose();
  return target;
}

function Scene({ tier, state, anchor, onReady, onFallback, post, onPrepared }: SceneProps) {
  const fallbackRef = useRef(onFallback);
  fallbackRef.current = onFallback;
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const scene = useThree((s) => s.scene);
  const size = useThree((s) => s.size);
  const setDpr = useThree((s) => s.setDpr);

  const body = useRef<THREE.Group>(null);
  const outer = useRef<THREE.InstancedMesh>(null);
  const inner = useRef<THREE.InstancedMesh>(null);

  /* Geometry and textures, built once per tier. */
  const assets = useMemo(() => {
    const seg = tier.bezelSegments;
    return {
      outerBlade: bladeGeometry(RINGS.outer.r0, RINGS.outer.r1, tier.blades, RINGS.outer.thickness),
      innerBlade: bladeGeometry(RINGS.inner.r0, RINGS.inner.r1, tier.innerBlades, RINGS.inner.thickness, 0.92),
      bezel: turnedGeometry(BEZEL.body, seg),
      face: faceGeometry(BEZEL.face[0], BEZEL.face[1], BEZEL.face[2], seg),
      separator: turnedGeometry(SEPARATOR, seg),
      hub: turnedGeometry(HUB, seg),
      lensDisc: new THREE.CircleGeometry(RINGS.lens, 96),
      backDisc: new THREE.CircleGeometry(RINGS.back.r, 128),
      engraving: engravingTexture(gl.capabilities.getMaxAnisotropy()),
      backlight: backlightTexture(),
      lens: lensTexture(),
      halo: tier.name === 'low' ? haloTexture() : null,
    };
  }, [gl, tier]);

  const mats = useMemo(() => {
    const backIntensity = tier.name === 'low' ? 1.5 : 2.6;
    return {
      blade: new THREE.MeshPhysicalMaterial({ color: '#e4e8ed', metalness: 1, roughness: 0.16, anisotropy: 0.4 }),
      innerBlade: new THREE.MeshPhysicalMaterial({ color: '#bcc3cc', metalness: 1, roughness: 0.22, anisotropy: 0.4 }),
      turned: new THREE.MeshPhysicalMaterial({ color: '#cdd2d9', metalness: 1, roughness: 0.2, anisotropy: 0.85 }),
      face: new THREE.MeshPhysicalMaterial({
        color: '#a9b0b9',
        metalness: 1,
        roughness: 1,
        roughnessMap: assets.engraving,
        metalnessMap: assets.engraving,
        bumpMap: assets.engraving,
        bumpScale: 2,
        anisotropy: 0.75,
      }),
      hub: new THREE.MeshPhysicalMaterial({ color: '#f2f4f7', metalness: 1, roughness: 0.06 }),
      lens: new THREE.MeshPhysicalMaterial({
        color: '#020306',
        metalness: 0,
        roughness: 0.04,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        iridescence: 1,
        iridescenceIOR: 1.75,
        iridescenceThicknessMinimum: 240,
        iridescenceThicknessMaximum: 620,
        emissive: '#3b7bff',
        emissiveMap: assets.lens,
        emissiveIntensity: 1.5,
      }),
      back: new THREE.MeshStandardMaterial({
        color: '#06070a',
        metalness: 0.2,
        roughness: 0.75,
        emissive: '#3b7bff',
        emissiveMap: assets.backlight,
        emissiveIntensity: backIntensity,
      }),
      backIntensity,
      halo: assets.halo
        ? new THREE.MeshBasicMaterial({ map: assets.halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        : null,
    };
  }, [assets, tier]);

  useEffect(
    () => () => {
      Object.values(assets).forEach((a) => (a as THREE.BufferGeometry | THREE.Texture | null)?.dispose?.());
      Object.values(mats).forEach((m) => (m as THREE.Material | number | null) instanceof THREE.Material && (m as THREE.Material).dispose());
    },
    [assets, mats],
  );

  /* Preparation: build the lighting, then compile every program before the
     first frame. compileAsync lets the driver compile in parallel
     (KHR_parallel_shader_compile) instead of freezing the page's entrance. */
  const preparedRef = useRef(onPrepared);
  preparedRef.current = onPrepared;
  useEffect(() => {
    let cancelled = false;
    const env = buildEnvironment(gl, tier.envResolution);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.12;
    // A program depends on where it draws: the composer's buffers are linear and
    // not tone-mapped, the screen is. Compile against the same kind of target.
    const target = post ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) : null;
    const previous = gl.getRenderTarget();
    gl.setRenderTarget(target);
    let compiled: Promise<unknown>;
    try {
      if (gl.extensions.has('KHR_parallel_shader_compile')) compiled = gl.compileAsync(scene, camera);
      else {
        // No completion query: issue the compiles now and give the GPU process
        // a moment with them before the first draw waits on the result.
        gl.compile(scene, camera);
        compiled = new Promise((resolve) => setTimeout(resolve, 350));
      }
    } catch {
      compiled = Promise.resolve();
    }
    gl.setRenderTarget(previous);
    target?.dispose();
    compiled
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) preparedRef.current();
      });
    return () => {
      cancelled = true;
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene, camera, tier, post]);

  /* Framing: the object's centre and size follow the anchor element. */
  const frame = useRef({ cx: 0, cy: 0, half: 1, w: 1, h: 1 });
  useEffect(() => {
    const measure = () => {
      const a = anchor.current;
      if (!a) return;
      const ar = a.getBoundingClientRect();
      const cr = gl.domElement.getBoundingClientRect();
      frame.current = {
        cx: ar.left - cr.left + ar.width / 2,
        cy: ar.top - cr.top + ar.height / 2,
        half: Math.max(40, Math.min(ar.width, ar.height) / 2),
        w: cr.width || 1,
        h: cr.height || 1,
      };
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (anchor.current) ro.observe(anchor.current);
    ro.observe(gl.domElement);
    return () => ro.disconnect();
  }, [anchor, gl, size.width, size.height]);

  /* Per-blade motion state. */
  const theta = useMemo(
    () => ({ outer: new Float32Array(tier.blades).fill(1.5), inner: new Float32Array(tier.innerBlades).fill(1.5) }),
    [tier],
  );
  const live = useRef({
    t: 0,
    frames: 0,
    ready: false,
    introStart: -1,
    intro: 0,
    skipIntro: false,
    sweep: -1,
    px: 0.4,
    py: -0.5,
    strength: 0,
    tiltX: 0,
    tiltY: 0,
    exit: 0,
    spinOuter: 0,
    spinInner: 0,
    lastPointer: 0,
    // adaptive resolution: frame time measured over windows of wall time
    winTime: 0,
    winFrames: 0,
    dpr: Math.min(window.devicePixelRatio || 1, tier.dpr[1]),
  });

  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const rx = useMemo(() => new THREE.Matrix4(), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const L = live.current;
    const s = state.current;
    const now = performance.now();
    L.t += dt;

    /* Entrance: the assembly plays with the headline, or as soon as the stage
       is ready after it. A visitor who has already scrolled on, or has been
       reading for a while, gets the settled object and one sweep of light. */
    if (L.introStart < 0 && s.enteredAt > 0) {
      if (now - s.enteredAt > 5000 || s.exit > 0.04) {
        L.skipIntro = true;
        L.intro = 1;
        L.sweep = 0;
        theta.outer.fill(0.1);
        theta.inner.fill(0.1);
        L.introStart = now;
      } else {
        L.introStart = Math.max(now, s.enteredAt + 120);
      }
    }
    if (L.introStart >= 0 && !L.skipIntro) L.intro = clamp01((now - L.introStart) / 1000 / INTRO_SECONDS);
    const intro = L.intro;
    const introE = easeOut(intro);

    /* Pointer: real when present, otherwise a slow orbiting light. */
    const orbit = L.t * 0.32 + 2.1;
    let tx = Math.cos(orbit) * 0.72;
    let ty = Math.sin(orbit) * 0.72;
    let targetStrength = 0.42;
    if (s.pointer) {
      L.lastPointer = now;
      tx = s.px;
      ty = s.py;
      const rho = Math.hypot(tx, ty);
      targetStrength = 0.25 + 0.75 * smooth(clamp01((1.75 - rho) / 0.9));
    } else if (now - L.lastPointer < 1600) {
      targetStrength = 0.1;
    }
    if (L.sweep >= 0) {
      L.sweep += dt / 1.8;
      const a = -Math.PI / 2 + L.sweep * Math.PI * 2;
      tx = Math.cos(a) * 0.7;
      ty = -Math.sin(a) * 0.7;
      targetStrength = Math.sin(clamp01(L.sweep) * Math.PI) * 0.9;
      if (L.sweep >= 1) L.sweep = -1;
    }
    L.px = damp(L.px, tx, s.pointer ? 5 : 2.2, dt);
    L.py = damp(L.py, ty, s.pointer ? 5 : 2.2, dt);
    L.strength = damp(L.strength, targetStrength * smooth(clamp01((intro - 0.55) / 0.45)), 3, dt);
    const pAngle = Math.atan2(-L.py, L.px);

    L.exit = damp(L.exit, s.exit, 8, dt);
    const exitE = smooth(clamp01(L.exit));

    /* Body: tilt toward the pointer, settle in during the entrance. */
    const g = body.current;
    if (g) {
      L.tiltX = damp(L.tiltX, s.pointer ? s.py * 0.11 : 0, 2.6, dt);
      L.tiltY = damp(L.tiltY, s.pointer ? s.px * 0.15 : 0, 2.6, dt);
      g.rotation.x = 0.2 + L.tiltX - exitE * 0.32;
      g.rotation.y = -0.34 + L.tiltY + exitE * 0.18;
      g.rotation.z = -0.7 * (1 - introE) + exitE * 0.4;
      g.scale.setScalar(0.9 + 0.1 * introE);
    }

    /* Louvres. */
    const speed = 1 + exitE * 5;
    L.spinOuter += dt * 0.03 * speed;
    L.spinInner -= dt * 0.045 * speed;
    const wavePhase = L.t * 0.75;

    const ring = (mesh: THREE.InstancedMesh | null, th: Float32Array, spin: number, sigma: number, amp: number, dir: number, lambda: number) => {
      if (!mesh) return;
      const n = th.length;
      const inv = 1 / (2 * sigma * sigma);
      for (let i = 0; i < n; i++) {
        const phi = (i / n) * Math.PI * 2 + spin;
        const d = angleDelta(phi, pAngle);
        const bump = L.strength * Math.exp(-d * d * inv);
        const wave = 0.085 * (0.5 + 0.5 * Math.sin(phi * 3 - wavePhase));
        const local = easeInOut(clamp01((intro - (i / n) * 0.38) / 0.62));
        const target = 0.1 + wave + bump * amp + exitE * 1.38 + (1 - local) * 1.5;
        th[i] = damp(th[i], target, lambda, dt);
        m4.makeRotationZ(phi).multiply(rx.makeRotationX(th[i] * dir));
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    ring(outer.current, theta.outer, L.spinOuter, 0.42, 1.2, 1, 7);
    ring(inner.current, theta.inner, L.spinInner, 0.62, 0.95, -1, 5);

    /* Light. */
    scene.environmentIntensity = 0.12 + 0.88 * introE;
    mats.back.emissiveIntensity = mats.backIntensity * smooth(clamp01((intro - 0.25) / 0.6)) * (1 + exitE * 0.6);
    mats.lens.emissiveIntensity = 1.5 * smooth(clamp01((intro - 0.45) / 0.55));

    /* Camera: frame RADIUS to the anchor, then push in on the way out. */
    const { cx, cy, half, w, h } = frame.current;
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    let dist = (RADIUS * h) / (2 * half * tanHalf);
    dist *= 1 + 0.14 * (1 - introE);
    dist *= 1 - 0.42 * exitE;
    camera.position.set(0, 0, dist);
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(w, h, w / 2 - cx, h / 2 - (cy - exitE * h * 0.1), w, h);

    /* Ready once real frames are on screen. */
    L.frames++;
    if (!L.ready && L.frames > 2) {
      L.ready = true;
      onReady();
    }

    /* Adaptive resolution: step down while frames run long; if even the lowest
       resolution cannot keep up, hand over to the still frame. Gaps over a
       second (a hidden tab, a paused loop) are not frames and are ignored. */
    if (L.frames > 20 && rawDt < 1) {
      L.winTime += rawDt;
      L.winFrames++;
      if (L.winTime >= 1.5) {
        const average = L.winTime / L.winFrames;
        if (tier.forced) {
          // QA and stills: keep the requested quality whatever the frame time.
        } else if (average > 1 / 40 && L.dpr > 1) {
          L.dpr = Math.max(1, L.dpr - 0.25);
          setDpr(L.dpr);
        } else if (average > 1 / 22 && L.dpr <= 1) {
          fallbackRef.current?.();
        }
        L.winTime = 0;
        L.winFrames = 0;
      }
    }
  });

  const sh = tier.shadows;

  return (
    <>
      <directionalLight
        position={[-4.5, 6, 7]}
        intensity={1.4}
        castShadow={sh}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-3.4}
        shadow-camera-right={3.4}
        shadow-camera-top={3.4}
        shadow-camera-bottom={-3.4}
        shadow-camera-near={1}
        shadow-camera-far={20}
      />
      <pointLight position={[0, 0, -0.22]} color="#3b7bff" intensity={7} distance={4.2} decay={2} />

      <group ref={body}>
        <instancedMesh
          ref={outer}
          args={[assets.outerBlade, mats.blade, tier.blades]}
          castShadow={sh}
          receiveShadow={sh}
          frustumCulled={false}
        />
        <instancedMesh
          ref={inner}
          args={[assets.innerBlade, mats.innerBlade, tier.innerBlades]}
          castShadow={sh}
          receiveShadow={sh}
          frustumCulled={false}
        />
        <mesh geometry={assets.bezel} material={mats.turned} castShadow={sh} receiveShadow={sh} />
        <mesh geometry={assets.face} material={mats.face} receiveShadow={sh} />
        <mesh geometry={assets.separator} material={mats.turned} castShadow={sh} receiveShadow={sh} />
        <mesh geometry={assets.hub} material={mats.hub} castShadow={sh} receiveShadow={sh} />
        <mesh geometry={assets.lensDisc} material={mats.lens} position={[0, 0, -0.03]} />
        <mesh geometry={assets.backDisc} material={mats.back} position={[0, 0, RINGS.back.z]} receiveShadow={sh} />
        {mats.halo && (
          <mesh material={mats.halo} position={[0, 0, RINGS.back.z - 0.2]}>
            <planeGeometry args={[11, 11]} />
          </mesh>
        )}
      </group>
    </>
  );
}
