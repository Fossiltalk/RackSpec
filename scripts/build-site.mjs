/**
 * Puts the built library and every country file where the pages in docs/ look for them.
 * `npm run site` builds the library first and then runs this.
 */
import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The US collection is part of the library */
const BUILT_IN = 'us.json';

export function buildSite(root, site = join(root, 'docs')) {
  copyFileSync(join(root, 'dist/index.js'), join(site, 'rackspec.js'));

  const from = join(root, 'collections');
  const to = join(site, 'collections');
  const files = readdirSync(from).filter(name => name.endsWith('.json') && name !== BUILT_IN).sort();
  // Only this script writes here, so a country that was removed goes away
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to);
  for (const file of files) copyFileSync(join(from, file), join(to, file));
  writeFileSync(join(to, 'index.json'), JSON.stringify(files) + '\n');
  return files;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = buildSite(fileURLToPath(new URL('..', import.meta.url)));
  console.log(`Site ready in docs/, with ${files.length} country file${files.length === 1 ? '' : 's'} besides the US one.`);
}
