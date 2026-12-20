import { serviceFiles } from '../gallery/build/services/index.mjs';
import { services } from '../gallery/js/service-examples.js';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { pageInput } from '../gallery/js/page-inputs.js';
import { connectedFiles } from '../gallery/build/connected/index.mjs';
import catalogue from '../gallery/catalogue.json' with { type: 'json' };

const root = resolve(import.meta.dirname, '..');
const recipes = new Map();
for (const [id, entry] of Object.entries(catalogue)) {
  const row = { id, name: entry.name, event: entry.event, element: { family: entry.family } };
  if (pageInput(row)) recipes.set(id, row);
}
const service = process.argv[2] === '--service';
const [id, folder] = process.argv.slice(service ? 3 : 2);
if (service) {
  recipes.clear();
  for (const key of Object.keys(services)) {
    const { name, event } = catalogue[key];
    recipes.set(key, { id: key, name, event });
  }
}
if (!id || id === '--list') {
  console.log('npm run connect -- ' + (service ? '--service ' : '') + '<id> [new-folder]\n');
  for (const [name, row] of recipes) console.log(name.padEnd(30), row.event);
} else if (!recipes.has(id)) {
  console.error('Unknown starter ' + id + '. Use --list or --service --list to see supported IDs.');
  process.exitCode = 1;
} else {
  const path = resolve(folder ?? 'dist/' + id + (service ? '-service' : '-starter'));
  if (existsSync(path)) throw Error('Choose a new folder. Already exists: ' + path);
  const run = (...args) => execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (!existsSync(join(root, 'dist/tokens/xpui-tokens.css'))) run('scripts/build.ts');
  run('gallery/build/index.mjs', id);
  const files = await (service ? serviceFiles : connectedFiles)(
    recipes.get(id),
    readFileSync(join(root, 'dist/gallery', id + '.js')),
    readFileSync(join(root, 'LICENSE')),
  );
  mkdirSync(dirname(path), { recursive: true });
  mkdirSync(path);
  for (const [file, data] of Object.entries(files)) writeFileSync(join(path, file), data, { flag: 'wx' });
  if (service) console.log('Run node service.mjs in ' + path);
  else
    console.log(
      'Serve ' + path + ' locally. Edit data.json and select Reload. See README.md in that folder.',
    );
}
