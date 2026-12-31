import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { build, transform } from 'esbuild';
import catalogue from '../catalogue.json' with { type: 'json' };
import { pictureTools } from '../js/picture-tools.js';
import { cues } from '../js/cue-actions.js';
import { inputs } from '../js/portable.js';
import { printEdition } from './free/print-edition.mjs';
import { openBrowser } from './browser.mjs';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const out = join(root, '../dist/gallery');
const css = (piece) => read('../dist/' + piece + '/xpui-' + piece + '.css');
const names = Object.keys(catalogue).filter((k) => catalogue[k].family);
const args = process.argv.slice(2);
if (!args.length) throw Error('Specify a gallery ID or --all.');
const ids =
  args[0] === '--all'
    ? names
    : args.map((name) => {
        const id = names.find((id) => id === name || catalogue[id].page === name);
        if (!id)
          throw Error('Unknown gallery example ' + name + '. See docs/sources.md for the TypeScript pieces.');
        return id;
      });
if (!existsSync(join(root, '../dist/tokens/xpui-tokens.css'))) throw Error('Run npm run build first.');
mkdirSync(out, { recursive: true });
const license = ['LICENSE', 'THIRD-PARTY.md'].map((f) => read('../' + f)).join('\n');
const tokens = css('tokens')
  .replaceAll(':root:where(:not(.moving))', ':host')
  .replaceAll(':where(:root:not(.moving))', ':host')
  .replaceAll(':root', ':host')
  .replace(/\[data-xpui-accent="[^"]+"\]/g, ':host($&)');
const base = tokens + read('build/theme.css');
const common = {
  bundle: true,
  format: 'iife',
  write: false,
  target: 'es2022',
  legalComments: 'inline',
  logLevel: 'silent',
};
const write = (file, text) => writeFileSync(join(out, file), text);
const script = (code) => '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>';

let plates;
async function artworks() {
  if (!plates) {
    const browser = await openBrowser();
    try {
      plates = await (await browser.newPage()).evaluate(printEdition);
    } finally {
      await browser.close();
    }
  }
  return plates;
}

async function daylight() {
  const pieces = [
    'button',
    'menu',
    'dialog',
    'switch',
    'slider',
    'badge',
    'checkbox',
    'form-field',
    'status-light',
  ];
  const styles = css('tokens') + pieces.map(css).join('\n') + read('daylight/daylight.css');
  const bundled = await build({
    ...common,
    stdin: {
      contents: "import {mount} from './daylight/daylight.ts'; window.XPUI.daylight={mount};",
      resolveDir: root,
    },
  });
  const code =
    pieces.map((id) => read('../dist/' + id + '/xpui-' + id + '-classic.js')).join('\n;\n') +
    '\n;\n' +
    bundled.outputFiles[0].text;
  const html = read('daylight/index.html')
    .replace('<link rel="stylesheet" href="pieces.css">', () => '<style>' + styles + '</style>')
    .replace('<script src="pieces.js"></script>', () => script(code));
  write('daylight.html', html + '\n<!--\n' + license.replace(/-(?=-)/g, '- ') + '\n-->');
}

async function component(id, { family, name, event }) {
  let styles,
    entry,
    classes,
    settings = 'const settings=()=>[];';
  switch (family) {
    case 'page':
      return daylight();
    case 'chart':
      styles = css('rolling-number') + css('form-field') + read('css/edition-charts.css');
      classes = 'ec-host';
      entry = `import {mountChart} from './js/charts/index.js';
       import {sample} from './js/charts/gallery.js';
       const pictures=[];
       const mount=(host,_,options)=>mountChart(host,'${id}',options.data ?? sample);`;
      break;
    case 'print': {
      const gallery = id === 'image-gallery';
      const works = (await artworks()).map(({ thumb, ...art }) =>
        id === 'preview-rail' ? art : { ...art, src: thumb, width: 360, height: 270 },
      );
      classes = 'pr-tool';
      styles =
        css('button') +
        (gallery ? css('form-field') : '') +
        read('css/rail.css') +
        read('css/print-tools.css');
      entry = `import {showPrints} from './js/print-tools.js';
     import {actionKey} from './js/studio-action.js';
     ${gallery ? "import {captionField} from './js/preview-field.js';" : ''}
     const pictures=${JSON.stringify(works)};
     const mount=(host,items,options)=>showPrints(host,'${id}',items,{...options,actionKey${gallery ? ',captionField' : ''}});`;
      break;
    }
    case 'sound': {
      const tone =
        cues[id]?.[1] ??
        { 'open-sound': 'open', 'close-sound': 'close', 'tick-and-loading-sound': 'tick' }[id];
      if (!tone) throw Error('Missing sound ' + id);
      classes = 'sound-sample';
      styles = read('build/free/cue.css');
      entry = `import {soundButton,waveform} from './build/free/cue.js';
     import {render} from '../src/behaviours/sound.ts';
     const pictures=[];
     const mount=soundButton('${tone}',${JSON.stringify(name)},waveform(render));`;
      break;
    }
    case 'tool': {
      const code = read('js/tools/' + id + '.js');
      const controls = ['rolling-number'];
      if (/(preview-field|agent-compose)\.js/.test(code)) controls.push('form-field');
      if (id === 'payment-card' || /(agent-compose|studio-action|walkthrough)\.js/.test(code))
        controls.push('button', 'changing-label');
      if (code.includes('agent-compose.js')) controls.push('menu');
      if (id === 'agent-plan') controls.push('checkbox');
      styles =
        controls.map(css).join('\n') +
        read('css/controls.css') +
        read('css/tools.css') +
        read('css/tools/' + id + '.css');
      entry =
        `import {mount} from './js/tools/${id}.js';` +
        (pictureTools.has(id) ? "import {pictures} from './build/pictures.js';" : 'const pictures=[];');
      settings = `import {settings} from './js/tools/${id}.js';`;
      break;
    }
    default:
      throw Error('Missing family for ' + id);
  }
  const sheet = await transform(base + styles.replaceAll('body{', ':host{'), { loader: 'css', minify: true });
  const contents =
    entry +
    '\n' +
    settings +
    `
   import {defineElement} from './build/free/element.js';
   defineElement('${id}',mount,settings,pictures,'${event}',${JSON.stringify(sheet.code)},${JSON.stringify(classes)},${JSON.stringify(inputs[id]?.[0])});`;
  const result = await build({ ...common, stdin: { contents, resolveDir: root } });
  const js = '/*!\n' + license + '\n*/\n' + result.outputFiles[0].text;
  write(id + '.js', js);
  write(
    id + '.html',
    `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} · XPRMTS UI</title>
<style>
 :root{color-scheme:light dark;background:light-dark(#f8f8f8,#131315);color:light-dark(#131315,#f4f4f8)}
 body{margin:5vh auto;padding:0 16px;max-width:480px}
 pre{white-space:pre-wrap;overflow-wrap:anywhere}
</style>
<xpui-${id} id="${id}"></xpui-${id}>
<div role="group" aria-label="Last event"><pre id="detail"></pre></div>
<script>
 document.getElementById('${id}').addEventListener('${event}', e => {
   document.getElementById('detail').textContent = e.type + ' ' + JSON.stringify(e.detail, null, 2)
 })
</script>
${script(js)}
</html>`,
  );
}
for (const id of ids) await component(id, catalogue[id]);
console.log('Built ' + ids.length + ' examples in dist/gallery, starting with ' + ids[0] + '.html');
