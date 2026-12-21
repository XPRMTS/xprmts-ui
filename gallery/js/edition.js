// A board can contain one of each part. The elements also ship as separate bundles.
const key = Symbol.for('xpui.printEdition');
export function edition(host, onClose, field, render) {
  const owner = host.getRootNode().host || host;
  const board = owner.closest('[data-edition]');
  if (!board) return;
  const state = board[key] ??= { views: new Set() };
  function notify() {
    for (const view of state.views) view(state);
  }
  if (render) {
    state.views.add(render);
    render(state);
  }
  onClose(() => {
    state.views.delete(render);
    if (field && state[field]?.owner === owner) {
      delete state[field];
      notify();
    }
    if (!state.views.size && !state.art && !state.run) delete board[key];
  });
  return value => {
    state[field] = { owner, ...value };
    notify();
  };
}

export function runLabel(run) {
  const count = run?.copies ?? 25;
  return count + (count === 1 ? ' print' : ' prints') + (run ? ' · ' + run.stock : '');
}
