import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import catalogue from '../gallery/catalogue.json' with { type: 'json' };
import { views } from '../gallery/js/charts/views.js';
import { pageInput } from '../gallery/js/page-inputs.js';
import { cues } from '../gallery/js/cue-actions.js';

const path = (file) => new URL('../' + file, import.meta.url);
const read = (file) => readFileSync(path(file), 'utf8');
const rows = Object.entries(catalogue);
const pages = new Set();
const pieces = new Set();
const folders = (name, extension) =>
  readdirSync(path(name))
    .filter((n) => n.endsWith(extension))
    .map((n) => n.slice(0, -extension.length))
    .sort();
function at(file, pattern) {
  const line = read(file)
    .split('\n')
    .findIndex((s) => pattern.test(s));
  assert.ok(line >= 0, 'Missing definition in ' + file + ' for ' + pattern);
  return file + '#L' + (line + 1);
}
function source(id, { family, piece }) {
  if (piece) return ['src/pieces/' + piece + '/', 'src/pieces/' + piece + '/' + piece + '.css'];
  switch (family) {
    case 'page':
      return ['gallery/daylight/index.html', 'gallery/daylight/daylight.ts', 'gallery/daylight/daylight.css'];
    case 'tool':
      return ['gallery/js/tools/' + id + '.js', 'gallery/css/tools/' + id + '.css'];
    case 'chart':
      return [
        at('gallery/js/charts/views.js', new RegExp('^  [\'"]?' + id + '[\'"]?: \\{')),
        'gallery/js/charts/index.js',
        'gallery/css/edition-charts.css',
      ];
    case 'print':
      return ['gallery/js/print-tools.js', 'gallery/css/print-tools.css', 'gallery/css/rail.css'];
    case 'sound': {
      const score = cues[id]?.[1];
      const key =
        score ?? { 'open-sound': 'open', 'close-sound': 'close', 'tick-and-loading-sound': 'tick' }[id];
      assert.ok(key);
      return [
        at(score ? 'gallery/js/cues.js' : 'src/behaviours/sound.ts', new RegExp('^  ' + key + ': ')),
        'gallery/build/free/cue.js',
        'gallery/build/free/cue.css',
      ];
    }
    default:
      throw Error('Unknown family for ' + id);
  }
}
function describe([id, record]) {
  const { name, page, piece } = record;
  assert.match(id, /^[a-z0-9-]+$/);
  assert.match(page, /^[a-z0-9-]+$/);
  assert.ok(!pages.has(page), 'Duplicate URL ' + page);
  pages.add(page);
  if (piece) {
    assert.ok(!pieces.has(piece), 'Duplicate source folder ' + piece);
    pieces.add(piece);
    assert.ok(existsSync(path('src/pieces/' + piece + '/piece.ts')), piece);
  }
  const files = source(id, record);
  for (const file of files) assert.ok(existsSync(path(file.split('#')[0])), file);
  return {
    id,
    name,
    page: 'https://ui.xprmts.com/' + page,
    files,
    command: piece ? 'npm run example -- ' + piece : 'npm run gallery -- ' + id,
  };
}
const entries = rows.map(describe).sort((a, b) => a.name.localeCompare(b.name, 'en'));
const tools = rows
  .filter(([, record]) => record.family === 'tool')
  .map(([id]) => id)
  .sort();
assert.deepEqual(folders('gallery/js/tools', '.js'), tools);
assert.deepEqual(folders('gallery/css/tools', '.css'), tools);
assert.deepEqual(
  [...pieces].sort(),
  readdirSync(path('src/pieces'))
    .filter((id) => existsSync(path('src/pieces/' + id + '/piece.ts')))
    .sort(),
);
const command = process.argv[2];
if (command === '--compare') {
  const live = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  assert.deepEqual(live.map((row) => row.id).sort(), Object.keys(catalogue).sort(), 'Gallery IDs changed');
  for (const { id, name, page, group, source, event } of live) {
    const record = catalogue[id];
    assert.equal(name, record.name, id + ' name');
    assert.equal(page, 'https://ui.xprmts.com/' + record.page, id + ' URL');
    assert.equal(group, record.group, id + ' group');
    assert.equal(source?.split('/').at(-1), record.piece, id + ' TypeScript folder');
    if (record.family) assert.equal(event ?? undefined, record.event, id + ' event');
  }
  console.log('Matched ' + live.length + ' gallery entries.');
} else if (command === '--write' || command === '--check') {
  const skill = 'skills/xprmts-ui/references/catalogue.json';
  const records = rows.map(([id, { name, group, page, piece, family, event }]) => {
    const input = pageInput({ id, event, element: { family } });
    // The tool modules mount browser controls on import. Read their short labels without running them.
    const about = family === 'tool'
      ? read('gallery/js/tools/' + id + '.js').match(/\babout\s*=\s*(['"])([^'"]+)\1/)?.[2]
      : views[id]?.about ?? cues[id]?.[2];
    return JSON.stringify({
      id, name, group, about, page: page === id ? undefined : page, piece, event, sample: input?.sample,
    });
  });
  const index = '[\n' + records.join(',\n') + '\n]\n';
  if (command === '--write') writeFileSync(path(skill), index);
  else assert.ok(read(skill) === index, 'Run npm run sources to refresh the coding assistant skill.');
  const groups = Map.groupBy(entries, (row) => row.name[0].toUpperCase());
  const lines = [
    '# Component sources',
    '',
    'Choose a name to open the live demo. The links beside it open the source files. [Build an example](../gallery/README.md).',
    '',
    entries.length +
      ' demos · ' +
      pieces.size +
      ' TypeScript pieces · ' +
      (entries.length - pieces.size) +
      ' gallery examples',
    '',
    [...groups.keys()].map((letter) => '[' + letter + '](#' + letter.toLowerCase() + ')').join(' · '),
  ];
  for (const [letter, group] of groups) {
    lines.push('', '## ' + letter, '');
    for (const { id, name, page, files } of group) {
      const labels = {
        chart: ['View', 'Engine', 'CSS'],
        print: ['JS', 'CSS', 'Rail'],
        page: ['HTML', 'TS', 'CSS'],
        tool: ['JS', 'CSS'],
        sound: ['Score', 'Player', 'CSS'],
      }[catalogue[id].family] ?? ['TS', 'CSS'];
      const links = files.map((file, i) => '[' + labels[i] + '](../' + file + ')');
      const alias = catalogue[id].page === id ? '' : ' · `' + id + '`';
      lines.push('- [' + name + '](' + page + ') · ' + links.join(' · ') + alias);
    }
  }
  const content = lines.join('\n') + '\n';
  if (command === '--write') writeFileSync(path('docs/sources.md'), content);
  else if (content !== read('docs/sources.md'))
    throw Error('Run npm run sources to refresh the source index.');
  console.log(entries.length + ' demos have local source files.');
} else {
  const term = process.argv.slice(2).join(' ').trim().replace(/\/$/, '').toLowerCase();
  const found = entries.find((row) =>
    [row.id, row.page, row.page.split('/').at(-1), row.name.toLowerCase()].includes(term),
  );
  if (!found) throw Error('Use a component ID, name or gallery link from docs/sources.md.');
  console.log([found.name, found.page, ...found.files, found.command].join('\n'));
}
