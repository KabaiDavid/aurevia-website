import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Client build → dist/            (static assets + index.html template)
 * SSR build    → dist-ssr/        (entry-server, used once by scripts/prerender.mjs)
 *
 * Every route is prerendered to real HTML, then hydrated on the client.
 * Cloudflare Pages serves dist/ as-is; functions/ holds the edge API.
 */
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  // Fixed at build time so the prerendered HTML and the hydrating client agree
  // (a runtime `new Date()` would mismatch on New Year's Day).
  define: { __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()) },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    sourcemap: false,
    assetsInlineLimit: 2048,
    // The largest chunk is three.js + R3F + postprocessing (~285 KB gzip). It is
    // code-split and only fetched by devices that run the live 3D stage.
    chunkSizeWarningLimit: 1100,
    rollupOptions: isSsrBuild
      ? {}
      : {
          output: {
            manualChunks(id: string) {
              if (id.includes('node_modules/three/') || id.includes('node_modules/@react-three/') || id.includes('three-stdlib') || id.includes('node_modules/postprocessing')) {
                return 'three';
              }
              if (id.includes('node_modules/gsap/') || id.includes('node_modules/lenis/')) return 'motion-core';
              if (id.includes('node_modules/react-dom/') || id.includes('node_modules/react/') || id.includes('node_modules/scheduler/') || id.includes('node_modules/react-router/')) {
                return 'react';
              }
              return undefined;
            },
          },
        },
  },
  ssr: {
    // Bundle these into the SSR build so the prerender step is self-contained.
    noExternal: ['gsap', 'lenis', 'framer-motion', '@fontsource-variable/mona-sans', '@fontsource-variable/martian-mono'],
  },
  server: { host: true },
}));
