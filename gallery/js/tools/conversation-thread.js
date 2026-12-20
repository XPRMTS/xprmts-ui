import { accepts, conversation_thread as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { studio, select, row, pile, code, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { line, label, dot } from '../workshop.js';

export const id = 'conversation-thread',
  name = 'Conversation thread',
  about = 'Resume a thread';
export const use = 'Move the unread marker through a conversation. Reset to the original reading position.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Two', 'One', 'Three'];
export const settings = (t) => [select(t, 'mode', 'Unread', 'two', modes, 'Choose the starting unread.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#conversation-thread');
mount(demo, [], demo.dataset);
demo.addEventListener('conversationthreadchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Supply a title and 1–30 alternating messages. Set unread to the number of trailing unread messages.',
    );

  const { emit, dispose, onClose } = studio(host, id, 'conversationthreadchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const texts = input?.messages ?? [
      'A4 or A3?',
      'A3, please.',
      'Cotton stock?',
      'Yes. Two prints.',
      'Proof on Friday.',
    ],
    count = input?.unread ?? [2, 1, 3][index];
  let n = count;
  const list = pile(),
    num = code(''),
    go = primary(onClose, ['Next unread', 'Reset'], () => {
      n = n ? n - 1 : count;
      draw();
      emit({ unread: n });
    });
  function draw() {
    list.replaceChildren(
      ...texts.map((v, i) => line(dot(i % 2), h('span', { class: i === texts.length - n ? 'next' : '' }, v))),
    );
    num.textContent = n + ' unread';
    go.say(n ? 'Next unread' : 'Reset');
    if (n) reveal(list.children[texts.length - n]);
  }
  host.replaceChildren(row(label(input?.title ?? 'Proof thread'), num), list, go);
  draw();
  go.button.disabled = count === 0;
  return { destroy: dispose };
}
