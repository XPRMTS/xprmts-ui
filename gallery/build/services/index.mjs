import { readFileSync } from 'node:fs';
import { services } from '../../js/service-examples.js';

export function serviceFiles({ id, name, event }, code, license) {
  if (!Object.hasOwn(services, id) || !event || !/^[a-z0-9-]+$/.test(event))
    throw Error('Unknown service example ' + id);
  const [title, fields, note] = services[id];
  const restore = ['settings-page', 'notification-settings', 'cookie-notice'].includes(id);
  const source = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
  return {
    'index.html': source('index.html')
      .replaceAll('COMPONENT', id)
      .replaceAll('TITLE', title)
      .replaceAll('NOTE', note),
    'service.mjs': source('service.mjs'),
    'client.js': source('client.js'),
    'contract.mjs':
      'export const restorePreferences=' + JSON.stringify(restore) + ';\n' +
      'export const eventName=' +
      JSON.stringify(event) +
      ';\nexport const fields=' +
      JSON.stringify(fields, null, 2) +
      ';\n' +
      source('validate.mjs'),
    'component.js': code,
    LICENSE: license,
    'README.md': [
      '# ' + name,
      '',
      'Run `node service.mjs` with Node.js 24 or later. Open the loopback URL it prints.',
      'Try the component. Inspect the proposed record and select **Save locally**.',
      restore
        ? 'Reload the page. The component uses the last saved choices. See configure({ preferences }) in client.js.'
        : 'Reload the page to read the last saved record. The component itself starts with its original demo settings.',
      'Stop the server with Ctrl+C. Delete records.json to start over. Run one server per folder.',
      '',
      '## ' + title,
      '',
      'client.js listens for `' +
        event +
        '`. contract.mjs selects the allowed fields and validates them again on the server.',
      'GET /records returns a local history. POST /records appends a record with a request ID and the last seen version.',
      'Retrying the same request returns the same history. A stale version requires a review before saving.',
      'This example keeps up to 200 records and refuses additional writes until you archive the file.',
      '',
      '## Connecting your application',
      '',
      note,
      'The sample only records a local decision. Treat browser events as untrusted. No provider performs an action.',
      'Keep this single-user server on loopback. Use your own authenticated routes and storage for a shared app.',
      '',
    ].join('\n'),
  };
}
