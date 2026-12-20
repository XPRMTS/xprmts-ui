import { eventName, project, restorePreferences } from './contract.mjs';

function connect() {
  const widget = document.querySelector('main > section > :first-child');
  const status = document.querySelector('[role=status]');
  const save = document.querySelector('button');
  const staged = document.querySelector('#staged');
  const saved = document.querySelector('#saved');
  const controller = new AbortController();
  let version,
    pending,
    busy = false;
  const paint = () => {
    save.disabled = busy || (version !== undefined && !pending);
    save.textContent = busy ? 'Working…' : version === undefined ? 'Retry loading' : 'Save locally';
    staged.textContent = pending
      ? JSON.stringify(pending.value, null, 2)
      : version
        ? 'Make another change above.'
        : 'Try the component above.';
  };
  const stage = (e) => {
    if (widget.localName === 'xpui-permission-notice' && e.detail?.allowed === null && e.detail.choice === null) {
      pending = null;
      status.textContent = 'Choose whether to allow access.';
      paint();
      return;
    }
    try {
      pending = { id: crypto.randomUUID(), value: project(e.detail) };
      status.textContent = 'Review before saving.';
    } catch {
      pending = null;
      status.textContent = 'Unexpected event. Nothing staged.';
    }
    paint();
  };
  async function sync() {
    if (busy) return;
    busy = true;
    paint();
    const sent = version === undefined ? null : pending;
    try {
      const response = await fetch('/records', {
        ...(sent && {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...sent, version }),
        }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
      });
      if (response.status === 507) {
        status.textContent = 'History full. Archive records.json and reload.';
        return;
      }
      if (!response.ok && response.status !== 409) throw Error();
      const rows = await response.json();
      if (controller.signal.aborted) return;
      if (restorePreferences && version === undefined && rows.length && !pending) {
        const preferences = project(rows.at(-1).value);
        widget.configure({ preferences });
      }
      version = rows.length;
      widget.inert = false;
      saved.textContent = version ? JSON.stringify(rows.at(-1).value, null, 2) : 'No records yet.';
      if (response.status === 409) {
        status.textContent = 'Another tab saved first. Review both records before saving again.';
        if (pending === sent) pending.id = crypto.randomUUID();
      } else {
        if (pending === sent) pending = null;
        status.textContent = pending
          ? 'Review before saving.'
          : sent
            ? 'Saved locally. ' + version + ' recorded.'
            : 'Local history loaded.';
      }
    } catch {
      status.textContent = 'Cannot reach local storage. Check the server and retry.';
    } finally {
      busy = false;
      paint();
    }
  }
  widget.inert = restorePreferences;
  widget.addEventListener(eventName, stage, { signal: controller.signal });
  save.addEventListener('click', sync, { signal: controller.signal });
  sync();
  return () => controller.abort();
}
let close = connect();
window.addEventListener('pagehide', () => close());
window.addEventListener('pageshow', (event) => {
  if (event.persisted) close = connect();
});
