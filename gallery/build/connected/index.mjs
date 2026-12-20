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
  const result = await build({
    stdin: {
      resolveDir: fileURLToPath(root),
      contents: `import {pageInput, parseInput} from './js/page-inputs.js';
const recipe = pageInput(${JSON.stringify({id, event, element:{family:element.family}})});
export function read(text) {
  const data = parseInput(recipe, text);
  return recipe.options ? recipe.options(data) : data;
}`,
    },
    bundle:true, write:false, format:'esm', target:'es2022', minify:true,
  });
  const title = escape(name);
  const files = {
    'index.html': `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · XPRMTS UI</title>
<style>
  :root {color-scheme:light dark;font:16px/1.45 system-ui}
  main {max-width:30rem;margin:8vh auto;padding:0 12px}
  header {display:flex;align-items:center;gap:1rem;justify-content:space-between}
  h1 {font-size:1.35rem;letter-spacing:-.04em}
  button {font:inherit;padding:.6em 1em;color:Canvas;background:CanvasText;border:0;border-radius:12px;cursor:pointer}
  [role=status] {margin:.25rem 0 1.5rem;font-size:.9rem}
  output {display:block;white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.5 monospace;margin:1.5rem 0}
</style>
<main>
  <header><h1>${title}</h1><button type="button">Reload</button></header>
  <p role="status">Start a local web server to load data.json. See README.md.</p>
  <xpui-${id} data-event="${event}" hidden></xpui-${id}>
  <output aria-live="off" aria-label="Last ${event} event"></output>
</main>
<script src="./${id}.js"></script>
<script type="module">
  import {connect} from './connect.js'
  const disconnect = connect(document.querySelector('main'), './data.json')
  // Call disconnect() when removing this view in a single-page app.
</script>
</html>
`,
    'data.json': data+'\n',
    'connect.js': loader,
    'validate.js': result.outputFiles[0].text,
    [id+'.js']: code,
    'LICENSE':license,
    'README.md':`# ${name}

From this folder, run \`python3 -m http.server 8000 --bind 127.0.0.1\`.
Open http://127.0.0.1:8000/ in a browser. Any local static server also works.

${recipe.hint}

Edit data.json and press Reload. The output shows the last ${event} event.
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
Check history.json for [10, 25, null, 0]. Back up data.json, then replace it with history.json.
Select Reload. Playback shows 99.19% across three reported days. March 1 has no report. March 2 was online.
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

Check activity.json, then copy it over data.json and select Reload.
The script groups commits reachable from HEAD by UTC committer date, including merges.
The last day defaults to today. Add a date after 90 to end on a specific day.
A shallow clone may have incomplete history. The output contains daily counts only.
Select Peak for the first busiest day of the month. Read isoDate, unit and count from event.detail.
`;
  }
  if (id === 'editable-data-grid') {
    for (const file of ['inventory.mjs','inventory.js'])
      files[file] = readFileSync(new URL(file,import.meta.url),'utf8');
    files['inventory.html'] = files['index.html'].split('<script type="module">')[0]
      .replace('<output', '<button id="save" disabled>Save to file</button><output')
      .replace('button {font:', 'button:disabled {opacity:.55;cursor:default} button {font:')
      + '<script type="module" src="./inventory.js"></script>\n</html>\n';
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
