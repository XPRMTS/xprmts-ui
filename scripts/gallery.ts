import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const origin = 'https://ui.xprmts.com';
const help = `node scripts/gallery.ts search <words>
node scripts/gallery.ts info <id>
node scripts/gallery.ts get <id>
node scripts/gallery.ts add <id>`;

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
  sha256: string;
};

async function read(path: string): Promise<Response> {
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
  if (!response.ok) throw Error(`${path} returned HTTP ${response.status}`);
  return response;
}

export async function gallery(args: string[], directory = '.') {
  const [command, ...terms] = args;
  if (!command || command === '--help') return help;
  if (!['info', 'get', 'add', 'search'].includes(command) || !terms.join('').trim()) throw Error(help);
  const search = command === 'search';
  const id = terms.join(' ');
  if (!search && !/^[a-z0-9-]+$/.test(id)) throw Error('Use a component ID, such as seat-map.');

  const items: Example[] = await (await read('/components.json')).json();
  if (search) {
    const words = id.trim().toLowerCase().split(/\s+/);
    const matches = items.filter(item => {
      const text = [item.id, item.name, item.group, item.usage, item.event].join(' ').toLowerCase();
      return words.every(word => text.includes(word));
    });
    if (!matches.length) throw Error('No matches. Try fewer words.');
    return matches.map(item => item.id + '\t' + item.name + ' · ' + item.group).join('\n');
  }
  const item = items.find(example => example.id === id)
    ?? items.find(example => example.page === origin + '/' + id);
  if (!item) throw Error(`Unknown component. Try node scripts/gallery.ts search ${id.replaceAll('-', ' ')}`);
  if (command === 'info') return JSON.stringify(item, null, 2);

  if (!/^[a-z0-9-]+$/.test(item.id)) throw Error('Unexpected component ID.');
  const embed = command === 'add';
  const tag = 'xpui-' + item.id;
  if (embed && !item.element) {
    throw Error(`No JS file available. For the standalone example, run node scripts/gallery.ts get ${item.id}`);
  }
  if (embed && item.element?.tag !== tag) throw Error('Unexpected element tag.');
  const file = item.id + (embed ? '.js' : '.html');
  const path = (embed ? '/elements/' : '/examples/') + file;
  const download = embed ? item.element : { url: item.html, sha256: item.sha256 };
  if (download?.url !== origin + path) throw Error('Unexpected download URL.');
  const bytes = new Uint8Array(await (await read(path)).arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex') !== download.sha256) {
    throw Error('The file does not match the index. Try again in a minute.');
  }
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
