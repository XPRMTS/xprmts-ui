import { h, T, still } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { icons, reveal, select, studio } from '../studio.js';

export const id = 'reasoning-display',
  name = 'Reasoning display',
  about = 'Inspect the agent’s steps';
export const use =
  'Expand the summary to inspect the checks behind an answer. Replay uses recorded gallery test results. Supply public steps and evidence from your own agent with setRun.';
export const keys = [
  ['Enter or Space', 'Expand the steps, replay the run or stop playback.'],
  ['Escape', 'Close the steps.'],
];
const modes = ['Summary', 'Expanded', 'Interrupted'];
export const settings = (t) => [
  select(t, 'mode', 'Run', 'summary', modes, 'Choose how much of the run to show.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const panel = document.querySelector('#reasoning-display');
panel.addEventListener('reasoningdisplaychange', e => {
  console.log(e.detail.action);
});
panel.dispatchEvent(new CustomEvent('agentrun', { detail: {
  question: 'Did the checks pass?',
  steps: [{ title: 'Checked the build', detail: '12 tests passed' }],
  answer: 'All 12 checks passed.'
}}));`;

const sample = {
  question: 'Why do the bars disappear when I switch tabs?',
  steps: [
    {
      title: 'Reproduced the blank frame',
      detail: 'Charts → Explore all → Charts. The plot started empty in 3 of 12 runs.',
    },
    {
      title: 'Traced the first draw',
      detail: 'previews.js waited one frame to mount the chart. The bars then grew from zero.',
    },
    {
      title: 'Retested the gallery',
      detail: 'All 12 runs showed the bars on the first frame after the fix.',
    },
  ],
  answer:
    'The card appeared before its chart. Drawing both together fixed the flash and kept the animation when you switch to “vs avg”.',
};

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'reasoningdisplaychange');
  const prompt = h('div', { class: 'agent-prompt' });
  const label = h('span', { role: 'status' });
  const symbol = h('span', { class: 'run-symbol' });
  const toggle = key('', [symbol, label, mark('m9 5 7 7-7 7')], () => expand(!open), 'run-toggle');
  const list = h('ol', { class: 'run-list' });
  const fold = h('div', { class: 'run-fold' }, h('div', {}, list));
  const result = h('div', { class: 'agent-answer', 'aria-live': 'polite' });
  const control = key('', '', playback, 'run-replay');
  const footer = h(
    'div',
    { class: 'xpui-tool-row' },
    h('span', { class: 'st-code' }, 'Recorded run'),
    control,
  );
  let open = options.mode === 'expanded' || options.mode === 'interrupted';
  let timer,
    dead = false,
    current;
  function expand(value, notify = true) {
    open = value;
    toggle.setAttribute('aria-expanded', String(open));
    fold.inert = !open;
    fold.classList.toggle('is-open', open);
    if (notify) emit({ action: open ? 'expand' : 'collapse', count: current.steps.length });
  }
  toggle.onkeydown = (e) => {
    if (e.key === 'Escape' && open) expand(false);
  };
  host.replaceChildren(prompt, toggle, fold, result, footer);
  function render(run, local) {
    current = run;
    const { question, steps, answer, error } = run;
    const state = error ? 'error' : answer ? 'complete' : 'running';
    host.dataset.state = state;
    prompt.textContent = question;
    const count = steps.length + (steps.length === 1 ? ' step' : ' steps');
    label.textContent = error
      ? 'Stopped after ' + count
      : answer
        ? 'Reviewed ' + count
        : 'Working · ' + count;
    toggle.setAttribute('aria-label', label.textContent);
    toggle.disabled = !steps.length;
    if (!steps.length) open = false;
    symbol.replaceChildren(mark(error ? 'M12 5v9m0 4v1' : answer ? icons.check : 'M12 5v7l4 2'));
    list.replaceChildren(
      ...steps.map(({ title, detail }) => h('li', {}, h('strong', {}, title), h('span', {}, detail))),
    );
    result.textContent = error || answer || '';
    result.hidden = !result.textContent;
    footer.hidden = !local;
    const action = error ? 'Retry' : answer ? 'Replay' : 'Stop';
    control.setAttribute('aria-label', action);
    control.replaceChildren(mark(!error && !answer ? 'M6 6h12v12H6z' : icons.undo), action);
    expand(open, false);
  }
  function setRun(run) {
    if (dead) return;
    clearTimeout(timer);
    render(run, false);
  }
  function playback() {
    clearTimeout(timer);
    if (host.dataset.state === 'running') {
      render({ ...current, error: 'Replay stopped.' }, true);
      emit({ action: 'stop', count: current.steps.length });
      return;
    }
    expand(true, false);
    let n = 0;
    function advance() {
      if (dead) return;
      const done = n === sample.steps.length;
      render(done ? sample : { question: sample.question, steps: sample.steps.slice(0, ++n) }, true);
      reveal(done ? result : list.lastElementChild);
      if (!done) timer = setTimeout(advance, T(850));
      emit({ action: done ? 'complete' : 'step', count: n });
    }
    if (still.matches) n = sample.steps.length;
    advance();
  }
  const update = (event) => setRun(event.detail);
  host.addEventListener('agentrun', update);
  onClose(() => host.removeEventListener('agentrun', update));
  onClose(() => {
    dead = true;
    clearTimeout(timer);
  });
  if (options.run) setRun(options.run);
  else
    render(
      options.mode === 'interrupted'
        ? {
            question: sample.question,
            steps: sample.steps.slice(0, 1),
            error: 'The test log didn’t load. Retry to finish the check.',
          }
        : sample,
      true,
    );
  return { setRun, destroy: dispose };
}
