#!/usr/bin/env node
/**
 * Fetch the BodyParts3D 3.0 STL files this app uses (adapted from Dental Scope's
 * tools/pipeline/fetch_bodyparts3d.mjs) from the verbatim mirror
 * https://github.com/Kevin-Mattheus-Moerman/BodyParts3D (© DBCLS, CC BY 4.0 per the BodyParts3D
 * licence page). Files land in tools/pipeline/raw/stl (git-ignored).
 */
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ids = readFileSync(new URL('./fma_ids.txt', import.meta.url), 'utf8').split(/\s+/).filter(Boolean);
const raw = 'tools/pipeline/raw';
mkdirSync(raw, { recursive: true });
if (!existsSync(`${raw}/repo`)) {
  execSync(`git clone --depth 1 --filter=blob:none --no-checkout https://github.com/Kevin-Mattheus-Moerman/BodyParts3D ${raw}/repo`, { stdio: 'inherit' });
}
const paths = ids.map((id) => `/assets/BodyParts3D_data/stl/FMA${id}.stl`);
execSync(`git -C ${raw}/repo sparse-checkout set --no-cone ${paths.join(' ')} /assets/BodyParts3D_data/LICENSE_content`, { stdio: 'inherit' });
execSync(`git -C ${raw}/repo checkout`, { stdio: 'inherit' });
const source = join(raw, 'repo', 'assets', 'BodyParts3D_data', 'stl');
const target = join(raw, 'stl');
mkdirSync(target, { recursive: true });
for (const id of ids) copyFileSync(join(source, `FMA${id}.stl`), join(target, `FMA${id}.stl`));
console.log(`Fetched ${ids.length} meshes into ${target}`);
