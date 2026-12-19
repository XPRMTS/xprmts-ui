import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, state, reveal, drawing, pile, code, row } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { label, tabbed } from '../workshop.js';

export const id = 'sentence-scheduler',
  name = 'Sentence scheduler',
  about = 'Parse a reminder';
export const use =
  'Choose a task and enter a weekday and 24-hour time. Preview the local schedule without creating a reminder.';
export const keys = [['Keyboard', 'Press Enter to submit the field.']];
const modes = ['Proof', 'Pack', 'Ship'];
export const settings = (t) => [select(t, 'mode', 'Task', 'proof', modes, 'Choose the starting task.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#sentence-scheduler');
mount(demo, [], demo.dataset);
demo.addEventListener('sentenceschedulerchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'sentenceschedulerchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );

  const field = captionField('Friday at 14:00'),
    input = field.input;
  onClose(() => field.api.destroy());
  const clock = drawing(
    'Local time',
    '<circle cx="150" cy="150" r="140" fill="none" stroke="var(--line)" stroke-width="6"/>' +
      Array.from(
        { length: 60 },
        (_, i) =>
          '<path transform="rotate(' +
          i * 6 +
          ' 150 150)" stroke="' +
          (i % 5 ? 'var(--text-2)' : 'currentColor') +
          '" stroke-width="5" d="M150 17v' +
          (i % 5 ? 7 : 18) +
          '"/>',
      ).join('') +
      '<path stroke="var(--text)" stroke-width="13" stroke-linecap="round" d="M150 150V80"/><path stroke="currentColor" stroke-width="9" stroke-linecap="round" d="M150 150V49"/>',
    300,
  );
  const hands = Array.from(clock.querySelectorAll('path')).slice(-2);
  const day = code(''),
    time = h('strong');
  const title = row(clock, pile(day, time)),
    reply = state(''),
    tabs = tabbed('Task', modes, index, (i) => {
      index = i;
      reply.textContent = '';
      parse();
    });
  const action = primary(onClose, ['Preview'], submit);
  function parse() {
    const text = input.value.trim();
    reply.textContent = '';
    const parts = text.match(
      /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/i,
    );
    day.textContent = parts ? parts[1] : 'Weekday';
    time.textContent = parts ? parts[2] + ':' + parts[3] : '––:––';
    hands.forEach((hand, i) => {
      hand.style.opacity = parts ? '1' : '0';
      if (parts) hand.style.rotate = (i ? 6 * parts[3] : 30 * (parts[2] % 12) + parts[3] / 2) + 'deg';
    });
    return parts;
  }
  function submit() {
    const parts = parse();
    if (!parts) {
      reply.textContent = 'Try Friday at 14:00';
      input.focus();
      return;
    }
    const mode = modes[index],
      text = input.value.trim();
    reply.textContent = mode + ' · ' + day.textContent + ' ' + time.textContent;
    reveal(reply);
    emit({ text, mode });
  }
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  input.value = options.text || 'Friday at 14:00';
  input.addEventListener('input', parse);
  input.dispatchEvent(new Event('input'));
  host.replaceChildren(title, tabs, field.root, action, reply);
  return { destroy: dispose };
}
