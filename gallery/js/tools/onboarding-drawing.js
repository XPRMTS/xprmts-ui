import { accepts, onboarding_drawing as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { still, T } from '../../pieces/core.js';
import { studio, select, row, code, head, drawing } from '../studio.js';
import { action as primary } from '../studio-action.js';

export const id = 'onboarding-drawing',
  name = 'Onboarding drawing',
  about = 'Draw a welcome';
export const use = 'Play a welcome drawing one stroke at a time. Reduced motion shows the finished shape.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Bloom', 'Halo', 'Star'];
export const settings = (t) => [select(t, 'mode', 'Shape', 'bloom', modes, 'Choose the starting shape.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#onboarding-drawing');
mount(demo, [], demo.dataset);
demo.addEventListener('onboardingdrawingchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give a greeting, completion message, label, two radii from 5–90 and 4–48 rings.',
    );

  const { emit, dispose, onClose } = studio(host, id, 'onboardingdrawingchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const page = drawing(
    'Studio emblem',
    Array.from(
      { length: input?.rings ?? 26 },
      (_, i) =>
        '<ellipse cx="150" cy="96" rx="' +
        (input?.radii[0] ?? [82, 69, 86][index]) +
        '" ry="' +
        (input?.radii[1] ?? [36, 52, 19][index]) +
        '" fill="none" stroke="currentColor" stroke-width="1.2" transform="rotate(' +
        (i * 180) / (input?.rings ?? 26) +
        ' 150 96)"/>',
    ).join(''),
    192,
  );
  let open = false;
  const title = head(input ? input.title : 'Welcome'),
    action = primary(onClose, ['Begin', 'Replay'], () => {
      open = !open;
      title.textContent = open ? (input ? input.done : 'Studio ready') : input ? input.title : 'Welcome';
      action.say(open ? 'Replay' : 'Begin');
      if (!still.matches)
        page.querySelectorAll('ellipse').forEach((node, i) => {
          node.getAnimations().forEach((a) => a.cancel());
          node.animate([{ strokeDasharray: '0 550' }, { strokeDasharray: '550 0' }], {
            duration: T(520),
            delay: T(i * 14),
            fill: 'backwards',
          });
        });
      emit({ open });
    });
  host.replaceChildren(page, row(title, code(input?.label ?? modes[index])), action);
  return { destroy: dispose };
}
