import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = resolve(root, 'dist');
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
const manifest = {};
for (const section of ['app', 'browser', 'edition', 'experiments', 'recovery', 'evidence', 'chunks']) {
  await mkdir(resolve(dist, section));
  for (const name of (await readdir(resolve(root, section))).sort()) {
    if (!/\.(mjs|css)$/.test(name)) continue;
    const file = section + '/' + name;
    const bytes = await readFile(resolve(root, file));
    manifest[file] = {
      bytes: bytes.length,
      gzip: gzipSync(bytes).length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      loading: section === 'chunks' ? 'on demand' : 'reader graph',
    };
    await writeFile(resolve(dist, file), bytes);
  }
}
await writeFile(resolve(dist, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Built ' + Object.keys(manifest).length + ' files, with ' + Object.keys(manifest).filter(name => name.startsWith('chunks/')).length + ' on-demand modules.');
