import { T } from '../../pieces/core.js';
import { studio, select, row, pile, state, hint, code, drawing } from '../studio.js';
import { action } from '../studio-action.js';
import { stat, heading } from '../workshop.js';
import { inspect } from '../inspect.js';
import { samples, dataScript } from '../tool-samples.js';

export const id = 'training-run',
  name = 'Training run',
  about = 'Find the best checkpoint';
export const use =
  'The solid line shows training loss. Dashes show validation loss. The ring follows the lowest validation loss recorded so far. Pin an epoch to pause. Use the same loss definition on both datasets.';
export const keys = [
  ['Arrows', 'Inspect an epoch'],
  ['Enter or Space', 'Pin or release'],
  ['Escape', 'Return to the latest epoch'],
];
const modes = ['Early', 'Middle', 'Late'];
export const settings = (t) => [select(t, 'mode', 'Epoch', 'early', modes, 'Choose the starting epoch.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = dataScript(id, 'trainingrunchange');

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'trainingrunchange');
  const epochs = options.epochs ?? samples[id][1].epochs;
  if (
    !Array.isArray(epochs) ||
    epochs.length < 2 ||
    epochs.length > 200 ||
    epochs.some((e) => ![e?.loss, e?.validation].every((v) => Number.isFinite(v) && v >= 0 && v <= 10000))
  ) {
    host.replaceChildren(hint('Use 2–200 epochs with loss and validation between 0 and 10,000.'));
    return { destroy: dispose };
  }
  const length = epochs.length;
  const ceiling = Math.max(...epochs.flatMap((e) => [e.loss, e.validation])) || 1;
  const value = stat(''),
    graph = pile(),
    note = state(''),
    best = hint(''),
    held = code(''),
    train = code('');
  const start = Math.min(3, length);
  let n = options.mode === 'late' ? length : options.mode === 'middle' ? Math.ceil(length / 2) : start;
  let timer, peak;
  function details(i) {
    return { epoch: i + 1, ...epochs[i], bestEpoch: peak + 1 };
  }
  const go = action(onClose, ['Train', 'Pause', 'Replay'], () => {
    if (timer) {
      stop();
      return;
    }
    if (n === length) {
      n = Math.min(2, length - 1);
      draw();
    }
    go.say('Pause');
    timer = setInterval(() => {
      n++;
      draw();
      if (n === length) stop();
      emit(details(n - 1));
    }, T(550));
  });
  function stop() {
    clearInterval(timer);
    timer = null;
    go.say(n === length ? 'Replay' : 'Train');
  }
  function draw() {
    const seen = epochs.slice(0, n);
    peak = seen.reduce((a, e, i) => (e.validation < seen[a].validation ? i : a), 0);
    const minimum = seen[peak].validation;
    number(value, seen.at(-1).loss.toFixed(2));
    best.textContent = 'Best validation · ' + minimum.toFixed(2) + ' at epoch ' + (peak + 1);
    note.textContent = 'Epoch ' + n + ' / ' + length;
    const x = (i) => (n === 1 ? 150 : 9 + (282 * i) / (n - 1)),
      y = (v) => 144 - (130 * v) / ceiling;
    const path = (key) => seen.map((e, i) => [x(i), y(e[key])].join(',')).join(' ');
    const chart = drawing(
      'Loss history',
      `
      <g fill="none" stroke-width="2.5" stroke-linejoin="round">
        <polyline stroke="currentColor" points="${path('loss')}"/>
        <polyline stroke="var(--text)" stroke-dasharray="5 4" points="${path('validation')}"/>
        <circle stroke="var(--text)" cx="${x(peak)}" cy="${y(minimum)}" r="7"/>
      </g>
      <line y1="4" y2="150" stroke="var(--text-2)" stroke-dasharray="2 4"/>
      <circle r="4" fill="currentColor"/><circle r="4" fill="var(--text)"/>`,
      154,
    );
    const line = chart.querySelector('line'),
      dots = chart.querySelectorAll('svg>circle');
    inspect(chart, {
      label: 'Loss by epoch',
      count: n,
      start: n - 1,
      releaseIndex: n - 1,
      tooltip: false,
      pick: (t) => (n === 1 ? 0 : Math.round(((300 * t - 9) * (n - 1)) / 282)),
      describe: (i) =>
        'Epoch ' + (i + 1) + ', training ' + seen[i].loss + ', validation ' + seen[i].validation,
      paint(i) {
        train.textContent = 'Train ' + seen[i].loss.toFixed(2);
        held.textContent = 'Validation ' + seen[i].validation.toFixed(2);
        line.setAttribute('x1', x(i));
        line.setAttribute('x2', x(i));
        dots.forEach((dot, j) => {
          dot.setAttribute('cx', x(i));
          dot.setAttribute('cy', y(j ? seen[i].validation : seen[i].loss));
        });
      },
      commit(index, pinned) {
        if (pinned) stop();
        emit({ ...details(index), index, value: seen[index].loss, pinned });
      },
    });
    chart.addEventListener('focus', () => {
      if (timer) stop();
    });
    graph.replaceChildren(chart);
  }
  host.replaceChildren(
    heading('Training loss', options.epochs ? 'Replay' : 'Simulation'),
    row(value, note),
    graph,
    row(train, held),
    best,
    go,
  );
  draw();
  stop();
  onClose(() => clearInterval(timer));
  return { destroy: dispose };
}
