// The same event bindings run in the print proofs and the copyable examples.
export const cues = {
  'click-sound': ['Click sound', 'click', 'Hear a short click with each copy', 'Add copy', '1 copy'],
  'notification-sound': [
    'Notification sound',
    'notification',
    'Hear a new proof comment arrive',
    'New comment',
    'No comments',
  ],
  'success-sound': [
    'Success sound',
    'success',
    'Hear a rising pair of notes when a proof saves',
    'Save proof',
    'Unsaved',
  ],
  'reward-sound': [
    'Reward sound',
    'reward',
    'Hear four notes when you finish a set',
    'Finish set',
    'First set ready',
  ],
  'drag-and-drop-sound': [
    'Drag and drop sound',
    'lift',
    'Hear a proof lift and land',
    'Move proof',
    'First in queue',
  ],
  'error-sound': ['Error sound', 'error', 'Hear a rejected file', 'Try upload', 'proof.txt'],
  'toggle-sound': ['Toggle sound', 'on', 'Compare the two sides of a switch', 'Print border', 'Border off'],
  'page-change-sound': [
    'Page change sound',
    'page',
    'Hear the page turn between prints',
    'Next print',
    'Page 1 of 3',
  ],
  'send-sound': ['Send sound', 'send', 'Hear a proof leave the outbox', 'Send proof', 'Ready to send'],
  'select-sound': [
    'Select sound',
    'small',
    'Hear a higher note for each print size',
    'Print size',
    'Small print',
  ],
  'typing-sound': [
    'Typing sound',
    'typing',
    'Hear the keys as you caption a print',
    'Print caption',
    'No caption',
  ],
  'warning-sound': [
    'Warning sound',
    'warning',
    'Hear when a print would use the last sheet',
    'Check stock',
    '1 sheet left',
  ],
  'delete-sound': ['Delete sound', 'delete', 'Hear a proof leave the queue', 'Remove proof', 'In queue'],
  'camera-sound': ['Camera sound', 'camera', 'Hear the shutter open and close', 'Take photo', 'In frame'],
  'paper-sounds': [
    'Paper sounds',
    'paper',
    'Hear the top print slide to the back',
    'Flip stack',
    'Print 1 of 3',
  ],
  'hold-sound': [
    'Hold sound',
    'hold',
    'Hold until the note resolves',
    'Hold to approve',
    'Awaiting approval',
  ],
};

export const holdTime = 720;
export function bindCue(control, id, player, show) {
  const [, cue, , label, initial] = cues[id];
  const events = new AbortController();
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: events.signal });
  const play = (text, name = cue, index = 0, event) => {
    show(text, index, name);
    player.play(name, event);
  };
  let n = 0,
    cancel = () => {};
  if (cue === 'typing') {
    listen(control, 'input', (e) => {
      if (e.isComposing) return;
      const length = Array.from(control.value).length;
      play(length === 1 ? '1 character' : length + ' characters', cue, 0, e);
    });
  } else if (cue === 'small') {
    listen(control, 'change', (e) => {
      const size = e.target.value;
      play(size + ' print', size.toLowerCase());
    });
  } else if (cue === 'hold') {
    let timer;
    function start(event) {
      if (timer) return;
      play('Hold to confirm', cue, 0, event);
      control.dataset.holding = '';
      timer = setTimeout(() => {
        timer = undefined;
        delete control.dataset.holding;
        show('Approved · ' + ++n, 0, cue);
      }, holdTime);
    }
    cancel = () => {
      if (!timer) return;
      clearTimeout(timer);
      timer = undefined;
      delete control.dataset.holding;
      player.stop();
      show('Released early', 0, cue);
    };
    listen(control, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      control.setPointerCapture(e.pointerId);
      start(e);
    });
    for (const type of ['lostpointercapture', 'pointerup', 'pointercancel', 'blur'])
      listen(control, type, cancel);
    for (const type of ['keydown', 'keyup'])
      listen(control, type, (e) => {
        if (e.key === 'Escape') return cancel();
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        if (!e.repeat) type === 'keydown' ? start() : cancel();
      });
    listen(control, 'contextmenu', (e) => e.preventDefault());
    listen(document, 'visibilitychange', () => {
      if (document.hidden) cancel();
    });
    listen(window, 'blur', cancel);
  } else if (cue === 'lift') {
    let held = false,
      startX;
    const lift = (event) => {
      held = true;
      control.setAttribute('aria-pressed', 'true');
      play('Proof lifted', cue, 0, event);
    };
    const release = (move) => {
      if (!held) return;
      held = false;
      control.style.removeProperty('--drag');
      control.setAttribute('aria-pressed', 'false');
      if (move) n = 1 - n;
      control.dataset.last = String(n);
      play(n ? 'Last in queue' : initial, 'drop');
    };
    cancel = () => release(false);
    listen(control, 'pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      control.setPointerCapture(e.pointerId);
      startX = e.clientX;
      lift(e);
    });
    listen(control, 'pointermove', (e) => {
      if (!held || !control.hasPointerCapture(e.pointerId)) return;
      const dx = Math.max(-1, Math.min(1, (e.clientX - startX) / control.clientWidth));
      control.style.setProperty('--drag', (n ? Math.min(0, dx) : Math.max(0, dx)) * 100 + '%');
    });
    listen(control, 'pointerup', (e) => {
      if (e.isPrimary)
        release(
          Math.abs(e.clientX - startX) < 6 || (e.clientX - startX) * (n ? -1 : 1) > control.clientWidth / 2,
        );
    });
    for (const type of ['pointercancel', 'lostpointercapture', 'blur']) listen(control, type, cancel);
    listen(control, 'click', (e) => {
      if (!e.detail) held ? release(true) : lift();
    });
    listen(control, 'keydown', (e) => {
      if (e.key === 'Escape') cancel();
    });
  } else {
    listen(control, 'click', () => {
      n++;
      switch (cue) {
        case 'click':
          return play(n + 1 + ' copies');
        case 'notification':
          return play(n === 1 ? '1 new comment' : n + ' new comments');
        case 'success':
          return play('Saved · v' + n);
        case 'reward':
          return play('Set ' + n + ' complete');
        case 'error':
          return play('Use a JPG or PNG');
        case 'on':
          control.setAttribute('aria-pressed', String(n % 2 === 1));
          return play(n % 2 ? 'Border on' : initial, n % 2 ? 'on' : 'off');
        case 'page':
        case 'paper':
          return play((cue === 'page' ? 'Page ' : 'Print ') + ((n % 3) + 1) + ' of 3', cue, n % 3);
        case 'send':
          return play('Sent · ' + n);
        case 'warning':
          return play('Last sheet needed');
        case 'delete':
          control.textContent = n % 2 ? 'Undo' : label;
          if (n % 2) return play('Removed');
          return show(initial, 0, cue);
        case 'camera':
          return play('Photo ' + n);
      }
    });
  }
  return () => {
    events.abort();
    cancel();
    player.stop();
  };
}
