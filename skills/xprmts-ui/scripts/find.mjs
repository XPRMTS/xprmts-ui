import catalogue from '../references/catalogue.json' with { type: 'json' };

const site = 'https://ui.xprmts.com';
const repo = 'https://github.com/XPRMTS/xprmts-ui';
const tasks = {
  'product-feedback': 'roadmap vote ideas plan days voting feature priorities',
  'stream-chart': 'ticket sales channels door online compare series bands over time',
  'date-range-picker': 'hotel stay check in checkout arrival departure nights dates interval booking',
  'colour-picker': 'pick choose color colour input hex swatch eyedropper contrast',
  'signature-pad': 'draw sign handwritten signature form canvas',
  command: 'command palette keyboard actions shortcut launcher ctrl k',
  copy: 'clipboard copy copies copied text code snippet confirmation',
  find: 'combobox autocomplete searchable dropdown options search filter long list',
  dialog: 'modal popup confirmation',
  drawer: 'side panel slide out sheet',
  code: 'otp verification login pin digits',
  'email-sign-in-link': 'passwordless magic link login',
  upload: 'files dropzone drag drop attachments',
  reorder: 'sortable list drag drop rearrange rows sort playlist',
  'editable-data-grid': 'spreadsheet table edit quantities inventory rows cells totals',
  'success-sound': 'play sound audio cue chime after save saved success confirmation',
  'preview-rail': 'photo thumbnails filmstrip image gallery',
  before: 'compare image comparison slider split reveal versions divider',
  'task-board': 'kanban cards pending tasks columns move drag',
  'seat-map': 'pick adjacent seats venue concert',
  'data-import': 'csv import delimited columns file',
  rolling: 'counter count up animated digits number',
  'usage-limits': 'requests remaining quota tokens reset daily limit',
  'context-meter': 'llm token budget window usage',
  'message-box': 'prompt composer attachments files chat input attach write',
  'streaming-text': 'stream response token incremental text',
  'reasoning-display': 'agent steps reasoning summary',
  'trace-timeline': 'trace agent latency duration waterfall',
  globe: 'world map deliveries cities shipping routes',
  'order-book': 'trading bids asks market depth',
  'candlestick-chart': 'stock ohlc candle prices highs lows',
  'portfolio-allocation': 'asset weights holdings portfolio stock breakdown',
  'price-alert': 'notify threshold crossing market prices',
  'paper-order': 'simulated buy sell shares paper trading',
  'call-spread': 'options payoff spread',
  'fx-cost': 'forex currency exchange fees',
  'perp-margin': 'crypto perpetual margin liquidation',
};
const blocks = [
  ['edition', 'Print release', 'opening-section', 'price-calculator', 'launch-checklist'],
  ['studio', 'Studio inbox', 'chat-history', 'chat', 'agent-plan'],
  ['access', 'Account access', 'email-sign-in-link', 'two-step-sign-in-setup', 'team-members'],
  ['market', 'Trading desk', 'market-screen', 'price-alert', 'paper-order'],
  ['roadmap', 'Product feedback', 'feedback-board', 'feature-voting', 'project-timeline'],
].map(([key, name, ...parts]) => ({
  id: name.toLowerCase().replace(' ', '-'), name, parts, group: 'connected example',
  page: 'blocks?set=' + key,
  guide: key === 'roadmap' ? repo + '/blob/main/gallery/README.md#connect-a-feedback-board' : site + '/blocks.json',
  source: key === 'roadmap' ? repo + '/blob/main/examples/feedback.html' : undefined,
}));
const ignored = new Set((
  'a after an and are at be between build by can choose component create each for from give have how i in into is it ' +
  'like make many me my next of on or other out page show still that the to two ui use using want way when with work xprmts your'
).split(' '));
const normalize = value => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const words = value => normalize(value).split(' ').filter(x => x && !ignored.has(x)).map(x =>
  x.length > 4 && x.endsWith('s') && !x.endsWith('ss') ? x.slice(0, -1) : x);
const rows = [...blocks, ...catalogue].map(item => {
  const names = [item.id, item.name, item.page].filter(Boolean).map(normalize);
  const aliases = tasks[item.id];
  return {
    item, names, title: new Set(words([...names, item.event].join(' '))),
    hints: new Set(words(aliases || '')), summary: new Set(words(item.about || '')),
  };
});
const frequency = new Map();
for (const { title, hints, summary } of rows) {
  for (const term of new Set([...title, ...hints, ...summary])) frequency.set(term, (frequency.get(term) || 0) + 1);
}
for (const id of [...Object.keys(tasks), ...blocks.flatMap(x => x.parts)]) {
  if (!rows.some(x => x.item.id === id)) throw Error('Unknown component ' + id);
}

function describe(item, details) {
  const { id, name, group, about, page, piece, event, sample, parts } = item;
  const result = { id, name, group, about, guide: item.guide || site + '/components/' + id + '.md' };
  if (parts) return { ...result, parts, preview: site + '/' + page, source: item.source };
  result.format = piece ? 'TypeScript' : event ? 'JS element' : 'standalone HTML';
  if (event) result.event = event;
  if (sample) result.starter = site + '/starters/' + id + '.zip';
  if (details) {
    result.preview = site + '/' + (page || id);
    result.html = site + '/examples/' + id + '.html';
    if (piece) result.source = repo + '/tree/main/src/pieces/' + piece;
    else if (event) result.script = site + '/elements/' + id + '.js';
    if (sample) result.sample = sample;
  }
  return result;
}

export function find(query, details = false) {
  const q = normalize(query);
  if (!q) return [];
  const exact = rows.find(row => row.item.id === query) || rows.find(row => row.names.includes(q));
  if (exact) return [describe(exact.item, details)];
  const terms = new Set(words(q));
  const search = [...terms].filter(t => !['js', 'javascript', 'typescript', 'json'].includes(t));

  const events = rows.filter(row => row.item.event && normalize(row.item.event) === q);
  if (events.length) return events.slice(0, 3).map(row => describe(row.item, details));
  const ranked = [];
  for (const { item, title, hints, summary } of rows) {
    if (terms.has('typescript') && !item.piece) continue;
    if ((terms.has('javascript') || terms.has('js')) && (!item.event || item.piece)) continue;
    if (terms.has('json') && !item.sample) continue;
    let score = 0;
    let matched = 0;
    for (const term of search) {
      const weight = title.has(term) ? 1.4 : hints.has(term) ? 1 : summary.has(term) ? 0.55 : 0;
      if (weight) {
        score += weight * Math.log(rows.length / frequency.get(term));
        matched++;
      }
    }
    if (score && (matched > 1 || search.length < 3)) {
      ranked.push({ item, score: score * Math.sqrt(matched) });
    }
  }
  ranked.sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id, 'en'));
  return ranked.slice(0, 3)
    .filter(row => row.score >= ranked[0].score * 0.5)
    .map(({ item }) => describe(item, details));
}

if (import.meta.main) {
  const details = process.argv[2] === '--details';
  const matches = find(process.argv.slice(details ? 3 : 2).join(' '), details);
  console.log(JSON.stringify(matches, null, 2));
  if (!matches.length) process.exitCode = 1;
}
