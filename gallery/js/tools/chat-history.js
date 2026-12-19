import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, select, row, code, hint, icons, reveal } from '../studio.js';
import { captionField } from '../preview-field.js';
import { label } from '../workshop.js';

export const id = 'chat-history',
  name = 'Chat history',
  about = 'Reopen a chat';
export const use =
  'Search titles and messages. Open a conversation, then go back without losing your search.';
export const keys = [
  ['Up or Down', 'Move between matches.'],
  ['Escape', 'Return to results or clear the search.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const modes = ['Proofs', 'Shipping', 'Credits'];
export const settings = (t) => [
  select(t, 'mode', 'Open', 'archive', ['Archive', ...modes], 'Start in the archive or a conversation.'),
];
export const variants = ['Archive', ...modes].map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#chat-history');
mount(demo, [], demo.dataset);
demo.addEventListener('chathistorychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'chathistorychange');
  const threads = options.threads ?? [
    { title: 'Proofs', date: 'Today', question: 'Can I see a proof?', reply: 'Two paper tests are ready.' },
    {
      title: 'Shipping',
      date: 'Yesterday',
      question: 'Where is order 82?',
      reply: 'At the studio for pickup.',
    },
    { title: 'Credits', date: 'Dec 8', question: 'Who made the image?', reply: 'Artwork by TETRA.' },
  ];
  const search = captionField('Search conversations');
  onClose(() => search.api.destroy());
  const count = code(''),
    empty = hint('No matching conversations');
  count.setAttribute('role', 'status');
  const list = h('div', { class: 'history-list' });
  const clear = key('Clear search', mark(icons.close), reset, 'history-clear');
  const field = h('div', { class: 'history-search' }, search.root, clear);
  const back = key('Back to history', [mark('M14 5l-7 7 7 7'), 'History'], close, 'ai-command');
  const detail = h('div', { class: 'history-thread', hidden: true });
  const archive = h('div', { class: 'st-gridline' }, row(label('Recent chats'), count), field, list, empty);
  let index = 0,
    query = '';
  const buttons = threads.map((t, i) =>
    key(null, [h('strong'), code(t.date), hint(''), mark(icons.arrow)], () => open(i), 'history-link'),
  );
  list.append(...buttons);

  function highlight(node, text, preview = false) {
    const start = query ? text.toLowerCase().indexOf(query) : -1;
    if (start < 0) {
      node.textContent = text;
      return;
    }
    const end = start + query.length;
    const prefix = preview && start > 20 ? '…' + text.slice(start - 10, start) : text.slice(0, start);
    const suffix = preview && text.length - end > 35 ? text.slice(end, end + 32) + '…' : text.slice(end);
    node.replaceChildren(prefix, h('mark', {}, text.slice(start, end)), suffix);
  }
  function filter() {
    query = search.input.value.trim().toLowerCase();
    clear.hidden = !search.input.value;
    let size = 0;
    buttons.forEach((button, i) => {
      const { title, question, reply } = threads[i];
      const matches = (text) => text.toLowerCase().includes(query);
      const questionMatches = matches(question);
      button.hidden = !matches(title) && !questionMatches && !matches(reply);
      if (button.hidden) return;
      size++;
      highlight(button.querySelector('strong'), title);
      highlight(button.querySelector('.st-sub'), questionMatches || !matches(reply) ? question : reply, true);
    });
    count.textContent = String(size).padStart(2, '0');
    empty.hidden = size > 0;
    list.hidden = !size;
  }
  function reset() {
    search.input.value = '';
    search.input.dispatchEvent(new Event('input', { bubbles: true }));
    search.input.focus({ preventScroll: true });
  }
  function open(i, send = true) {
    index = i;
    const t = threads[i];
    if (options.onChoose) {
      buttons.forEach((b, at) => b.setAttribute('aria-current', String(at === i)));
      options.onChoose(i);
      if (send) emit({ selection: t.title, index: i, thread: t });
      return;
    }
    const title = label(''),
      prompt = h('div', { class: 'agent-prompt' }),
      answer = h('div', { class: 'agent-answer' });
    highlight(title, t.title);
    highlight(prompt, t.question);
    highlight(answer, t.reply);
    detail.replaceChildren(row(back, code(t.date)), title, prompt, answer);
    archive.hidden = true;
    detail.hidden = false;
    if (send) {
      reveal(detail);
      back.focus({ preventScroll: true });
      emit({ selection: t.title, index: i, thread: t });
    }
  }
  function close() {
    archive.hidden = false;
    detail.hidden = true;
    buttons[index].focus({ preventScroll: true });
    reveal(archive);
  }
  detail.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };
  search.input.oninput = filter;
  search.input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape' && search.input.value) {
      e.preventDefault();
      e.stopPropagation();
      reset();
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) buttons.find((b) => !b.hidden)?.click();
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      buttons
        .filter((b) => !b.hidden)
        .at(e.key === 'ArrowDown' ? 0 : -1)
        ?.focus();
    }
  });
  buttons.forEach(
    (b) =>
      (b.onkeydown = (e) => {
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const visible = buttons.filter((el) => !el.hidden);
        visible[(visible.indexOf(b) + step + visible.length) % visible.length].focus();
      }),
  );
  host.replaceChildren(archive, detail);
  filter();
  const start = threads.findIndex((t) => t.title.toLowerCase() === options.mode);
  if (options.onChoose && buttons.length) open(Math.max(start, 0), false);
  else if (start >= 0) open(start, false);
  return { destroy: dispose };
}
