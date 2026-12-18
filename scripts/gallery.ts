import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const origin = 'https://ui.xprmts.com';
const help = `node scripts/gallery.ts search <words>
node scripts/gallery.ts info <id>
node scripts/gallery.ts get <id>
node scripts/gallery.ts add <id>
node scripts/gallery.ts demo <id> [id...]

Use --offline before the command to read an extracted gallery in the current directory.`;

type Example = {
  id: string;
  name: string;
  group: string;
  usage: string;
  page: string;
  html: string;
  source: string | null;
  element?: { tag: string; url: string; sha256: string };
  event?: string;
  detail?: string;
  trial?: {
    kind: string;
    expect: string;
    data?: Record<string, unknown>;
    setting?: string;
    value?: string | boolean;
    task?: string;
    fields?: string[];
  };
  sha256: string;
};

async function read(path: string, local?: string, optional = false): Promise<Response> {
  if (local) return new Response(await readFile(join(local, path)));
  const response = await fetch(origin + path, {
    redirect: 'manual',
    signal: AbortSignal.timeout(20000),
  });
  // The static host uses extensionless URLs for HTML.
  if (response.status >= 300 && response.status < 400 && path.endsWith('.html')) {
    const target = new URL(response.headers.get('location') ?? '', origin);
    const clean = path.slice(0, -5);
    if (target.href === origin + clean) return read(clean);
  }
  if (optional && response.status === 404) return response;
  if (!response.ok) throw Error(`${path} returned HTTP ${response.status}`);
  return response;
}

async function download(item: Example, embed: boolean, local?: string) {
  if (!/^[a-z0-9-]+$/.test(item.id)) throw Error('Unexpected component ID.');
  const tag = 'xpui-' + item.id;
  if (embed && !item.element) {
    throw Error(
      `No JS file available. For the standalone example, run node scripts/gallery.ts get ${item.id}`,
    );
  }
  if (embed && item.element?.tag !== tag) throw Error('Unexpected element tag.');
  const file = item.id + (embed ? '.js' : '.html');
  const path = (embed ? '/elements/' : '/examples/') + file;
  const download = embed ? item.element : { url: item.html, sha256: item.sha256 };
  if (download?.url !== origin + path) throw Error('Unexpected download URL.');
  const bytes = new Uint8Array(await (await read(path, local)).arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex') !== download.sha256) {
    throw Error(file + ' does not match the index. Check that both files come from the same build.');
  }
  return { file, bytes, tag };
}

const escapeText = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

async function demo(items: Example[], directory: string, local?: string) {
  const files = [];
  const sections: string[] = [];
  for (const item of items) {
    const result = await download(item, !!item.element, local);
    const { file, tag } = result;
    const name = escapeText(item.name);
    files.push(result);
    const content = item.element
      ? `<script src="./${file}" defer></script>
    <${tag} id="${item.id}"></${tag}>`
      : `<iframe title="${name}" src="./${file}"></iframe>
    <a href="./${file}">Open full example</a>`;
    const listen =
      item.element && item.event && /^[a-z][a-z0-9-]*$/.test(item.event)
        ? `
    <details>
      <summary>${item.event} <span>Waiting</span></summary>
      <pre tabindex="0">Use the component to see its event data.</pre>
    </details>
    <script>
      document.getElementById('${item.id}').addEventListener('${item.event}', showEvent)
    </script>`
        : '';
    const trial = item.trial;
    const exercise =
      item.element && trial?.kind === 'sample-setting' && trial.setting &&
      /^data-[a-z0-9-]+$/.test(trial.setting) && trial.value !== undefined && trial.task
        ? `
    <p>${escapeText(trial.task)}</p>
    <button type="button" aria-pressed="false" aria-controls="${item.id}"
      data-attribute="${trial.setting}" data-value="${escapeText(String(trial.value))}">Try ${escapeText(trial.expect.split('.')[0]!)}</button>
    <small>${trial.fields?.length ? 'Inspect ' + escapeText(trial.fields.join(', ')) + ' in the event above.' : ''}</small>`
        : '';
    const sample =
      item.element && trial?.kind === 'configure' && trial.data
        ? `
    <p>${escapeText(trial.expect)}</p>
    <script type="application/json" id="${item.id}-sample">${JSON.stringify(trial.data).replaceAll('<', '\\u003c')}</script>
    <script>
      customElements.whenDefined('${tag}').then(() => {
        const data = document.getElementById('${item.id}-sample').textContent
        document.getElementById('${item.id}').configure(JSON.parse(data))
      })
    </script>`
        : '';
    sections.push(`  <section>
    <h2>${name}</h2>
    ${content}${listen}${sample}${exercise}
  </section>`);
  }
  // Check every file first. A failed download leaves the project untouched.
  const folder = await mkdtemp(join(directory, 'xprmts-demo-'));
  for (const { file, bytes } of files) await writeFile(join(folder, file), bytes, { flag: 'wx' });
  const page = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>XPRMTS UI examples</title>
<style>
  :root { color-scheme: light dark; font: 16px/1.4 system-ui; }
  body { max-width: 1200px; margin: auto; padding: clamp(14px, 4vw, 48px); }
  h1 { font-size: 26px; letter-spacing: -.04em; margin: 0 0 24px; }
  h2 { font-size: 16px; margin: 0 0 20px; }
  main { display: grid; gap: 32px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 330px), 1fr)); }
  section { min-width: 0; border-top: 1px solid #8886; padding-block: 18px; }
  iframe { width: 100%; height: 480px; border: 0; border-radius: 12px; }
  details { margin-top: 16px; }
  section > button { min-height: 44px; padding: 8px 14px; border-radius: 12px; border: 1px solid #8887; font: inherit; cursor: pointer; }
  section > button[aria-pressed=true] { color: light-dark(white, #171719); background: light-dark(#5643ab, #bbabff); }
  section > small { display:block; margin-top: 10px; overflow-wrap: anywhere; }
  summary { cursor: pointer; padding: 10px 0; font: 13px/1.5 monospace; }
  summary:hover { text-decoration: underline; }
  summary span { float: right; color: light-dark(#5643ab, #bbabff); }
  pre { font-size: 13px; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 10em; overflow: auto; }
</style>
<h1>XPRMTS UI</h1>
<script>
  document.addEventListener('click', event => {
    const button = event.target.closest('section > button[data-attribute]')
    if (!button) return
    const example = document.getElementById(button.getAttribute('aria-controls'))
    const {attribute, value} = button.dataset
    const reset = button.getAttribute('aria-pressed') === 'true'
    if (reset) example.removeAttribute(attribute)
    else example.setAttribute(attribute, value)
    button.setAttribute('aria-pressed', String(!reset))
    button.dataset.label ||= button.textContent
    button.textContent = reset ? button.dataset.label : 'Restore default'
    const panel = button.parentElement.querySelector('details')
    if (panel) {
      panel.querySelector('span').textContent = 'Waiting'
      panel.querySelector('pre').textContent = 'Use the component to see its event data.'
    }
  })
  function showEvent(event) {
    const panel = event.currentTarget.nextElementSibling
    const count = panel.querySelector('span')
    const output = panel.querySelector('pre')
    const seen = new WeakSet()
    const text = JSON.stringify(event.detail, (_, value) => {
      if (value instanceof File) return {name: value.name, size: value.size}
      if (value && typeof value === 'object') {
        if (seen.has(value)) return '[reference]'
        seen.add(value)
      }
      return value
    }, 2)
    output.textContent = event.type + '  ' + text
    count.textContent = (parseInt(count.textContent, 10) || 0) + 1 + ' received'
  }
</script>
<main>
${sections.join('\n')}
</main>
</html>`;
  const location = join(folder, 'index.html');
  await writeFile(location, page, { flag: 'wx' });
  return 'Open ' + location + ' in your browser.';
}

async function lookup(id: string | undefined, local?: string): Promise<Example[]> {
  if (id && !local) {
    const response = await read('/components/' + id + '.json', undefined, true);
    // Previous releases serve a 404 or the HTML shell. Page aliases use the full index.
    if (response.ok && !response.headers.get('content-type')?.includes('text/html')) {
      const item: Example = await response.json();
      if (item.id !== id) throw Error('Unexpected component ID.');
      return [item];
    }
  }
  return (await read('/components.json', local)).json();
}

export async function gallery(args: string[], directory = '.') {
  const local = args[0] === '--offline' ? directory : undefined;
  const [command, ...terms] = local ? args.slice(1) : args;
  if (!command || command === '--help') return help;
  if (!['info', 'get', 'add', 'demo', 'search'].includes(command) || !terms.join('').trim())
    throw Error(help);
  const search = command === 'search';
  const id = terms.join(' ');
  if (!search && (command === 'demo' ? terms : [id]).some((term) => !/^[a-z0-9-]+$/.test(term)))
    throw Error('Use a component ID, such as stream-chart.');

  const items = await lookup(!search && terms.length === 1 ? id : undefined, local);
  if (search) {
    const words = id.trim().toLowerCase().split(/\s+/);
    const matches = items.filter((item) => {
      const text = [item.id, item.name, item.group, item.usage, item.event].join(' ').toLowerCase();
      return words.every((word) => {
        if (word === 'js' || word === 'javascript') return !!item.element;
        if (word === 'typescript') return !!item.source;
        return text.includes(word);
      });
    });
    if (!matches.length) throw Error('No matches. Try fewer words.');
    return matches.map((item) => item.id + '\t' + item.name + ' · ' + item.group).join('\n');
  }
  function find(id: string) {
    const item =
      items.find((example) => example.id === id) ??
      items.find((example) => example.page === origin + '/' + id);
    if (!item)
      throw Error(`Unknown component. Try node scripts/gallery.ts search ${id.replaceAll('-', ' ')}`);
    return item;
  }
  if (command === 'demo') return demo([...new Set(terms.map(find))], directory, local);
  const item = find(id);
  if (command === 'info') return JSON.stringify(item, null, 2);

  const embed = command === 'add';
  const { file, bytes, tag } = await download(item, embed, local);
  await writeFile(directory + '/' + file, bytes, { flag: 'wx' });
  if (embed) {
    return [
      `Saved ${file}. Paste this into a page beside it:`,
      `<script src="./${file}" defer></script>`,
      `<${tag} id="${item.id}"></${tag}>`,
      item.page,
    ].join('\n');
  }
  return `Saved ${file}. Open it in your browser.\n${item.usage}\n${item.page}`;
}

if (import.meta.main) {
  try {
    console.log(await gallery(process.argv.slice(2)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
