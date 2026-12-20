import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pageInput } from '../gallery/js/page-inputs.js';
import { connectedFiles } from '../gallery/build/connected/index.mjs';
import catalogue from '../gallery/catalogue.json' with { type: 'json' };

const root = resolve(import.meta.dirname, '..');
const recipes = new Map();
for (const [id, entry] of Object.entries(catalogue)) {
  const row = { id, name: entry.name, event: entry.event, element: { family: entry.family } };
  if (pageInput(row)) recipes.set(id, row);
}
const [id, folder] = process.argv.slice(2);
if (!id || id === '--list') {
  console.log('npm run connect -- <id> [new-folder]\n');
  for (const [name, row] of recipes) console.log(name.padEnd(30), row.event);
} else if (!recipes.has(id)) {
  console.error('No JSON starter for ' + id + '. Run npm run connect -- --list to see supported IDs.');
  process.exitCode = 1;
} else {
  const path = resolve(folder ?? 'dist/' + id + '-starter');
  if (existsSync(path)) throw Error('Choose a new folder. Already exists: ' + path);
  const run = (...args) => execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (!existsSync(join(root, 'dist/tokens/xpui-tokens.css'))) run('scripts/build.ts');
  run('gallery/build/index.mjs', id);
  const files = await connectedFiles(
    recipes.get(id),
    readFileSync(join(root, 'dist/gallery', id + '.js')),
    readFileSync(join(root, 'LICENSE')),
  );
  mkdirSync(path);
  for (const [file, data] of Object.entries(files)) writeFileSync(join(path, file), data, { flag: 'wx' });
  console.log('Serve ' + path + ' locally. Edit data.json and select Reload. See README.md in that folder.');
}
