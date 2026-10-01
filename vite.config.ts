import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * Yuriy's ultrasound engine (js/*.js) is served unchanged at /engine/*.js — the Web Worker
 * loads it with importScripts. In dev the files are read from js/ on every request; in a build
 * they are copied byte for byte into dist/engine/. Nothing bundles, transpiles or minifies them.
 */
function engineFiles(): Plugin {
  const dir = resolve(__dirname, 'js');
  return {
    name: 'ultrasound-engine-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/engine\/([a-z0-9-]+\.js)(\?.*)?$/.exec(req.url ?? '');
        if (!m) return next();
        try {
          const body = readFileSync(join(dir, m[1]));
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
          res.end(body);
        } catch {
          res.statusCode = 404;
          res.end('not found');
        }
      });
    },
    generateBundle() {
      for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
        this.emitFile({ type: 'asset', fileName: `engine/${f}`, source: readFileSync(join(dir, f)) });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), engineFiles()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  worker: { format: 'iife' },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
