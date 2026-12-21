// Each downloaded component has its own module graph. Scope shared state to
// the actual board so two copies of a page can run side by side.
export function boardSession(host, scene, onClose, initial) {
  const board = (host.getRootNode().host || host).closest(
    `[data-feature="${scene}"],.board[data-workflow="${scene}"]`,
  );
  if (!board) return null;
  const key = Symbol.for('xpui.board.' + scene);
  const session = board[key] ??= { data: initial(board), views: new Set() };
  const { data, views } = session;
  return {
    data,
    watch(render) {
      views.add(render);
      onClose(() => {
        views.delete(render);
        if (!views.size) delete board[key];
      });
      render();
    },
    update() {
      views.forEach(render => render());
    },
  };
}

export function accessSession(host, onClose) {
  return boardSession(host, 'access', onClose, () => ({
    pending: null,
    members: [
      { name:'Mina', team:'Press', role:0 },
      { name:'Jae', team:'Studio', role:1 },
      { name:'Noa', team:'Design', role:1 },
    ],
  }));
}

// Keep typed requests in this tab and in explicit downloads, never in a shared URL.
export function feedbackSnapshot(board) {
  const data = board?.[Symbol.for('xpui.board.roadmap')]?.data;
  if (!data) return;
  return JSON.stringify({
    requests: data.requests,
    picks: data.picks.map(item => data.requests.indexOf(item)),
    due: data.due,
    deadlines: data.deadlines,
    source: data.source,
  });
}

export const requestLimit = 100;

export function loadRequests({ data, update }, origin, items) {
  const initial = data.restoring.delete(origin);
  if (!items && (initial || data.source?.origin !== origin)) return;
  const key = JSON.stringify(items);
  if (items && data.source?.key === key) return;
  data.source = items ? { origin, key } : null;
  data.requests = items || data.sample.slice();
  data.picks = [];
  update();
}

export function releaseSession(host, onClose) {
  return boardSession(host, 'roadmap', onClose, board => {
    const saved = board.dataset.feedback ? JSON.parse(board.dataset.feedback) : {};
    const sample = [
      {name:'Preview a print on my wall', votes:43, days:4},
      {name:'Compare paper finishes', votes:38, days:2},
      {name:'Save a proof as a PDF', votes:21, days:1},
      {name:'Share a private collection', votes:16, days:3},
    ];
    const requests = saved.requests ?? sample.slice();
    return {
      query: '', requests, sample,
      deadlines: saved.deadlines, source: saved.source,
      // A saved element mounts once before it receives its local JSON.
      restoring: new Set(saved.requests ? [saved.source?.origin, 'project-timeline'] : []),
      picks: (saved.picks || []).map(index => requests[index]).filter(Boolean),
      due: saved.due || [2, 7, 10],
    };
  });
}
