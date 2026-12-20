import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {pageInput, parseInput} from '../../js/page-inputs.js';

const loader = readFileSync(new URL('connect.js', import.meta.url), 'utf8');
const root = new URL('../../', import.meta.url);
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export async function connectedFiles({id, name, event, element}, code, license) {
  const recipe = pageInput({id, event, element});
  if (!recipe || !element || !/^[a-z0-9-]+$/.test(id) || !/^[a-z0-9-]+$/.test(event))
    throw Error('No JSON starter for ' + id);
  const data = JSON.stringify(recipe.sample, null, 2);
  parseInput(recipe, data);
  const reader = `import {pageInput, parseInput} from './js/page-inputs.js';
const recipe = pageInput(${JSON.stringify({id, event, element:{family:element.family}})});
export function read(text) {
  const data = parseInput(recipe, text);
  return recipe.options ? recipe.options(data) : data;
}`;
  async function bundle(contents, format) {
    const result = await build({
      stdin: {resolveDir:fileURLToPath(root), contents},
      bundle:true, write:false, format, target:'es2022', minify:true,
    });
    return result.outputFiles[0].text;
  }
  const offline = `import {openLocal} from './build/connected/local.js';
${reader}
openLocal(document.querySelector('main'), read, JSON.stringify(recipe.sample));`;
  const title = escape(name);
  function page(inventory = false) {
    return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · XPRMTS UI</title>
<style>
  :root {color-scheme:light dark;font:16px/1.45 system-ui}
  body {margin:0;background:Canvas;color:CanvasText}
  [data-event] {--xpui-lit:light-dark(#5434b3,#b5a6ff)}
  main {max-width:30rem;margin:clamp(24px,7vh,80px) auto;padding:0 16px}
  header, .files {display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}
  h1 {overflow-wrap:anywhere;font-size:1.5rem;letter-spacing:-.045em;margin:0}
  button {font:inherit;font-weight:600;font-size:.875rem;padding:0 16px;min-height:44px;color:Canvas;background:CanvasText;border:0;border-radius:12px;cursor:pointer}
  button:disabled {opacity:.5;cursor:default}
  button:focus-visible {outline:2px solid var(--accent);outline-offset:3px}
  @media (hover:hover) {button:enabled:hover {background:var(--accent)}}
  @media (prefers-reduced-motion:no-preference) {
    button {transition:transform 120ms ease-out,background-color 160ms ease-out}
    button:enabled:active {transform:scale(.97)}
  }
  :root {--accent:light-dark(#5932c1,#b6a3ff);--line:color-mix(in srgb, CanvasText 16%, transparent)}
  main:not([data-local]) .local {display:none}
  .files {margin-top:14px;border-block:1px solid var(--line);padding:8px 0}
  [data-source] {font:13px/1.5 monospace;flex:1;min-width:0;overflow-wrap:anywhere;color:var(--accent)}
  [data-reset] {color:CanvasText;background:transparent}
  @media (hover:hover) {[data-reset]:enabled:hover {background:var(--line)}}
  [role=status] {margin:12px 0 20px;font-size:.9rem;overflow-wrap:anywhere}
  output {display:block;white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.5 monospace;margin:1rem 0}
  .events {border-top:1px solid var(--line);margin-top:24px;padding:16px 0;font-size:.875rem}
  [data-save] {display:block;width:100%;margin:16px 0 0}
  output:not(:empty) {margin:0 0 24px;background:color-mix(in srgb, CanvasText 6%, transparent);padding:16px;border-radius:12px}
  .events code {overflow-wrap:anywhere;color:var(--accent)}
  @media(max-width:420px){header button{width:100%}}
</style>
<main>
  <header><h1>${title}</h1><button type="button">Reload</button></header>
${inventory ? '' : `  <div class="files local">
    <input type="file" accept=".json,application/json" hidden>
    <span data-source aria-live="polite"></span>
    <button type="button" data-reset>Reset</button>
  </div>`}
  <p role="status">Loading…</p>
  <xpui-${id} data-event="${event}" hidden></xpui-${id}>
${inventory ? '<button id="save" disabled>Save to file</button>' : `  <div class="events local">
    Event · <code>${event}</code>
    ${id==='editable-data-grid'?'<button type="button" data-save disabled>Save edits as JSON</button>':''}
  </div>`}
  <output aria-live="off" aria-label="Last ${event} event"></output>
</main>
<script src="./${id}.js"></script>
${inventory ? '<script type="module" src="./inventory.js"></script>' : `<script type="module">
  if (location.protocol === 'file:') {
    const local = document.createElement('script')
    local.src = './offline.js'
    local.onerror = () => document.querySelector('p[role=status]').textContent = 'Extract the whole ZIP and open index.html again.'
    document.body.append(local)
  } else {
    const {connect} = await import('./connect.js')
    const disconnect = connect(document.querySelector('main'), './data.json')
    // Call disconnect() when removing this view in a single-page app.
  }
</script>`}
</html>
`;
  }
  const files = {
    'index.html': page(),
    'data.json': data+'\n',
    'connect.js': loader,
    'validate.js': await bundle(reader, 'esm'),
    'offline.js': await bundle(offline, 'iife'),
    [id+'.js']: code,
    'LICENSE':license,
    'README.md':`# ${name}

Open index.html in a desktop browser. Keep all the files together.
Choose **Open JSON** and select your file. Use data.json as a template.
The offline page starts from a built-in sample each time. Select Reset to restore it.
${id === 'editable-data-grid' ? 'After Update, select **Save edits as JSON** to download a copy. Your original file stays unchanged.' : ''}

${recipe.hint}

## Connect a server

Serve this folder with a static web server. For example, run \`python3 -m http.server 8000 --bind 127.0.0.1\`.
Open http://127.0.0.1:8000/ in a browser. Edit data.json and press Reload.
The output shows the last ${event} event.
Return HTTP 204 for an empty result. A failed refresh keeps the previous view and offers Retry.
To test recovery, remove the closing bracket, reload, undo the edit and retry.

Replace ./data.json in index.html with your endpoint. Return the same JSON shape, up to 64 KiB.
The generated validate.js checks the input. Edit connect.js to handle changes in your app.
The example reads data and displays events. It does not write to your server.
${id === 'chat' ? 'Chat streams local sample replies. Connect your own responder for model requests.\n' : ''}
Keep private records and API keys out of public files.
`,
  };
  const importer = { 'activity-calendar':'git-activity', 'uptime-history':'incidents' }[id];
  if (importer) {
    const exporter = await build({
      absWorkingDir:fileURLToPath(root), entryPoints:['build/connected/' + importer + '.mjs'],
      bundle:true, write:false, format:'esm', platform:'node', target:'node24',
    });
    files[importer + '.mjs'] = exporter.outputFiles[0].text;
  }
  if (id === 'uptime-history') {
    files['README.md'] += `
## Import downtime

Use Node.js 24 or later. In the extracted folder, save this example as incidents.json.

\`\`\`json
{
  "start": "2024-02-28",
  "days": 4,
  "services": [{
    "name": "Playback",
    "reported": ["2024-02-28", "2024-02-29", "2024-03-02"],
    "incidents": [
      {"from":"2024-02-28T23:50Z", "to":"2024-02-29T00:15Z"},
      {"from":"2024-02-29T00:10Z", "to":"2024-02-29T00:25Z"}
    ]
  }]
}
\`\`\`

\`\`\`sh
node incidents.mjs incidents.json > history.json
\`\`\`

Only list fully monitored UTC days in reported. Enter whole UTC minutes. Each interval excludes its end.
The script merges overlaps, splits at midnight and clips to the selected window.
It outputs service names, dates and daily totals. Omit sensitive names before sharing.
Check history.json for [10, 25, null, 0]. In the offline page, choose Open JSON and select history.json.
Playback shows 99.19% across three reported days. March 1 has no report. March 2 was online.
Select Next incident to inspect February 28. Read isoDate, service, day and minutes from event.detail.
The bar fill compares each interruption with the highest daily total for that service. The caption gives exact minutes.
`;
  }
  if (id === 'activity-calendar') {
    files['README.md'] += `
## Use local Git history

With Node.js 24 or later and Git, run this command in the extracted folder.
Replace the quoted path with a local repository. Keep any existing records before replacing data.json.

\`\`\`sh
node git-activity.mjs "/path/to/repository" 90 > activity.json
\`\`\`

In the offline page, choose Open JSON and select activity.json.
The script groups commits reachable from HEAD by UTC committer date, including merges.
The last day defaults to today. Add a date after 90 to end on a specific day.
A shallow clone may have incomplete history. The output contains daily counts only.
Select Peak for the first busiest day of the month. Read isoDate, unit and count from event.detail.
`;
  }
  if (id === 'editable-data-grid') {
    for (const file of ['inventory.mjs','inventory.js'])
      files[file] = readFileSync(new URL(file,import.meta.url),'utf8');
    files['inventory.html'] = page(true);
    files['README.md'] += `
## Save edits to a local file

Instead of a static server, run \`node inventory.mjs\` with Node.js 24 or later.
Open the printed address. Select Update, then Save to file. This replaces data.json.
Reload to verify your changes. If another tab saved first, copy your changes before reloading.
The server only listens on this computer. Use a single process in a writable folder.
For a shared application, use your own authenticated endpoint and transactional storage.
`;
  }
  return files;
}
