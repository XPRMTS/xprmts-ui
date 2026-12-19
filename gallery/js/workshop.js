import { gesture } from './gesture.js';
import { inspect } from './inspect.js';
// Small layout primitives shared by the gallery and the portable examples.
import { h, still, T, run, clamp } from '../pieces/core.js';
import { key, mark, press, choices } from './specimen.js';
import {
  row,
  pile,
  panel,
  state,
  code,
  head,
  hint,
  reveal,
  icons,
  stack,
  drawing,
  photo,
  stepper,
  rail,
  aim,
  watchInk,
  plate,
  noise,
  motion,
} from './studio.js';

export const div = (cls, ...kids) => h('div', { class: cls }, ...kids);
export const line = (...kids) => div('st-row', kids);
export const grid = (...kids) => div('st-grid', kids);
export const label = (text) => h('strong', { class: 'ws-title' }, text);
export const stat = (text) => h('strong', { class: 'st-stat' }, text);
export const badge = (text) => h('span', { class: 'ws-badge' }, text);
export const tile = (text, decorative = false) =>
  h('span', { class: 'ws-tile', 'aria-hidden': decorative || null }, text);
export const heading = (name, tag) => row(label(name), code(tag));
export const dot = (i = 0) => h('span', { class: 'ws-dot', style: '--i:' + i, 'aria-hidden': true });
export const printFrame = (pic, ...kids) => div('st-cut ws-cover', photo(pic), kids);
export function tabbed(title, labels, start, change) {
  const group = choices(title, labels, (i) => {
    group.show(i);
    change(i);
  });
  group.show(start);
  return group.row;
}
export function meter(value) {
  const bar = div('ws-meter', h('i'));
  bar.set = (v) => (bar.firstChild.style.width = clamp(v, 0, 100) + '%');
  bar.set(value);
  return bar;
}
export function dial(percent, caption) {
  const ring = div(
    'ws-dial',
    drawing(
      caption,
      '<g fill="none" stroke-width="20" transform="rotate(-90 150 150)"><circle cx="150" cy="150" r="128" stroke="var(--edge)"/><circle cx="150" cy="150" r="128" stroke="currentColor" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100"/></g>',
      300,
    ),
    pile(stat(''), hint(caption)),
  );
  ring.set = (p, v) => {
    ring.querySelector('circle:last-child').style.strokeDashoffset = 100 - clamp(p, 0, 100);
    ring.querySelector('strong').textContent = v ?? Math.round(p) + '%';
  };
  ring.set(percent);
  return ring;
}
// Hover previews are transient. Only a click or key changes the saved selection.
export function inspector(title, names, initial, renderKey, renderPanel, emit, layout = 'rows') {
  let selected = initial,
    shown = initial;
  const panels = names.map((_, i) => renderPanel(i));
  const result = div('ws-result', panels);
  const announce = h('span', { class: 'ec-sr', role: 'status' });
  const buttons = names.map((name, i) => {
    const content = renderKey(i);
    const b = key(null, content, () => select(i), 'ws-pick');
    if (layout === 'claims') b.setAttribute('aria-description', name);
    b.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') preview(i);
    };
    b.onkeydown = (e) => {
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!delta) return;
      e.preventDefault();
      const j = (i + delta + names.length) % names.length;
      buttons[j].focus();
      select(j);
    };
    return b;
  });
  const group = h(
    'div',
    { class: 'ws-picks ws-' + layout, role: 'group', 'aria-label': title },
    buttons,
    announce,
  );
  function preview(i) {
    if (shown === i) return;
    shown = i;
    paint();
    reveal(panels[i]);
  }
  function paint() {
    panels.forEach((p, j) => p.setAttribute('aria-hidden', String(shown !== j)));
    buttons.forEach((b, j) => {
      press(b, selected === j);
      b.toggleAttribute('data-preview', shown === j);
    });
  }
  function select(i) {
    selected = i;
    if (shown === i) paint();
    else preview(i);
    announce.textContent = panels[i].innerText;
    emit({ index: i, selection: names[i] });
  }
  group.onpointerleave = group.onpointercancel = () => preview(selected);
  paint();
  return { group, result, select };
}

export function recordKey(icon, name, note) {
  return [tile(mark(icon)), stack(name, note), mark(icons.check)];
}
export function toggles(names, notes, values, change) {
  const flags = [...values];
  return pile(
    names.map((text, i) => {
      const b = key(
        null,
        [stack(text, notes[i]), h('i', { class: 'ws-toggle' })],
        () => {
          flags[i] = !flags[i];
          press(b, flags[i]);
          change(i, flags[i], flags);
        },
        'st-wide ws-flag',
      );
      press(b, !!flags[i]);
      return b;
    }),
  );
}
export function bars(values, active = -1, read) {
  const nodes = values.map(() => h('i'));
  const chart = div('ws-bars', nodes);
  let current = values,
    control;
  chart.set = (series, point = -1) => {
    current = series;
    const max = Math.max(...series, 1);
    nodes.forEach((b, i) => {
      b.style.height = Math.max(2, (series[i] / max) * 100) + '%';
      b.classList.toggle('lit', point < 0 || i === point);
    });
    control?.draw();
  };
  chart.set(values, active);
  // Audio meters use the same bars but have no selectable samples.
  if (read) {
    control = inspect(chart, {
      count: values.length,
      label: read.label,
      start: Math.max(0, active),
      describe: (i) => read.text(i, current[i]),
      paint(i, active, pin) {
        chart.style.setProperty('--point', (100 * (i + 0.5)) / nodes.length + '%');
        nodes.forEach((node, j) => {
          node.classList.toggle('picked', active && j === i);
          node.classList.toggle('held', j === pin);
        });
        read.preview?.(i, current[i], active);
      },
      commit: (i, pinned) => read.change({ index: i, value: current[i], pinned }),
    });
    chart.control = control;
  }
  return chart;
}

export function plot(series, caption, range = 0, read) {
  const known = series.filter(Number.isFinite);
  const w = 288,
    base = 142,
    low = Math.min(...known) - range,
    span = Math.max(...known) - low + range || 1;
  const points = series.map((v, i) => [6 + (i * w) / (series.length - 1), base - (125 * (v - low)) / span]);
  function trace(offset = 0, list = points) {
    return list
      .map(([x, y], i) => {
        const [prev, top] = list[i - 1] || [x, y],
          m = (prev + x) / 2;
        return i
          ? 'C' + m + ' ' + (top + offset) + ' ' + m + ' ' + (y + offset) + ' ' + x + ' ' + (y + offset)
          : 'M' + x + ' ' + (y + offset);
      })
      .join(' ');
  }
  const runs = [];
  points.forEach((point, i) => {
    if (!Number.isFinite(series[i])) return;
    if (!Number.isFinite(series[i - 1])) runs.push([]);
    runs.at(-1).push(point);
  });
  const line = runs.map((run) => trace(0, run)).join(' ');
  const delta = (125 * range) / span;
  const band = runs
    .map((run) =>
      range
        ? trace(-delta, run) + ' ' + trace(delta, run.slice().reverse()).replace('M', 'L') + 'Z'
        : trace(0, run) + ' L' + run.at(-1)[0] + ' 150H' + run[0][0] + 'Z',
    )
    .join(' ');
  const isolated = runs
    .filter((run) => run.length === 1)
    .map(([[x, y]]) => '<circle cx="' + x + '" cy="' + y + '" r="3" fill="currentColor"/>')
    .join('');
  const chart = drawing(
    caption,
    isolated +
      '<path d="' +
      band +
      '" fill="currentColor" opacity=".14"/><path d="' +
      line +
      '" fill="none" stroke="currentColor" stroke-width="2.5"/><g class="ws-hair"><path d="M0 6V150" stroke="currentColor" stroke-dasharray="3 3"/></g><circle class="ws-fixed" r="7" fill="none" stroke="var(--main)" stroke-width="2"/><circle class="ws-focus" r="5" fill="currentColor" stroke="var(--surface)" stroke-width="2"/>',
    156,
  );
  const dot = chart.querySelector('.ws-focus'),
    hair = chart.querySelector('.ws-hair'),
    fixed = chart.querySelector('.ws-fixed');
  const move = (node, [x, y]) => (node.style.transform = 'translate(' + x + 'px,' + y + 'px)');
  chart.control = inspect(chart, {
    label: caption,
    count: series.length,
    start: read.start ?? series.length - 1,
    pick: (x) => Math.round(((x * 300 - 6) * (series.length - 1)) / w),
    describe: (i) => read.text(i, series[i]),
    paint(i, active, pin) {
      const [x, y] = points[i];
      chart.style.setProperty('--point', x / 3 + '%');
      chart.style.setProperty('--tip-top', y < 72 ? 'calc(100% - 31px)' : '4px');
      dot.style.opacity = Number.isFinite(series[i]) ? 1 : 0;
      move(dot, [x, y]);
      move(hair, [x, 0]);
      fixed.style.opacity = pin !== null && Number.isFinite(series[pin]) ? 1 : 0;
      if (pin !== null) move(fixed, points[pin]);
      read.preview?.(i, series[i], active);
    },
    commit: (i, pinned) => read.change({ index: i, value: series[i], pinned }),
  });
  return chart;
}

// A local day index for examples that share a seven-day planning strip.
export function steps(labels, initial, change) {
  const buttons = labels.map((label, i) =>
    key(
      label,
      label,
      () => {
        show(i);
        change(i);
      },
      'ws-step',
    ),
  );
  function show(i) {
    buttons.forEach((b, j) => press(b, i === j));
  }
  show(initial);
  return div('ws-steps', buttons);
}

export function mapPins(canvas, places, start, change, preview) {
  let saved = start;
  const pins = places.map(([name, x, y], i) => {
    const pin = key(
      name,
      h('i'),
      () => {
        saved = i;
        show(i);
        change(i);
      },
      'ws-pin',
    );
    if (preview) {
      pin.onpointerenter = (e) => {
        if (e.pointerType !== 'touch') preview(i);
      };
      pin.onpointerleave = () => preview(saved);
      pin.onfocus = () => preview(i);
      pin.onblur = () => preview(saved);
    }
    pin.style.left = x + '%';
    pin.style.top = y + '%';
    return pin;
  });
  function show(i) {
    pins.forEach((p, j) => press(p, i === j));
  }
  show(start);
  return div('ws-map', canvas, pins);
}

// A self-contained, seekable short for the chapter and playback controls.
// Rendering a frame by time also lets a paused visitor scrub without a decoder.
export function player(host, onClose, initial, change) {
  let palette;
  const stage = plate('Orbital study'),
    { el, ctx } = stage;
  const caption = state(''),
    time = code(''),
    names = ['Drift', 'Orbit', 'Rings'];
  let t = initial * 4,
    playing = false,
    last = -1;
  const seek = rail('Playhead', t * 10, 120, (v) => jump(v / 10));
  const surface = div('ws-film', el, caption);
  const track = row(seek, time);
  function paint() {
    const chapter = Math.min(2, Math.floor(t / 4));
    if (chapter !== last) {
      last = chapter;
      caption.textContent = names[chapter];
      change(chapter);
    }
    const angle = (t * Math.PI) / 6;
    ctx.fillStyle = '#090912';
    ctx.fillRect(0, 0, 380, 228);
    ctx.save();
    ctx.translate(190, 108);
    ctx.rotate(angle * 0.6);
    for (let i = 0; i < 52; i++) {
      const f = (i * Math.PI) / 26;
      const wave = Math.sin(f + angle);
      const hue = palette.hue + 32 * wave;
      const light = 68 + 14 * Math.cos(2 * f - angle);
      ctx.strokeStyle = 'hsl(' + hue + ' ' + palette.saturation + '% ' + light + '% / .74)';
      ctx.beginPath();
      ctx.ellipse(
        Math.cos(f + angle) * 45,
        Math.sin(f) * 46,
        51,
        10 + 29 * Math.abs(Math.sin(f + t)),
        angle + f * 0.5,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.restore();
    seek.value = Math.round(t * 10);
    time.textContent = '0:' + String(Math.floor(t)).padStart(2, '0') + ' / 0:12';
  }
  function jump(v) {
    t = v;
    paint();
  }
  let dead = false,
    queued = false;
  onClose(() => {
    dead = true;
    playing = false;
  });
  function tick(dt) {
    if (!playing || dead) {
      queued = false;
      return false;
    }
    t = Math.min(12, t + dt);
    paint();
    if (t === 12) {
      playing = false;
      change(last, true);
    }
  }
  function set(value) {
    if (value && !queued) {
      queued = true;
      run(tick);
    }
  }
  onClose(
    watchInk(host, (value) => {
      const ready = !!palette;
      palette = value;
      if (ready) paint();
    }),
  );
  return {
    surface,
    track,
    jump,
    paint,
    play(value) {
      if (value && t === 12) t = 0;
      playing = value;
      set(value);
    },
  };
}

// Captured drags and keyboard taps share the same release path.
export function slide(node, axis, paint, release, origin = false) {
  let start = null,
    moved = false;
  node.style.touchAction = axis === 'y' ? 'pan-x' : 'pan-y';
  node.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId, intent: gesture(e) };
    moved = false;
    node.setPointerCapture(e.pointerId);
  });
  node.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const delta = axis === 'y' ? e.clientY - start.y : e.clientX - start.x;
    if (!start.intent.move(e) || (!moved && Math.abs(delta) < 4)) return;
    const r = node.getBoundingClientRect();
    moved = true;
    paint(origin ? (e.clientX - r.left) / r.width : delta / (axis === 'y' ? r.height : r.width));
  });
  const end = (e) => {
    if (!start || e.pointerId !== start.id) return;
    const { intent } = start;
    start = null;
    if (moved) release(e.type !== 'pointerup');
    else if (e.pointerType === 'touch') moved = !intent.tap;
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
  node.addEventListener('lostpointercapture', end);
  node.addEventListener(
    'click',
    (e) => {
      if (moved && e.detail) {
        e.stopImmediatePropagation();
        moved = false;
      }
    },
    true,
  );
}

export const pigments = ['Theme', 'Iris', 'Ember', 'Sea'];

export function cursor(
  host,
  index,
  modes,
  onClose,
  emit,
  name,
  draw,
  { animated = false, adaptive = false } = {},
) {
  let elapsed = 0;
  const board = plate(name),
    { ctx, el } = board;
  const tip = code(''),
    center = key(
      'Center effect',
      [mark('M5 12a7 7 0 1 1 14 0 7 7 0 0 1-14 0ZM12 2v5m0 10v5M2 12h5m10 0h5'), 'Center'],
      () => move(190, 114),
      'ws-center',
    );
  let tab, controls;
  const position = document.createTextNode('');
  tip.append(position);
  const inks = [null, '#ac92ff', '#ff945f', '#65e1db'];
  // Match the screen while stirring. Restore the supersampled still without emitting a second move.
  const density = adaptive ? Math.min(2, Math.ceil((window.devicePixelRatio || 1) * 4) / 4) : 2;
  let settle;
  if (density < 2) onClose(() => clearTimeout(settle));
  const move = aim(
    board,
    name,
    onClose,
    (x, y, send, moving) => {
      if (density < 2) {
        const scale = moving ? density : 2;
        if (el.width !== 380 * scale) {
          el.width = 380 * scale;
          el.height = 228 * scale;
          ctx.scale(scale, scale);
        }
        clearTimeout(settle);
        if (moving) settle = setTimeout(() => move(undefined, undefined, false), 140);
      }
      ctx.save();
      ctx.clearRect(0, 0, 380, 228);
      ctx.fillStyle = '#0e0e16';
      ctx.fillRect(0, 0, 380, 228);
      draw(ctx, x, y, index, inks[index], elapsed);
      ctx.restore();
      const text = Math.round(x / 3.8) + '% × ' + Math.round(y / 2.28) + '%';
      if (position.data !== text) position.data = text;
      if (send) emit({ x, y, style: modes[index] });
    },
    190,
    114,
    modes === pigments,
  );
  if (modes === pigments) {
    const swatches = modes.map((name, i) => {
      const chip = key(
        name,
        h('i', { 'aria-hidden': true }),
        () => {
          index = i;
          swatches.forEach((b, j) => press(b, j === i));
          move();
        },
        'ink-chip',
      );
      chip.title = name;
      if (i) chip.style.setProperty('--pigment', inks[i]);
      press(chip, i === index);
      return chip;
    });
    const palette = div('pigments', swatches);
    palette.setAttribute('role', 'group');
    palette.setAttribute('aria-label', 'Ink color');
    tab = row(palette, center);
    controls = tip;
    tip.classList.add('ec-sr');
  } else {
    tab = tabbed('Style', modes, index, (i) => {
      index = i;
      move();
    });
    controls = div('ws-coordinates', hint('Drag or tap'), tip, center);
  }
  host.replaceChildren(el, tab, controls);
  if (modes === pigments) {
    onClose(
      watchInk(host, ({ ink }) => {
        inks[0] = ink;
        if (!index) move(undefined, undefined, false);
      }),
    );
  }
  if (modes !== pigments || index) move(190, 114, false);
  const play =
    animated &&
    motion(el, onClose, (dt) => {
      elapsed += dt;
      move(undefined, undefined, false);
    });
  return { el, tab, controls, center, tip, move, play, refresh: () => move(undefined, undefined, false) };
}

// A thumb can be pressed to jump or dragged to seek. Keep the track still
// so the coordinate system doesn't drift while the follower is catching up.
export function ticker(host, onClose, emit, index, modes, spring, title) {
  const reader = code(''),
    thumb = div('orb'),
    track = key('Move', thumb, () => go(spring.to > 0.5 ? 0.13 : 0.87), 'ws-track');
  const control = rail('Position', 50, 100, (v) => go(v / 100));
  let running = false,
    dead = false;
  function paint() {
    thumb.style.left = 'calc(40px + (100% - 80px) * ' + spring.x + ')';
    reader.textContent = Math.round(spring.to * 100) + '%';
  }
  function go(x) {
    spring.to = clamp(x, 0, 1);
    control.value = Math.round(spring.to * 100);
    paint();
    emit({ position: spring.to });
    if (!running) {
      running = true;
      run((dt) => {
        if (dead) return false;
        running = spring.step(dt);
        paint();
        return running;
      });
    }
  }
  slide(track, 'x', go, () => {}, true);
  host.replaceChildren(row(labelFor(), reader), track, control);
  function labelFor() {
    return stack(title, modes[index]);
  }
  paint();
  onClose(() => (dead = true));
}

// Native scrolling keeps touch inertia and page keys. The arrows use the same stops.
export function scrollBox(host, labels, index, panes, emit, depth = false, captionFor = (i) => labels[i]) {
  const viewport = div('ws-scroll', panes),
    caption = state(captionFor(index));
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', 'Scroll through sections');
  function sync() {
    const offset = viewport.scrollTop / Math.max(1, viewport.clientHeight);
    if (depth) panes.forEach((pane, i) => pane.style.setProperty('--offset', clamp(offset - i, -1, 1)));
    index = Math.min(labels.length - 1, Math.max(0, Math.round(offset)));
    const text = captionFor(index);
    if (caption.textContent !== text) caption.textContent = text;
  }
  const controls = stepper(caption, 'Previous section', 'Next section', (d) => {
    index = (index + d + labels.length) % labels.length;
    viewport.scrollTo({ top: index * viewport.clientHeight, behavior: still.matches ? 'instant' : 'smooth' });
    emit({ section: labels[index] });
  });
  viewport.addEventListener('scroll', sync, { passive: true });
  host.replaceChildren(viewport, controls);
  viewport.scrollTop = index * viewport.clientHeight;
  if (!viewport.clientHeight)
    requestAnimationFrame(() => {
      if (viewport.isConnected) {
        viewport.scrollTop = index * viewport.clientHeight;
        sync();
      }
    });
  else sync();
}

// Read each local study once. Reuse the pixel buffers throughout a scrub.
export function swatch(host, pictures, index, onClose, emit, title, process) {
  const w = 440,
    hgt = 536,
    el = h('canvas', { class: 'ws-print', width: w, height: hgt, role: 'img', 'aria-label': title });
  const ctx = el.getContext('2d', { willReadFrequently: true });
  const output = ctx.createImageData(w, hgt),
    value = code(''),
    name = label(title);
  const slider = rail(title, [30, 55, 83][index], 100, (v) => paint(v, true));
  let source,
    next,
    dead = false,
    frame = 0;
  const pair = pictures.slice(0, 2).map((p) => photo(p));
  function pixels(img) {
    const scale = Math.max(w / img.naturalWidth, hgt / img.naturalHeight);
    const a = img.naturalWidth * scale,
      b = img.naturalHeight * scale;
    ctx.drawImage(img, (w - a) / 2, (hgt - b) / 2, a, b);
    return ctx.getImageData(0, 0, w, hgt).data;
  }
  function paint(v, send) {
    value.textContent = v + '%';
    slider.value = v;
    if (send) emit({ value: v });
    if (!source || dead) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      process(source, next, output.data, w, hgt, v / 100);
      ctx.putImageData(output, 0, 0);
    });
  }
  slide(
    el,
    'x',
    (p) => paint(Math.round(100 * clamp(p, 0, 1)), true),
    () => {},
    true,
  );
  host.replaceChildren(el, row(name, value), slider);
  paint(+slider.value, false);
  Promise.all(pair.map((img) => img.decode()))
    .then(() => {
      if (dead) return;
      source = pixels(pair[0]);
      next = pixels(pair[1]);
      paint(+slider.value, false);
    })
    .catch(() => {
      if (!dead) name.textContent = 'Image unavailable';
    });
  onClose(() => {
    dead = true;
    cancelAnimationFrame(frame);
  });
  return { el, slider, name, value, paint, refresh: () => paint(+slider.value, true) };
}

// Link the visible paths to the same keyboard controls, without changing
// the selected route or firing an event until the visitor commits.
export function paths(chart, selector, tabs, start, show) {
  let saved = start,
    over;
  const marks = [...chart.querySelectorAll(selector)];
  const buttons = [...tabs.querySelectorAll('button')];
  function preview(i) {
    if (over === i) return;
    over = i;
    marks.forEach((el, j) => el.classList.toggle('ws-traced', j === i));
    show(i ?? saved, false);
  }
  marks.forEach((path, i) => {
    path.classList.add('ws-route');
    path.onpointerenter = (e) => {
      if (e.pointerType !== 'touch') preview(i);
    };
    path.onpointerleave = () => preview(null);
    path.onclick = () => buttons[i].click();
    buttons[i].addEventListener('click', () => {
      saved = i;
    });
  });
}
