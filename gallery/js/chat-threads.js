export function threadError(data) {
  if (!Array.isArray(data?.threads) || !data.threads.length) return 'Add at least one thread.';
  const ids = new Set();
  for (const thread of data.threads) {
    if (typeof thread?.id !== 'string' || !thread.id.trim() || ids.has(thread.id))
      return 'Use a unique id for each thread.';
    ids.add(thread.id);
    if (typeof thread.title !== 'string' || !thread.title.trim()) return 'Give each thread a title.';
    if (thread.text !== undefined && typeof thread.text !== 'string') return 'Use a string for the draft.';
    if (
      thread.messages !== undefined &&
      (!Array.isArray(thread.messages) ||
        thread.messages.some(
          (m) => !['user', 'assistant'].includes(m?.role) || typeof m.content !== 'string',
        ))
    ) {
      return 'Give each message a user or assistant role and a text value in content.';
    }
  }
  return '';
}

export const support = {
  threads: [
    {
      id: 'print',
      title: 'Edition',
      text: 'How many copies are there?',
      reply: 'This edition has 25 numbered prints. The number is on the back of each print.',
    },
    {
      id: 'ship',
      title: 'Delivery',
      text: 'Where is my print?',
      reply:
        'The carrier scanned your print in Brooklyn this morning. The next stop is the sorting office in Queens.',
    },
  ],
};

export function sampleResponder(threads) {
  return async function* respond({ threadId, signal }) {
    const thread = threads.find((t) => t.id === threadId);
    for (const word of thread.reply.match(/\S+\s*/g)) {
      await new Promise((resolve) => setTimeout(resolve, 110));
      if (signal.aborted) return;
      yield word;
    }
  };
}

export function chatScript({ threads } = support) {
  const data = JSON.stringify(threads, null, 2).replaceAll('<', '\\u003c');
  return `<script type="module">
await customElements.whenDefined('xpui-chat')
const chat = document.getElementById('chat')
const threads = ${data}
chat.configure({
  threads,
  async *respond({threadId, signal}) {
    const thread = threads.find(t => t.id === threadId)
    for (const word of thread.reply.match(/\\S+\\s*/g)) {
      await new Promise(resolve => setTimeout(resolve, 110))
      if (signal.aborted) return
      yield word
    }
  }
})
chat.addEventListener('chatchange', ({detail}) => {
  console.log(detail.threadId, detail.status)
})
</script>`;
}
