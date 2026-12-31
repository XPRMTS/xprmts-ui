import { threadError, chatScript, support, sampleResponder } from '../chat-threads.js';
import { composer, iconButton } from '../agent-compose.js';
import { review, report, inspectFile, testsOf, levels, correction } from '../agent-review.js';
import { h, still, T } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { row, hint, select, studio, reveal } from '../studio.js';
import { channel, request } from '../agent-ui.js';

export const id = 'chat',
  name = 'Chat',
  about = 'Ask a follow-up';
export const use =
  'Pass threads with a unique id, title, optional draft text and messages. A responder receives threadId, messages, text, files, model, effort and signal. Return a string or stream text chunks. Switching threads stops the reply. Drafts and files stay in this instance until you clear it, reconnect or call configure again.';
export const keys = [
  ['Enter', 'Send a message.'],
  ['Shift + Enter', 'Add a new line.'],
  ['Escape', 'Stop the reply.'],
];
const modes = levels.map((l) => l.name);
export const settings = (t) => [
  select(t, 'effort', 'Effort', 'medium', modes, 'Choose how many checks to run.'),
];
export const variants = levels.map((l) => [l.name, { effort: l.id, text: l.scope }]);
export const connect = chatScript();
export const dataExample = {
  label: 'Thread JSON',
  rows: 14,
  nextLabel: 'Next example',
  noun: 'conversation',
  hint: 'Send a draft to stream its sample reply. Switch threads mid-reply, then come back and retry. Editing JSON resets the conversations.',
  prompt: 'Send a message or switch threads to inspect the event.',
  samples: [
    support,
    {
      threads: [
        {
          id: 'frame',
          title: 'Framing',
          messages: [{ role: 'user', content: 'I have a 12 × 18 print.' }],
          text: 'What size frame?',
          reply: 'Use a 12 × 18 frame for a full bleed fit.',
        },
        {
          id: 'paper',
          title: 'Paper',
          text: 'Is the finish glossy?',
          reply: 'The paper has a matte finish.',
        },
      ],
    },
  ],
  script: chatScript,
  validate(data) {
    return (
      threadError(data) ||
      (data.threads.some((t) => typeof t.reply !== 'string' || !t.reply.trim())
        ? 'Add a sample reply to each thread.'
        : '')
    );
  },
  options: ({ threads }) => ({ threads, respond: sampleResponder(threads) }),
};

async function* example({ text, signal, files, model, effort }) {
  const data = await inspectFile(files[0]);
  const suites = review(data, effort);
  const failure = testsOf(suites).find((t) => t.error);
  let reply = report(suites) + '.';
  if (failure) {
    reply += ' ' + failure.location + '. ' + failure.error;
    if (model !== 'swift')
      reply += ' Check “' + String(data[failure.index].title || 'Untitled').slice(0, 120) + '”.';
    if (!files.length && model !== 'swift') reply += ' For alt text, try “' + correction + '”';
  }
  if (model === 'lens')
    reply +=
      ' ' + data.filter((d) => d.alt?.trim?.()).length + ' of ' + data.length + ' images have descriptions.';
  if (/list checks/i.test(text))
    reply = testsOf(suites)
      .map((t) => (t.error ? '× ' : '✓ ') + t.title)
      .join('\n');
  if (!files.length && !/gallery|check|test|review|alt|image|print|description|fix/i.test(text))
    reply = 'This local checker reads gallery records. Try “Check gallery.json” or attach a JSON array.';
  if (still.matches) {
    yield reply;
    return;
  }
  for (const chunk of reply.match(/\S+\s*/g)) {
    await new Promise((resolve) => setTimeout(resolve, T(68)));
    if (signal.aborted) return;
    yield chunk;
  }
}

export function mount(host, pictures, options = {}) {
  const { emit: dispatch, onClose, dispose } = studio(host, id, 'chatchange');
  const error = options.threads !== undefined && threadError(options);
  if (error) {
    host.replaceChildren(h('div', { role: 'status' }, error));
    return { destroy: dispose };
  }
  const stream = channel(onClose);
  const threads = (options.threads || [options]).map((t) => ({
    id: t.id,
    title: t.title,
    history: (t.messages || []).map((m) => ({ ...m })),
    draft: {
      text: t.text || '',
      model: options.model || 'craft',
      effort: options.effort || 'medium',
      files: [],
    },
  }));
  let active = threads[0],
    busy = false,
    last,
    pending,
    closed = false;
  onClose(() => {
    closed = true;
  });
  const tagged = (detail) => (options.threads ? { ...detail, threadId: active.id } : detail);
  const emit = (detail) => dispatch(tagged(detail));
  const log = h('div', {
    class: 'agent-log',
    role: 'log',
    'aria-label': 'Messages',
    'aria-live': 'off',
    tabindex: 0,
  });
  const form = composer({
    onClose,
    label: 'Question',
    sendLabel: 'Send',
    submit: () => (busy ? stop() : submit()),
    options: { ...options, text: active.draft.text },
  });
  form.input.placeholder = options.respond ? 'Send a message…' : 'Ask about gallery.json…';
  const status = form.status;
  const workspace = options.workspace;
  if (workspace) {
    form.box
      .querySelector('.compose-settings')
      .replaceChildren(h('span', { class: 'source-label' }, 'Local rules'));
    form.file.accept = '.txt,.md,text/plain,text/markdown';
    form.box.querySelector('.agent-attach').setAttribute('aria-label', 'Attach a text brief');
    form.input.placeholder = 'Ask for a reply, pins or next steps…';
  }
  const retry = key('Retry', 'Retry', () => submit(last));
  const reset = iconButton(
    onClose,
    options.threads ? 'Clear this thread' : 'New thread',
    mark('M3 12a9 9 0 1 0 3-6.7L3 8m0-6v6h6'),
    () => {
      stream.cancel();
      log.replaceChildren();
      active.history.length = 0;
      active.last = last = pending = undefined;
      form.clear();
      active.draft = form.read();
      ready();
      form.input.focus();
      emit({ status: 'cleared' });
    },
    'chat-reset',
  );
  const sets = h(
    'div',
    { class: 'agent-actions' },
    [
      ['Check gallery.json', 'Check file', 'M5 3h9l5 5v13H5ZM14 3v6h5M8 15l2 2 5-5'],
      ['List checks', 'List checks', 'M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5'],
    ].map(([text, label, path]) => key(label, [mark(path), label], () => submit({ ...form.read(), text }))),
  );
  const iris = h('div', {
    class: 'chat-iris',
    'aria-hidden': true,
    html:
      '<svg viewBox="0 0 96 72" fill="none" stroke="currentColor">' +
      Array.from(
        { length: 18 },
        (_, i) => '<ellipse cx="48" cy="36" rx="34" ry="14" transform="rotate(' + i * 10 + ' 48 36)"/>',
      ).join('') +
      '</svg>',
  });
  const intro = h(
    'div',
    { class: 'chat-lead' },
    iris,
    h('strong', {}, options.respond ? 'Start a conversation' : 'Review a gallery'),
    options.respond ? null : hint('Use the sample or attach a JSON file.'),
  );
  const empty = h('div', { class: 'chat-intro' }, intro, options.respond ? null : sets);
  const switches = threads.map((t) =>
    key(null, [h('span', {}, t.title), h('small')], () => switchTo(t), 'chat-switch'),
  );
  const tabs = h('div', { class: 'chat-switches', role: 'group', 'aria-label': 'Conversations' }, switches);
  function switchTo(next) {
    if (active === next) return;
    if (busy) stop();
    active.draft = { ...form.read(), text: form.input.value };
    active.last = retry.hidden ? undefined : last;
    active.status = status.textContent;
    active = next;
    form.restore(active.draft, false);
    showHistory();
    emit({ status: 'switched' });
  }
  function showHistory() {
    last = active.last;
    pending = undefined;
    log.replaceChildren();
    for (const m of active.history) bubble(m.role, m.content);
    workspace?.open(active.id, (text) => submit({ ...form.read(), text }));
    if (last) bubble('user', content(last));
    switches.forEach((button, i) => {
      const t = threads[i];
      button.setAttribute('aria-pressed', String(t === active));
      const queued = t.draft.text.trim() || t.draft.files.length;
      button.lastChild.textContent = t === active ? '' : queued ? 'Draft' : t.last ? 'Retry' : '';
    });
    ready(active.status, !!last);
  }
  const latest = key(
    'Jump to latest reply',
    [mark('M12 4v16m-7-7 7 7 7-7'), 'Latest'],
    () => {
      log.scrollTop = log.scrollHeight;
      log.focus({ preventScroll: true });
      updateScroll();
    },
    'chat-latest',
  );
  const thread = h('div', { class: 'chat-thread' }, empty, log, latest);
  const title = h('strong', {}, active.title || 'New thread');
  const header = row(h('div', { class: 'chat-heading' }, title, status), retry, reset);
  function updateScroll() {
    latest.hidden = log.scrollHeight - log.scrollTop - log.clientHeight < 24;
  }
  log.onscroll = updateScroll;
  function updateDraft() {
    sets.inert = !!form.input.value.trim();
    empty.toggleAttribute('data-writing', sets.inert);
  }
  form.input.addEventListener('input', updateDraft);
  function bubble(role, text) {
    const item = h(
      'div',
      { class: role === 'user' ? 'agent-prompt' : 'agent-answer', 'aria-label': role },
      text,
    );
    log.append(item);
    log.scrollTop = log.scrollHeight;
    return item;
  }
  function ready(message = '', interrupted = false) {
    busy = false;
    if (workspace) workspace.actions.inert = false;
    form.busy(false);
    retry.hidden = !interrupted;
    empty.hidden = !!log.childElementCount;
    if (threads.length > 1 && !options.bindThreads) title.hidden = true;
    title.textContent = active.title || (empty.hidden ? 'Conversation' : 'New thread');
    updateDraft();
    updateScroll();
    status.textContent = message || (options.respond ? 'Ready' : 'Local checker');
  }
  function stop() {
    stream.cancel();
    pending.remove();
    ready('Stopped', true);
    emit({ status: 'stopped' });
  }
  function content(draft) {
    return [draft.text, ...draft.files.map((f) => f.name)].filter(Boolean).join(' · ');
  }
  function submit(draft = form.read()) {
    const text = draft.text;
    if (busy || (!text && !draft.files.length)) return;
    const message = { role: 'user', content: content(draft) };
    if (draft !== last) {
      if (!retry.hidden) log.lastElementChild?.remove();
      bubble('user', message.content);
      form.clear();
    }
    last = draft;
    busy = true;
    if (workspace) workspace.actions.inert = true;
    form.busy(true);
    retry.hidden = empty.hidden = true;
    title.textContent = active.title || 'Conversation';
    latest.hidden = true;
    pending = bubble('assistant', '…');
    reveal(pending);
    status.textContent = 'Waiting for reply';
    const messages = [...active.history, message].map((item) => ({ ...item }));
    const current = pending;
    emit({ ...draft, status: 'sent' });
    if (closed || !busy || current !== pending) return;
    let source,
      local = false;
    stream.start(
      (signal) => {
        const input = tagged({ ...draft, messages, signal });
        if (workspace) {
          source = workspace.context();
          const result = request(host, 'agentrequest', { ...input, context: source }, (data) => {
            local = true;
            return options.respond(data);
          });
          form.box.querySelector('.source-label').textContent = local ? 'Local rules' : 'Connected';
          return result;
        }
        return options.respond ? options.respond(input) : request(host, 'agentrequest', input, example);
      },
      (value) => {
        const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 24;
        pending.textContent = value;
        if (follow) log.scrollTop = log.scrollHeight;
        updateScroll();
        status.textContent = 'Replying';
      },
      (value) => {
        active.history.push(message, { role: 'assistant', content: value });
        const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 24;
        workspace?.answer(value, text, local ? source : null, pending);
        if (follow) log.scrollTop = log.scrollHeight;
        ready('Reply complete');
        emit({ text, status: 'complete', reply: value });
      },
      (error) => {
        pending.remove();
        ready(draft.files.length && !options.respond ? error.message : 'Reply failed', true);
        emit({ text, status: 'failed' });
      },
    );
  }
  options.readThreads?.(() =>
    threads.map((t) => ({
      messages: t.history.map((m) => ({ ...m })),
      text: t === active ? form.input.value : t.draft.text,
    })),
  );
  options.bindThreads?.((i) => {
    if (threads[i]) switchTo(threads[i]);
  });
  host.replaceChildren(
    ...(threads.length > 1 && !options.bindThreads ? [tabs] : []),
    header,
    thread,
    ...(workspace ? [workspace.actions] : []),
    form.file,
    form.files,
    form.box,
    ...(workspace ? [workspace.editor] : []),
  );
  showHistory();
  form.box.onkeydown = (e) => {
    if (e.key === 'Escape' && busy && !e.target.closest('.agent-menu')) stop();
  };
  return { destroy: dispose };
}
