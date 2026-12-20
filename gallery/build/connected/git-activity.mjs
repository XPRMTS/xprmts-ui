import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { activity } from '../../js/record-inputs.js';

const [directory = '.', length = '90', through, ...extra] = process.argv.slice(2);
const days = Number(length);
const day = 86400000;
if (!Number.isInteger(days) || days < 1 || days > 1096 || extra.length)
  throw Error('Use node git-activity.mjs [repository] [days 1–1096] [last UTC date YYYY-MM-DD].');

const unit = 'Commits';
const counts = Array(days).fill(0);
const end = through ?? new Date().toISOString().slice(0, 10);
const issue = activity({ start: end, counts: [0], unit });
if (issue) throw Error(issue);
const first = Date.parse(end) - (days - 1) * day;
const start = new Date(first).toISOString().slice(0, 10);
if (activity({ start, counts, unit })) throw Error('Keep the entire date range in years 1000–9999.');

const git = spawn('git', [
  '-C', directory, 'log', '--no-color', '--no-notes', '--no-show-signature', '--format=%ct', 'HEAD', '--',
], { stdio: ['ignore', 'pipe', 'inherit'] });
const exited = once(git, 'close');
const lines = createInterface({ input: git.stdout, crlfDelay: Infinity });
for await (const stamp of lines) {
  if (!/^\d+$/.test(stamp)) continue;
  const index = Math.floor((Number(stamp) * 1000 - first) / day);
  if (index >= 0 && index < days) counts[index]++;
}
const [code] = await exited;
if (code !== 0) throw Error('Cannot read the history. Choose a Git checkout with commits.');
const invalid = activity({ start, counts, unit });
if (invalid) throw Error(invalid);
console.log(JSON.stringify({ start, unit, counts }, null, 2));
