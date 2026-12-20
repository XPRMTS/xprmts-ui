import { accepts, account_health as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { key, press } from '../specimen.js';
import { studio, select, row, pile, hint, code, state } from '../studio.js';
import { label, tabbed, meter, dial } from '../workshop.js';

export const id = 'account-health',
  name = 'Account health',
  about = 'Check a studio';
export const use =
  'Compare three sample accounts. Health is the average of renewals, activity and on-time payments. Inspect a signal to see it on the dial. Select it again to restore the average.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const defaultModes = ['Atelier', 'Kobo', 'Offset'];
export const settings = (t) => [
  select(t, 'mode', 'Account', 'atelier', defaultModes, 'Choose the starting account.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#account-health');
mount(demo, [], demo.dataset);
demo.addEventListener('accounthealthchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Use three account names and three percentages per account for renewals, activity and on-time payment.',
    );
  const modes = input?.accounts ?? defaultModes;
  const { emit, number, dispose } = studio(host, id, 'accounthealthchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const health = dial(0, 'Health'),
    name = state(''),
    reasons = pile();
  const scoreText = health.querySelector('strong');
  scoreText.replaceChildren();
  const meters = ['Renewals', 'Activity', 'On time'].map((text) => [text, code(''), meter(0)]);
  let focus = -1;
  const signals = meters.map(([text, value, bar], j) => {
    const b = key(
      null,
      [row(hint(text), value), bar],
      () => {
        focus = focus === j ? -1 : j;
        render(focus);
        emit({ account: modes[index], signal: focus < 0 ? null : text });
      },
      'signal',
    );
    b.onpointerenter = (e) => {
      if (e.pointerType !== 'touch') render(j);
    };
    b.onpointerleave = () => render(focus);
    return b;
  });
  reasons.append(...signals);
  function render(j) {
    const values = data[index],
      n = j < 0 ? Math.round(values.reduce((a, b) => a + b) / 3) : values[j];
    health.querySelector('circle:last-child').style.strokeDashoffset = 100 - n;
    health.querySelector('.st-sub').textContent = j < 0 ? 'Health' : meters[j][0];
    number(scoreText, n + '%');
    signals.forEach((b, k) => press(b, k === focus));
  }
  const group = tabbed('Account', modes, index, (i) => show(i, true));
  const data = input?.metrics ?? [
    [94, 88, 100],
    [34, 52, 62],
    [71, 65, 95],
  ];
  function show(i, send) {
    index = i;
    render(focus);
    const values = data[i],
      score = Math.round(values.reduce((a, b) => a + b) / 3);
    name.textContent = score >= 85 ? 'Healthy' : score >= 60 ? 'Check in' : 'At risk';
    meters.forEach(([, v, m], j) => {
      number(v, values[j] + '%');
      m.set(values[j]);
    });
    if (send) {
      emit({ account: modes[i], score });
    }
  }
  host.replaceChildren(group, health, row(label('Signals'), name), reasons);
  show(index, false);
  return { destroy: dispose };
}
