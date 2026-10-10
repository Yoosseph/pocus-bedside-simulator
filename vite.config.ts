import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * Yuriy's ultrasound engines are served unchanged: the shared (renal) engine js/*.js at
 * /engine/*.js, and each scan's own files scans/<id>/js/*.js at /engine/<id>/*.js — the Web
 * Workers load them with importScripts (src/scans/registry.ts gives each scan's order). In dev
 * the files are read on every request; in a build they are copied byte for byte into
 * dist/engine/. Nothing bundles, transpiles or minifies them.
 */
// this file's folder: from import.meta.url, which both of Vite's config loaders support
// (`__dirname` is not available to the native ES-module loader)
const ROOT = fileURLToPath(new URL('.', import.meta.url));

function engineFiles(): Plugin {
  const dir = resolve(ROOT, 'js');
  const scansDir = resolve(ROOT, 'scans');
  const scanIds = () => readdirSync(scansDir).filter((d) => existsSync(join(scansDir, d, 'js')));
  return {
    name: 'ultrasound-engine-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/engine\/(?:([a-z0-9-]+)\/)?([a-z0-9-]+\.js)(\?.*)?$/.exec(req.url ?? '');
        if (!m) return next();
        try {
          const body = readFileSync(m[1] ? join(scansDir, m[1], 'js', m[2]) : join(dir, m[2]));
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
      for (const id of scanIds()) {
        for (const f of readdirSync(join(scansDir, id, 'js')).filter((x) => x.endsWith('.js'))) {
          this.emitFile({ type: 'asset', fileName: `engine/${id}/${f}`, source: readFileSync(join(scansDir, id, 'js', f)) });
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), engineFiles()],
  // bundlerTimings: Rolldown's "[PLUGIN_TIMINGS] JavaScript callbacks ran for …" note on every
  // build (Vite's own CSS and worker plugins, nothing of ours to act on)
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, rolldownOptions: { checks: { bundlerTimings: false } } },
  worker: { format: 'iife' },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
