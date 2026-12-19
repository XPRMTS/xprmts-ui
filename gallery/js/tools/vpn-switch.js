import { mark } from '../specimen.js';
import { studio, select, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, heading } from '../workshop.js';

export const id = 'vpn-switch',
  name = 'VPN switch',
  about = 'Try a connection';
export const use = 'Toggle a simulated connection. The example makes no change to device traffic.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['West', 'East', 'North'];
export const settings = (t) => [select(t, 'mode', 'Region', 'west', modes, 'Choose the starting region.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#vpn-switch');
mount(demo, [], demo.dataset);
demo.addEventListener('vpnswitchchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'vpnswitchchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let open = false;
  const status = state('Off · ' + modes[index]);
  const stage = div('ws-stage', div('beacon', mark('M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6Z')), status);
  const action = primary(onClose, ['Connect', 'Disconnect'], () => {
    open = !open;
    stage.classList.toggle('changed', open);
    action.say(open ? 'Disconnect' : 'Connect');
    status.textContent = open ? 'Connected · ' + modes[index] : 'Off · ' + modes[index];
    emit({ open, style: modes[index] });
  });
  host.replaceChildren(heading('VPN', 'Simulation'), stage, action);
  return { destroy: dispose };
}
