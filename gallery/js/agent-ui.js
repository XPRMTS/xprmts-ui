// Host applications can answer requests with a string, a promise, or an async
// stream of text deltas. An unhandled request uses the offline example.
export function request(host, type, input, fallback) {
  let supplied = false,
    result;
  function respondWith(value) {
    if (supplied) throw Error('Request already handled');
    supplied = true;
    result = value;
  }
  host.dispatchEvent(
    new CustomEvent(type, { bubbles: true, composed: true, detail: { ...input, respondWith } }),
  );
  return supplied ? result : fallback(input);
}

// Replacing a request invalidates even a transport that ignores AbortSignal.
export function channel(onClose) {
  let active;
  function cancel() {
    active?.abort();
    active = null;
  }
  onClose(cancel);
  return {
    cancel,
    async start(send, receive, done, fail) {
      cancel();
      active = new AbortController();
      const { signal } = active;
      try {
        const result = await send(signal);
        if (signal.aborted) return;
        const parts = typeof result === 'string' ? [result] : result;
        let text = '';
        for await (const chunk of parts) {
          if (signal.aborted) return;
          if (typeof chunk !== 'string') throw TypeError('Expected a text delta');
          text += chunk;
          receive(text);
        }
        if (signal.aborted) return;
        if (!text.trim()) throw Error('Empty response');
        active = null;
        done(text);
      } catch (error) {
        if (signal.aborted) return;
        active = null;
        fail(error);
      }
    },
  };
}

export function submitOnEnter(field, submit) {
  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing || event.shiftKey) return;
    event.preventDefault();
    submit();
  });
}

// Arrow navigation follows only the visible entries after a filter changes.
export function navigate(items) {
  for (const item of items)
    item.addEventListener('keydown', (event) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const visible = items.filter((b) => !b.disabled && b.getClientRects().length);
      const next = visible[(visible.indexOf(item) + step + visible.length) % visible.length];
      next?.focus({ preventScroll: true });
      next?.click();
    });
}
