import { h } from '../../pieces/core.js';
import { studio, select, row, state, reveal } from '../studio.js';
import { key, mark, press } from '../specimen.js';
import { channel, request } from '../agent-ui.js';

export const id = 'chat-message',
  name = 'Chat message',
  about = 'Retry or rate a reply';
export const use =
  'Switch between assistant responses, request another version or rate the current one. The sample uses two prepared replies. Handle agentregenerate to stream a replacement.';
export const keys = [['Enter or Space', 'Switch versions, rate a reply or retry.']];
const modes = ['Assistant', 'User', 'Failed'];
export const settings = (t) => [
  select(t, 'mode', 'Message', 'assistant', modes, 'Choose the role or error state.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const message = document.querySelector('#chat-message');
message.addEventListener('agentregenerate', ({detail}) => {
  detail.respondWith(retryMessage(detail.id, {signal:detail.signal}));
});
message.addEventListener('chatmessagechange', e => {
  recordFeedback(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, onClose, dispose } = studio(host, id, 'chatmessagechange');
  const stream = channel(onClose);
  const user = options.mode === 'user';
  const sample = [
    'The image cache clears on every commit. Key it on the source images instead.',
    'Use a hash of the image files as the cache key. A CSS change can then reuse every unchanged image.',
  ];
  const versions = options.text ? [options.text] : sample.slice(0, 1);
  const votes = [];
  let index = 0,
    failed = options.mode === 'failed',
    busy = false;
  const message = h('div', { class: user ? 'agent-prompt' : 'agent-answer' });
  const stamp = state('');
  const toggle = key('Switch version', '', () => {
    index = (index + 1) % versions.length;
    paint();
  });
  const feedback = ['Helpful', 'Not helpful'].map((title, i) =>
    key(
      title,
      mark(i ? 'M6 14V3h12l3 3-3 8h-5l1 6-3 1-5-7M3 3v11' : 'M6 10v11h12l3-3-3-8h-5l1-6-3-1-5 7M3 10v11'),
      () => {
        votes[index] = votes[index] === title ? null : title;
        paint();
        emit({ id: options.id, version: index + 1, rating: votes[index] });
      },
    ),
  );
  const regenerate = key('Regenerate', '', () => {
    if (busy) {
      stream.cancel();
      busy = false;
      paint();
      return;
    }
    failed = false;
    busy = true;
    paint();
    stream.start(
      (signal) =>
        request(host, 'agentregenerate', { id: options.id, text: versions[index], signal }, () => {
          if (options.text) throw Error('No reply handler');
          return sample[versions.length % sample.length];
        }),
      (text) => (message.textContent = text),
      (text) => {
        const existing = versions.indexOf(text);
        index = existing < 0 ? versions.push(text) - 1 : existing;
        busy = false;
        paint();
        emit({ id: options.id, version: index + 1, text });
      },
      () => {
        busy = false;
        failed = true;
        paint();
      },
    );
  });
  function paint() {
    message.textContent = failed ? 'Couldn’t load the reply.' : busy ? '…' : versions[index];
    stamp.textContent = failed ? 'Failed' : busy ? 'Replying' : votes[index] || 'Complete';
    toggle.hidden = failed || busy || versions.length < 2;
    toggle.textContent = index + 1 + ' / ' + versions.length;
    const label = failed ? 'Retry' : busy ? 'Stop' : 'Regenerate';
    regenerate.textContent = label;
    regenerate.setAttribute('aria-label', label);
    feedback.forEach((button, i) => {
      button.hidden = busy || failed;
      press(button, votes[index] === ['Helpful', 'Not helpful'][i]);
    });
    reveal(message);
  }
  if (user) {
    message.textContent = options.text || 'Why does the image cache keep clearing?';
    host.replaceChildren(message, state('Sent'));
  } else {
    host.replaceChildren(
      row(h('strong', {}, 'Assistant'), stamp),
      message,
      h('div', { class: 'agent-actions' }, toggle, feedback, regenerate),
    );
    paint();
  }
  return { destroy: dispose };
}
