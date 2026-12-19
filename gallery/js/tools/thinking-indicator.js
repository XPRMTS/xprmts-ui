import { h, T } from '../../pieces/core.js';
import { studio, select, row, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, meter } from '../workshop.js';

export const id = 'thinking-indicator',
  name = 'Thinking indicator',
  about = 'See progress';
export const use = 'Start a sample reply. Stop at any point or replay the three stages.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Reading', 'Sorting', 'Writing'];
export const settings = (t) => [select(t, 'mode', 'Phase', 'reading', modes, 'Choose the starting phase.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#thinking-indicator');
mount(demo, [], demo.dataset);
demo.addEventListener('thinkingindicatorchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'thinkingindicatorchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const pulse = div(
      'pulse',
      Array.from({ length: 9 }, (_, i) => h('i', { style: '--i:' + i })),
    ),
    status = state(modes[index]),
    track = meter((index + 1) * 25);
  let timer = 0,
    active = false;
  const go = primary(onClose, ['Start', 'Stop', 'Replay'], () => {
    if (active) {
      stop();
      go.say('Start');
      status.textContent = 'Stopped';
      return;
    }
    index = 0;
    active = true;
    go.say('Stop');
    advance();
  });
  function stop() {
    clearTimeout(timer);
    active = false;
  }
  function advance() {
    track.set((index + 1) * 25);
    pulse.classList.toggle('on', index < 3);
    status.textContent = modes[index] || 'Ready';
    emit({ phase: status.textContent });
    if (index++ < 3) timer = setTimeout(advance, T(950));
    else {
      active = false;
      go.say('Replay');
    }
  }
  onClose(stop);
  host.replaceChildren(row(pulse, status), track, go);
  return { destroy: dispose };
}
