import { studio, select, head, state } from '../studio.js';
import { div, label, printFrame, tabbed, dot } from '../workshop.js';

export const id = 'window-and-phone-frame',
  name = 'Window and phone frame',
  about = 'Frame a responsive site';
export const use =
  'Preview the same page inside three device frames. Watch the crop follow the available width.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Window', 'Tablet', 'Phone'];
export const settings = (t) => [select(t, 'mode', 'Device', 'window', modes, 'Choose the starting device.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#window-and-phone-frame');
mount(demo, pictures, demo.dataset);
demo.addEventListener('windowandphoneframechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'windowandphoneframechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const caption = state(''),
    frame = div(
      'st-cut device',
      div('ws-bar', dot(0), dot(1), dot(2)),
      printFrame(pictures[1], label('TETRA'), head('Flux')),
    );
  function show(i, send) {
    const current = modes[i];
    frame.dataset.device = current;
    caption.textContent = current + ' · ' + ['16:10', '4:5', '9:16'][i];
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Device', modes, index, (i) => show(i, true));
  host.replaceChildren(div('mat', frame), tabs, caption);
  show(index, false);
  return { destroy: dispose };
}
