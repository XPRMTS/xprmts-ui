import { library } from '../gallery/build/connected/library.mjs';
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
  const row = { id, group: entry.group, name: entry.name, event: entry.event, element: { family: entry.family } };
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
const offline = !service && id === '--offline';
if (!id || id === '--list') {
  console.log('npm run connect -- ' + (service ? '--service ' : '') + '<id> [new-folder]\n');
  if (!service) console.log('npm run connect -- --offline [new-folder]\n');
  for (const [name, row] of recipes) console.log(name.padEnd(30), row.event);
} else if (!offline && !recipes.has(id)) {
  console.error('Unknown starter ' + id + '. Use --list or --service --list to see supported IDs.');
  process.exitCode = 1;
} else {
  const path = resolve(folder ?? (offline ? 'dist/offline' : 'dist/' + id + (service ? '-service' : '-starter')));
  if (existsSync(path)) throw Error('Choose a new folder. Already exists: ' + path);
  const run = (...args) => execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (!existsSync(join(root, 'dist/tokens/xpui-tokens.css'))) run('scripts/build.ts');
  const selected = offline ? [...recipes.values()] : [recipes.get(id)];
  run('gallery/build/index.mjs', ...selected.map((row) => row.id));
  const license = readFileSync(join(root, 'LICENSE'));
  mkdirSync(dirname(path), { recursive: true });
  mkdirSync(path);
  for (const row of selected) {
    const code = readFileSync(join(root, 'dist/gallery', row.id + '.js'));
    const files = await (service ? serviceFiles : connectedFiles)(row, code, license);
    const target = offline ? join(path, row.id) : path;
    if (offline) mkdirSync(target);
    for (const [file, data] of Object.entries(files)) writeFileSync(join(target, file), data, { flag: 'wx' });
  }
  const index = join(path, 'index.html');
  if (offline) {
    writeFileSync(index, library(selected), { flag: 'wx' });
    console.log('Open ' + index + ' to search ' + selected.length + ' starters.');
  } else if (service) console.log('Run node service.mjs in ' + path);
  else console.log('Open ' + index + ' and choose Open JSON. See README.md to connect an API.');
}
