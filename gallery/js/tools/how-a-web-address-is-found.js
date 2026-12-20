import { accepts, how_a_web_address_is_found as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { mark } from '../specimen.js';
import { select, row, hint, code, head, panel, icons } from '../studio.js';
import { badge } from '../workshop.js';
import { walkthrough, glyphs } from '../walkthrough.js';

export const id = 'how-a-web-address-is-found',
  name = 'How a web address is found',
  about = 'Follow a lookup';
export const use = 'Step through a simplified web address lookup.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Request', 'Resolve', 'Connect'];
export const settings = (t) => [select(t, 'mode', 'Step', 'request', modes, 'Choose the starting step.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#how-a-web-address-is-found');
mount(demo, [], demo.dataset);
demo.addEventListener('howawebaddressisfoundchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a host name and IPv4 address for the walkthrough. It makes no network requests.',
    );

  const address = input ? input.host : 'studio.example',
    ip = input ? input.ip : '192.0.2.14';

  return walkthrough(
    host,
    id,
    'howawebaddressisfoundchange',
    options.mode,
    modes,
    'Address lookup',
    [
      'M3 4h18v16H3ZM3 9h18M7 6.5h1',
      glyphs.search,
      'M9 15l6-6m-3-2 3-3a4 4 0 0 1 6 6l-3 3m-6 4-3 3a4 4 0 0 1-6-6l3-3',
    ],
    [
      [panel(row(code('Browser'), mark(icons.arrow)), head(address)), 'The browser needs an IP address.'],
      [panel(row(code('DNS'), hint('A record')), head(ip)), 'The resolver returns the IP address.'],
      [panel(row(code(ip), badge('Connected')), head(address)), 'The browser connects to the server.'],
    ],
    ['Find address', 'Open site', 'Replay'],
  );
}
