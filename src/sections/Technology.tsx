import { useEffect, useRef, useState } from 'react';
import { technology } from '../content/studio';
import { SectionLabel } from '../components/SectionLabel';
import { RevealLines, useReveal } from '../motion/reveal';
import { IsolineField } from '../visuals/IsolineField';
import styles from './Technology.module.css';

interface Reading {
  label: string;
  value: string;
}

/**
 * GPU strings are noisy: "ANGLE (Vendor, Renderer Direct3D11 vs_5_0 ps_5_0, D3D11)",
 * "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)", "Mali-G78, or similar".
 * Keep the part a person would recognise.
 */
function cleanRenderer(raw: string) {
  let s = raw.trim();
  const angle = /^ANGLE \((.*)\)$/.exec(s);
  if (angle) {
    const parts = angle[1].split(/, (?![^()]*\))/); // commas outside parentheses
    s = parts.length >= 2 ? parts[1] : parts[0];
  }
  s = s
    .replace(/^ANGLE Metal Renderer: /, '')
    .replace(/\s*\(0x[0-9a-f]+\)/gi, '')
    .replace(/\s*(Direct3D|vs_\d|ps_\d).*$/, '')
    .replace(/, or similar$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const open = (s.match(/\(/g) ?? []).length - (s.match(/\)/g) ?? []).length;
  if (open > 0) s += ')'.repeat(open);
  if (!s) return 'Unknown GPU';
  return s.length > 44 ? `${s.slice(0, 43).trimEnd()}…` : s;
}

/** Facts about this visit, measured in the browser and never sent anywhere. */
function useTelemetry(enabled: boolean) {
  const [readings, setReadings] = useState<Reading[] | null>(null);
  const [frame, setFrame] = useState<string>('—');

  useEffect(() => {
    if (!enabled) return;
    let renderer = 'Not available';
    try {
      const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
      if (gl) {
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const raw = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
        renderer = `${gl instanceof WebGL2RenderingContext ? 'WebGL 2' : 'WebGL 1'} · ${cleanRenderer(raw)}`;
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      /* keep the fallback */
    }
    const gamut = matchMedia('(color-gamut: rec2020)').matches
      ? 'Rec. 2020'
      : matchMedia('(color-gamut: p3)').matches
        ? 'Display P3'
        : 'sRGB';
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection?.effectiveType;
    const list: Reading[] = [
      { label: 'Renderer', value: renderer },
      { label: 'Viewport', value: `${window.innerWidth} × ${window.innerHeight}` },
      { label: 'Pixel ratio', value: `${(window.devicePixelRatio || 1).toFixed(2).replace(/\.?0+$/, '')}×` },
      { label: 'Colour gamut', value: gamut },
      { label: 'Motion', value: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Reduced' : 'Full' },
      ...(conn ? [{ label: 'Network', value: conn.toUpperCase() }] : []),
    ];
    setReadings(list);

    const onResize = () =>
      setReadings((r) => r && r.map((x) => (x.label === 'Viewport' ? { ...x, value: `${window.innerWidth} × ${window.innerHeight}` } : x)));
    window.addEventListener('resize', onResize);

    // Frame time, averaged over half a second, only while this panel is visible.
    let raf = 0;
    let last = 0;
    let sum = 0;
    let n = 0;
    let lastReport = 0;
    const tick = (now: number) => {
      if (last) {
        sum += now - last;
        n++;
      }
      last = now;
      if (now - lastReport > 500 && n) {
        const avg = sum / n;
        setFrame(`${avg.toFixed(1)} ms · ${Math.round(1000 / avg)} fps`);
        sum = 0;
        n = 0;
        lastReport = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [enabled]);

  return { readings, frame };
}

/**
 * 06 — Technology & innovation. A shader drawn live, a readout of the
 * device it is running on, and the tools the studio works with.
 */
export function Technology() {
  const root = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useReveal(root);

  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '100px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const { readings, frame } = useTelemetry(inView);

  return (
    <section ref={root} id="technology" className={styles.section} aria-labelledby="technology-title">
      <header className={`container ${styles.head}`}>
        <SectionLabel index="06">Technology &amp; innovation</SectionLabel>
        <h2 id="technology-title" className={styles.title}>
          <RevealLines as="span">Technology &amp; innovation</RevealLines>
        </h2>
        <p className={styles.intro} data-reveal>
          Tools are chosen, never inherited. Every project gets the stack that serves it — from a single static page to
          real-time 3D running at the edge.
        </p>
      </header>

      <div className={`container ${styles.lab}`}>
        <div className={styles.field} data-reveal>
          <IsolineField className={styles.canvas} />
          <span className={`mono ${styles.fieldLabel}`}>Fig. 06 — Contour field, GLSL, drawn live</span>
          <span className={`mono ${styles.fieldHint}`}>Move across the field</span>
        </div>

        <div ref={panel} className={styles.panel} data-reveal>
          <p className={`mono ${styles.panelTitle}`}>
            <span className={styles.liveDot} aria-hidden="true" />
            This page, measured on your device
          </p>
          <dl className={styles.readings}>
            {(readings ?? [{ label: 'Renderer', value: '—' }, { label: 'Viewport', value: '—' }, { label: 'Pixel ratio', value: '—' }]).map((r) => (
              <div key={r.label} className={styles.reading}>
                <dt className="mono">{r.label}</dt>
                <dd>{r.value}</dd>
              </div>
            ))}
            <div className={styles.reading}>
              <dt className="mono">Frame time</dt>
              <dd aria-live="off">{frame}</dd>
            </div>
          </dl>
          <p className={`mono ${styles.panelNote}`}>Read locally by your browser. Nothing here is collected or sent.</p>
        </div>
      </div>

      <div className={`container ${styles.specs}`}>
        {technology.map((g) => (
          <div key={g.index} className={styles.group} data-reveal>
            <p className={`mono ${styles.groupIndex}`}>
              {g.index} <span>/ {g.title}</span>
            </p>
            <ul className={styles.items}>
              {g.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
