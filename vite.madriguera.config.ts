import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/**
 * The standalone file may only talk to the Claude API: nothing else can be
 * loaded or contacted, so no third-party script can ever read the API key.
 */
const CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'font-src data:',
  'connect-src https://api.anthropic.com',
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const csp = (): Plugin => ({
  name: 'madriguera-csp',
  transformIndexHtml: (html) =>
    html.replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
});

export default defineConfig({
  root: 'madriguera',
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile(), csp()],
  build: {
    outDir: '../dist-madriguera',
    emptyOutDir: true,
    assetsInlineLimit: 10_000_000,
  },
  test: {
    root: 'madriguera',
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
