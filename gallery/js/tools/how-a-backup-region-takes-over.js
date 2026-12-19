import { select, row, pile, code, panel } from '../studio.js';
import { label, meter } from '../workshop.js';
import { walkthrough, glyphs } from '../walkthrough.js';

export const id = 'how-a-backup-region-takes-over',
  name = 'How a backup region takes over',
  about = 'Switch regions';
export const use = 'Trace the active location through a simulated outage.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Primary', 'Failover', 'Recovery'];
export const settings = (t) => [select(t, 'mode', 'Step', 'primary', modes, 'Choose the starting step.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#how-a-backup-region-takes-over');
mount(demo, [], demo.dataset);
demo.addEventListener('howabackupregiontakesoverchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  function region(name, active, offline = false) {
    return pile(
      row(label(name), code(offline ? 'Offline' : active ? '100%' : 'Standby')),
      meter(active ? 100 : 0),
    );
  }

  return walkthrough(
    host,
    id,
    'howabackupregiontakesoverchange',
    options.mode,
    modes,
    'Service failover',
    ['M3 4h18v6H3ZM3 14h18v6H3ZM7 7h1m-1 10h1', 'M3 7h18l-4-4m4 14H3l4 4', glyphs.check],
    [
      [panel(region('West', true), region('East', false)), 'West serves every request.'],
      [panel(region('West', false, true), region('East', true)), 'East takes over during maintenance.'],
      [panel(region('West', true), region('East', false)), 'West passed its checks and is back online.'],
    ],
    ['Take West offline', 'Restore West', 'Replay'],
  );
}
