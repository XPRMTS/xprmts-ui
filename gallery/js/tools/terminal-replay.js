import { accepts, terminal_replay as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { action as primary } from '../studio-action.js';
import { h, run } from '../../pieces/core.js';

import { studio, select, row, code, rail } from '../studio.js';

export const id = 'terminal-replay',
  name = 'Terminal replay',
  about = 'Replay a run';
export const use =
  'Play a recorded print build one line at a time. Pause to inspect a line or jump through the session with the slider. No commands run.';
export const keys = [['Tab', 'Move to Line.'], ['Arrow keys', 'Step through the output.'], ['Space or Enter', 'Start or pause the replay.']];
export const settings = (t) => [
  select(t, 'mode', 'Position', 'middle', ['Middle', 'Start', 'End'], 'Choose the starting position.'),
];
export const variants = [
  ['Start', { mode: 'start' }],
  ['Middle', { mode: 'middle' }],
  ['End', { mode: 'end' }],
];
export const connect = `const demo = document.querySelector('#terminal-replay');
mount(demo, [], demo.dataset);
demo.addEventListener('terminalreplaychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Use six sanitized log lines and a delay of 100–5000 ms. Text never runs.',
    );

  const { emit, dispose, onClose } = studio(host, id, 'terminalreplaychange');
  const log = input?.lines ?? [
    '$ studio render flux',
    'Read 4 originals',
    'Check color profiles',
    'Build 4 previews',
    'Write index.html',
    'Done in 1.8 s',
  ];
  let line = [3, 0, 5][Math.max(0, ['middle', 'start', 'end'].indexOf(options.mode))],
    playing = false,
    dead = false;
  const lines = log.map((s) => h('span', {}, s)),
    screen = h('div', { class: 'terminal' }, lines);
  const scrub = rail('Line', line, 5, (n) => {
    line = n;
    playing = false;
    paint(true);
  });
  const button = primary(onClose, ['Play', 'Pause', 'Replay'], toggle);
  const count = code('');
  function paint(send) {
    lines.forEach((el, i) => {
      el.style.opacity = i > line ? '0' : '1';
      el.setAttribute('aria-hidden', i > line);
      el.classList.toggle('current', i === line);
    });
    button.say(playing ? 'Pause' : line === 5 ? 'Replay' : 'Play');
    scrub.value = line;
    count.textContent = line + 1 + ' / 6';
    if (send) emit({ line, playing });
  }
  let generation = 0;
  function toggle() {
    if (playing) {
      playing = false;
      paint(true);
      return;
    }
    if (line === 5) line = 0;
    const token = ++generation;
    let t = 0;
    playing = true;
    paint(true);
    run((dt) => {
      if (dead || !playing || token !== generation) return false;
      t += dt;
      if (t > (input?.intervalMs ?? 750) / 1000) {
        line++;
        t = 0;
        if (line === 5) playing = false;
        paint(true);
      }
      return playing;
    });
  }
  host.replaceChildren(screen, scrub, row(count, button));
  paint(false);
  onClose(() => (dead = true));
  return { destroy: dispose };
}
