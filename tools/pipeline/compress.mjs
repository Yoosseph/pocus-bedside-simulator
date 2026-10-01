#!/usr/bin/env node
/**
 * Compress the intermediate GLBs of build_body.py into production assets (from Dental Scope's
 * tools/pipeline/compress.mjs).
 *   node tools/pipeline/compress.mjs tools/pipeline/.cache/male public/models/male
 * smooth normals come from build_body.py (gltf-transform's normals() would unweld into flat shading). weld → dedup → prune → reorder → quantize + EXT_meshopt_compression. Copies manifest.json and
 * records each file's size in it.
 */
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [src, dst] = process.argv.slice(2);
if (!src || !dst) throw new Error('usage: compress.mjs <build dir> <output dir>');
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

mkdirSync(dst, { recursive: true });
const manifest = JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8'));
const sizes = {};
for (const f of Object.values(manifest.groups)) {
  const doc = await io.read(join(src, f));
  await doc.transform(
    weld(),
    dedup(),
    prune(),
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  await io.write(join(dst, f), doc);
  sizes[f] = statSync(join(dst, f)).size;
  console.log(`${f.padEnd(16)} ${(statSync(join(src, f)).size / 1024).toFixed(0).padStart(6)} KB → ${(sizes[f] / 1024).toFixed(0).padStart(5)} KB`);
}
manifest.files = sizes;
manifest.generated = new Date().toISOString().slice(0, 10);
writeFileSync(join(dst, 'manifest.json'), JSON.stringify(manifest));
console.log('manifest.json written');
