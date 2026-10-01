#!/usr/bin/env node
/**
 * Fetch the whole-body anatomy source: the processed BodyParts3D 4.0 (male) and HRA
 * united-female v1.5 (female) meshes from https://github.com/JFFTokki/female-atlas
 * (code MIT; anatomy data CC BY 4.0 — see its public/ATTRIBUTION.md). Only public/models is
 * checked out, into tools/pipeline/raw/atlas (git-ignored).
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

const dir = 'tools/pipeline/raw/atlas';
mkdirSync('tools/pipeline/raw', { recursive: true });
if (!existsSync(dir)) execSync(`git clone --depth 1 --filter=blob:none --no-checkout https://github.com/JFFTokki/female-atlas ${dir}`, { stdio: 'inherit' });
execSync(`git -C ${dir} sparse-checkout set --no-cone /public/models/ /public/ATTRIBUTION.md /LICENSE`, { stdio: 'inherit' });
execSync(`git -C ${dir} checkout`, { stdio: 'inherit' });
console.log(`anatomy source in ${dir}/public/models`);
