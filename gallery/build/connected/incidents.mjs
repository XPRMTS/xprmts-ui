import { readFileSync } from 'node:fs';
import { uptime } from '../../js/record-inputs.js';

const [file] = process.argv.slice(2);
if (!file) throw Error('Run node incidents.mjs incidents.json');
const { start, days, services } = JSON.parse(readFileSync(file, 'utf8'));
if (!Number.isInteger(days) || days < 1 || days > 31 || !Array.isArray(services))
  throw Error('Use 1–31 days and a list of services.');

const output = { start, services: services.map(row => ({name:row?.name, minutes:Array(days).fill(null)})) };
const issue = uptime(output);
if (issue) throw Error(issue);
const first = Date.parse(start);
const minute = value => {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d\d-\d\dT\d\d:\d\dZ$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,16)+'Z' !== value)
    throw Error('Use UTC minutes like 2024-02-29T15:00Z.');
  return (Date.parse(value) - first) / 60000;
};

for (const [index, {reported, incidents}] of services.entries()) {
  if (!Array.isArray(reported) || !Array.isArray(incidents))
    throw Error('List reported dates and incidents for every service.');
  const minutes = output.services[index].minutes;
  for (const date of reported) {
    const day = minute(date + 'T00:00Z') / 1440;
    if (day < 0 || day >= days || minutes[day] !== null)
      throw Error('List each fully monitored date once inside the window.');
    minutes[day] = 0;
  }
  // Mark each minute once, even when two incidents overlap at midnight.
  const down = new Uint8Array(days * 1440);
  for (const incident of incidents) {
    const from = minute(incident?.from);
    const to = minute(incident?.to);
    if (to <= from) throw Error('Each incident must end after it starts.');
    if (to > 0 && from < down.length) down.fill(1, Math.max(from, 0), Math.min(to, down.length));
  }
  for (let i = 0; i < down.length; i++) {
    const day = Math.floor(i / 1440);
    if (minutes[day] !== null) minutes[day] += down[i];
  }
}
process.stdout.write(JSON.stringify(output, null, 2) + '\n');
