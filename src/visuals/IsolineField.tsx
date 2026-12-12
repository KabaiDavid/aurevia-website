import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../motion/media';

/* A topographic field drawn by a fragment shader: domain-warped noise cut
   into contour lines, with a ridge that rises under the pointer. Raw WebGL 2
   — no library — and paused whenever it is off screen. */

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform float uPointerOn;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes.y;
  vec2 p = uv * 1.9;
  float t = uTime * 0.035;
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
  float h = fbm(p + 1.7 * q + vec2(t * 0.6, -t * 0.4));

  vec2 m = uPointer / uRes.y;
  float d = distance(uv, m);
  h += uPointerOn * 0.2 * exp(-d * d * 22.0);

  float v = h * 16.0;
  float f = fract(v);
  float w = fwidth(v);
  float line = 1.0 - smoothstep(0.0, w * 1.25, min(f, 1.0 - f));
  float major = step(4.5, mod(floor(v + 0.5), 5.0));

  vec3 platinum = vec3(0.906, 0.914, 0.925);
  vec3 blue = vec3(0.231, 0.482, 1.0);
  float glow = uPointerOn * exp(-d * d * 9.0);
  vec3 ink = mix(platinum, mix(blue, vec3(0.56, 0.70, 1.0), 0.5), clamp(glow * 1.4 + major * 0.15, 0.0, 1.0));
  float alpha = line * (0.2 + major * 0.32 + glow * 0.55);

  // Fade towards the edges of the frame.
  vec2 e = gl_FragCoord.xy / uRes;
  float vignette = smoothstep(0.0, 0.18, e.x) * smoothstep(1.0, 0.82, e.x) * smoothstep(0.0, 0.2, e.y) * smoothstep(1.0, 0.8, e.y);
  vec3 bg = vec3(0.047, 0.055, 0.067);
  outColor = vec4(bg + ink * alpha * vignette, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader error');
  return s;
}

export function IsolineField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) {
      setFailed(true);
      return;
    }
    let program: WebGLProgram;
    try {
      program = gl.createProgram()!;
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link error');
    } catch {
      setFailed(true);
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(program, 'uRes');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uPointer = gl.getUniformLocation(program, 'uPointer');
    const uPointerOn = gl.getUniformLocation(program, 'uPointerOn');

    const reduced = prefersReducedMotion();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pointer = { x: 0, y: 0, on: 0, target: 0 };
    let visible = false;
    let raf = 0;
    let last = 0;
    let time = 40;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw();
    };
    const draw = () => {
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, time);
      gl.uniform2f(uPointer, pointer.x * dpr, (canvas.height / dpr - pointer.y) * dpr);
      gl.uniform1f(uPointerOn, pointer.on);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      time += dt;
      pointer.on += (pointer.target - pointer.on) * (1 - Math.exp(-dt * 4));
      draw();
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (raf || reduced || !visible || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);

    const host = canvas.parentElement ?? canvas;
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.target = 1;
      if (reduced) {
        pointer.on = 1;
        draw();
      }
    };
    const leave = () => {
      pointer.target = 0;
      if (reduced) {
        pointer.on = 0;
        draw();
      }
    };
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" data-failed={failed || undefined} />;
}
