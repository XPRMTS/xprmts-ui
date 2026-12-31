import { gesture } from '../gesture.js';
import { icon } from '../icons.js';
import { counts } from './counts.js';
import { previewField } from '../preview-field.js';
import { seriesData, ranks, squares, percent, sum, runway } from './model.js';
import { views, canvas } from './views.js';

// Delay touch inspection until a tap lands or a horizontal drag starts.
// Keep free mouse inspection and pen capture independent of page scrolling.
function track(node, update, hover, capture = true) {
  let contact;
  node.onpointerdown = (e) => {
    if (!e.isPrimary || e.button) return;
    if (capture) node.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') contact = { id: e.pointerId, intent: gesture(e) };
    else update(e);
  };
  node.onpointermove = (e) => {
    if (e.pointerType === 'touch') {
      if (contact?.id === e.pointerId && contact.intent.move(e)) update(e);
    } else if (
      node.hasPointerCapture(e.pointerId) ||
      e.buttons ||
      (e.pointerType === 'mouse' && hover.matches)
    )
      update(e);
  };
  node.onpointerup =
    node.onpointercancel =
    node.onlostpointercapture =
      (e) => {
        if (contact?.id !== e.pointerId) return;
        const { tap } = contact.intent;
        contact = null;
        if (tap && e.type === 'pointerup') update(e);
      };
}

let serial = 0;
export function mountChart(host, kind, data) {
  if (!Object.hasOwn(views, kind)) throw new TypeError('Unknown chart');
  const config = views[kind];
  const readingLine = kind === 'chart-reading-line';
  const waterfall = kind === 'step-by-step-total';
  const previewOnHover = readingLine || kind === 'tiny-trend-line';
  const model = seriesData(data, readingLine, waterfall);
  let previewIndex;
  const { unit, count, labels } = model;
  const uid = 'ec-' + ++serial;
  const node = (tag, cls, text = '') => {
    const n = document.createElement(tag);
    n.className = 'ec-' + cls;
    n.textContent = text;
    return n;
  };
  const root = node('section', 'view');
  root.dataset.chart = kind;
  const header = node('div', 'header');
  const title = node('span', 'title', data.title || config.title);
  const numbers = counts();
  const value = node('strong', 'value');
  const detail = node('span', 'detail');
  const headline = node(config.reveal ? 'button' : 'div', 'headline');
  headline.append(value, node('span', 'unit', unit));
  header.append(title, detail);
  const plot = node('div', 'plot');
  const chart = canvas(uid);
  plot.append(chart);
  const foot = node('div', 'controls');
  const period = node('span', 'period');
  const button = (label, delta) => {
    const b = node('button', 'step');
    b.innerHTML = delta < 0 ? icon.back : icon.go;
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.onclick = () => select(i + delta);
    return b;
  };
  const previous = button('Previous period', -1);
  const next = button('Next period', 1);
  const rail = node('div', 'rail');
  const hover = matchMedia('(any-hover: hover)');
  const ticks = model.totals.map((v) => {
    const tick = node('span', 'tick');
    tick.style.setProperty('--amount', Math.abs(v) / Math.max(model.peak, ...model.totals.map(Math.abs)));
    tick.setAttribute('aria-hidden', 'true');
    rail.append(tick);
    return tick;
  });
  rail.setAttribute('role', 'slider');
  rail.setAttribute('aria-label', 'Compare periods');
  rail.tabIndex = 0;
  foot.append(previous, period, rail, next);
  root.setAttribute('aria-label', title.textContent + ' in ' + unit);
  root.append(header, headline, plot);
  const first = node('span', 'first'),
    last = node('span', 'last');
  if (!config.discrete && !config.multiples) {
    const axis = node('div', 'axis');
    axis.append(first, last);
    root.append(axis);
  }
  if (config.reveal) {
    const axis = root.querySelector('.ec-axis');
    const hint = node('span', 'hint');
    plot.id = uid;
    headline.type = 'button';
    headline.append(hint);
    headline.setAttribute('aria-controls', uid);
    function expand(open) {
      plot.hidden = axis.hidden = !open;
      headline.setAttribute('aria-expanded', String(open));
      hint.textContent = open ? 'Hide chart' : 'Show chart';
    }
    expand(false);
    headline.onclick = () => expand(plot.hidden);
  }
  if (config.short) chart.setAttribute('viewBox', '0 0 336 68');
  const live = node('span', 'sr');
  live.setAttribute('role', 'status');
  const controls = node('div', 'options');
  const hidden = new Set();
  let i,
    start = 0,
    end = count - 1,
    pie = false;
  const items = [];
  const tip = node('div', 'tip');
  tip.setAttribute('aria-hidden', 'true');
  // Keep the readout away from the pointer and the data it describes.
  let scene,
    active = null;
  const seriesName = node('span', 'series-name');
  const quantity = node('span', 'quantity');
  const delta = node('span', 'delta');
  if (config.inspect || waterfall) {
    root.classList.add('ec-inspect');
    if (model.peak > 999 || unit.length > 8) root.classList.add('ec-wide-count');
    tip.append(seriesName, quantity, delta);
    headline.append(tip);
  } else plot.append(tip);
  function comparison(j) {
    if (waterfall) {
      const row = model.columns[i],
        before = sum(row.slice(0, j));
      return [before, before + row[j]].map((n) => n.toLocaleString('en')).join(' → ');
    }
    if (kind === 'folded-line-chart') {
      const step = Math.ceil(Math.max(1, ...model.columns.flat()) / 3);
      const v = model.columns[i][j];
      return Math.floor(v / step) + ' × ' + step + ' + ' + (v % step) + ' = ' + v;
    }
    if (!i) return labels[i];
    const diff = model.columns[i][j] - model.columns[i - 1][j];
    const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
    return sign + Math.abs(diff).toLocaleString('en-US') + ' vs ' + labels[i - 1];
  }
  function inspect(j) {
    if (j === null) {
      tip.classList.remove('shown');
      return;
    }
    const { name, values } = model.series[j];
    if (seriesName.textContent !== name) seriesName.textContent = name;
    const amount = values[i].toLocaleString('en-US');
    numbers.set(quantity, waterfall ? (values[i] > 0 ? '+' : '') + amount : amount + ' ' + unit);
    numbers.set(delta, comparison(j));
    tip.classList.add('shown');
  }
  const ringLayout = ['goal-rings', 'radial-chart', 'pie-and-donut-chart', 'ring-chart-by-level'].includes(
    kind,
  );
  if (ringLayout) {
    root.classList.add('ec-round');
    chart.setAttribute('viewBox', '84 0 168 168');
  }
  // Show the reading inside the unused center. The legend provides keyboard access.
  const goal = kind === 'goal-rings';
  const concentric = goal || kind === 'radial-chart';
  // Four levels leave too little open space for type. Keep the pointer tooltip there.
  const useCenter = concentric && model.series.length < 4 && (goal || model.peak < 10000);
  const reading = node('span', 'reading');
  const size = node('span', 'size');
  if (concentric) {
    plot.classList.add('ec-concentric');
    if (useCenter) {
      tip.classList.add('ec-center');
      tip.append(reading, size);
    }
    plot.onclick = (e) => {
      const group = e.target.closest('g[data-series]');
      if (group) pin(Number(group.dataset.series));
    };
  }
  function centerText(j) {
    const n = model.columns[i][j];
    if (!goal) return n.toLocaleString('en-US');
    const pct = (100 * n) / target;
    if (pct > 999) return '>999%';
    if (n && pct < 1) return '<1%';
    return (n < target ? Math.min(99, Math.round(pct)) : Math.round(pct)) + '%';
  }
  let pinned = null,
    dismiss;
  const motion = matchMedia('(prefers-reduced-motion:no-preference)');
  function pick(j) {
    if (hidden.has(j)) j = null;
    if (active !== j) {
      active = j;
      if (j === null) delete root.dataset.highlight;
      else root.dataset.highlight = String(j);
      scene?.focus?.(j);
      if (scene) inspect(j);
    }
    if (j === null) {
      if (concentric) tip.classList.remove('shown');
      return;
    }
    if (useCenter) {
      const text = centerText(j);
      const name = model.series[j].name;
      numbers.set(reading, text);
      if (size.textContent !== name) size.textContent = name;
      tip.classList.toggle('compact', text.length > 4);
      tip.classList.add('shown');
    }
  }
  function pin(j) {
    pinned = pinned === j ? null : j;
    for (const it of items) it.item.setAttribute('aria-pressed', String(it.j === pinned));
    pick(pinned);
    if (kind === 'tree-map') render();
  }
  if (waterfall) {
    plot.tabIndex = -1;
    plot.onclick = (event) => {
      const step = event.target.closest('[data-step],.ec-slice');
      const key = step?.dataset.step ?? step?.parentNode.dataset.series;
      plot.focus({ preventScroll: true });
      if (key !== undefined) pin(Number(key));
      else if (pinned !== null) pin(pinned);
    };
  }
  if (kind === 'tree-map') {
    plot.tabIndex = -1;
    plot.onclick = (event) => {
      const tile = event.target.closest('[data-series]');
      if (!tile) return;
      plot.focus({ preventScroll: true });
      if (pinned === null) pin(Number(tile.dataset.series));
      else select(Number(tile.dataset.week), { tracking: true });
    };
  }
  if (config.legend) {
    const filter = config.legend === 'filter';
    model.series.forEach(({ name }, j) => {
      if (config.legend === 'pair' && j > 1) return;
      const item = node('button', 'item');
      controls.append(item);
      item.type = 'button';
      item.onclick = () => {
        if (!filter) return pin(j);
        if (hidden.has(j)) hidden.delete(j);
        else if (hidden.size < model.series.length - 1) hidden.add(j);
        else return;
        pick(null);
        render();
      };
      const marker = node('span', 'swatch');
      marker.dataset.index = j;
      marker.setAttribute('aria-hidden', 'true');
      const label = node('span', 'label', name);
      const number = node('span', 'amount');
      if (config.legend === 'pair') label.textContent = (j ? '↑ ' : '→ ') + name;
      item.append(marker, label, number);
      if (config.legend === 'trends') {
        const ns = 'http://www.w3.org/2000/svg';
        const mini = document.createElementNS(ns, 'svg');
        mini.setAttribute('viewBox', '0 0 120 32');
        mini.setAttribute('aria-hidden', 'true');
        const path = document.createElementNS(ns, 'polyline');
        const dot = document.createElementNS(ns, 'circle');
        const values = model.series[j].values,
          peak = Math.max(...values, 1);
        const coords = values.map((v, k) => [4 + (k * 112) / (count - 1), 28 - (24 * v) / peak]);
        path.setAttribute('points', coords.join(' '));
        mini.append(path, dot);
        item.insertBefore(mini, number);
        item.move = (k) => {
          dot.setAttribute('cx', coords[k][0]);
          dot.setAttribute('cy', coords[k][1]);
        };
        const move = (event) => {
          const box = mini.getBoundingClientRect();
          const at = Math.round(((((event.clientX - box.left) / box.width) * 120 - 4) * (count - 1)) / 112);
          select(at, { preview: event.type === 'pointermove' && !event.buttons });
        };
        track(mini, move, hover, false);
        mini.onpointerleave = () => {
          if (previewIndex !== undefined) select(previewIndex);
        };
      }
      item.dataset.series = j;
      item.setAttribute(
        'aria-description',
        filter ? 'Show or hide this series' : 'Keep this series highlighted',
      );
      if (!filter) item.setAttribute('aria-pressed', 'false');
      item.onpointerenter = (e) => {
        if (hover.matches && e.pointerType === 'mouse') pick(j);
      };
      item.onpointerleave = () => pick(pinned);
      item.onfocus = () => {
        if (item.matches(':focus-visible')) pick(j);
      };
      item.onblur = () => pick(pinned);
      items.push({ item, number, j });
    });
    controls.dataset.kind = config.legend;
    if (ringLayout) {
      const group = node('div', 'round-body');
      group.append(plot, controls);
      root.append(group);
    } else root.append(controls);
  }
  const note = node('span', 'note');
  if (config.note) root.append(note);
  let target, editor;
  if (config.target) {
    target = data.target ?? config.defaultTarget;
    const max = 1e12;
    if (!Number.isSafeInteger(target) || target < 1 || target > max) throw new TypeError('Invalid target');
    editor = previewField({
      kind: 'number',
      label: config.target,
      value: String(target),
      missing: 'Enter a quantity.',
      wrong: 'Use a whole number from 1 to 1 trillion.',
    });
    editor.root.classList.add('ec-target');
    const { input, api } = editor;
    // A native number input does not expose the selection to the moving edge.
    input.classList.add('ec-quantity');
    input.inputMode = 'numeric';
    input.enterKeyHint = 'done';
    input.pattern = '0*([1-9][0-9]{0,11}|1000000000000)';
    input.setAttribute('role', 'spinbutton');
    input.setAttribute('aria-valuemin', '1');
    input.setAttribute('aria-valuemax', String(max));
    input.setAttribute('aria-valuenow', String(target));
    input.oninput = () => {
      if (!input.validity.valid) return;
      target = Number(input.value);
      input.setAttribute('aria-valuenow', String(target));
      render();
    };
    const restore = () => {
      input.value = String(target);
      api.setWrong();
      api.measure();
    };
    input.onblur = restore;
    input.onkeydown = (e) => {
      if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        restore();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (api.check()) input.blur();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        input.value = String(Math.min(max, Math.max(1, target + (e.key === 'ArrowUp' ? 1 : -1))));
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    root.append(editor.root);
  }
  let shape;
  if (config.pie) {
    shape = node('button', 'shape');
    shape.type = 'button';
    shape.onclick = () => {
      pie = !pie;
      render();
    };
    header.replaceChild(shape, detail);
  }
  if (config.window) {
    const ranges = node('div', 'ranges');
    const fields = ['First week', 'Last week'].map((name, k) => {
      const label = node('label', 'bound', name);
      const field = node('input', 'range');
      field.type = 'range';
      field.min = 1;
      field.max = count;
      field.value = k ? count : 1;
      field.oninput = () => {
        if (k) end = Math.max(start + 1, Number(field.value) - 1);
        else start = Math.min(end - 1, Number(field.value) - 1);
        updateBounds();
        i = Math.max(start, Math.min(end, i));
        render();
      };
      label.append(field);
      ranges.append(label);
      return field;
    });
    function updateBounds() {
      fields[0].max = end;
      fields[1].min = start + 2;
      fields.forEach((el, j) => {
        el.value = (j ? end : start) + 1;
        el.setAttribute('aria-valuetext', labels[Number(el.value) - 1]);
      });
    }
    updateBounds();
    root.append(ranges);
  }
  let timer,
    play,
    paused = false;
  function stop() {
    clearTimeout(timer);
    timer = undefined;
    if (play) play.textContent = paused ? 'Resume' : 'Replay';
  }
  if (config.play) {
    play = node('button', 'play', 'Replay');
    play.type = 'button';
    header.append(play);
    const advance = () => {
      if (!root.isConnected || document.hidden) return stop();
      select(i + 1, { auto: true });
      if (i < end) timer = setTimeout(advance, 800);
      else stop();
    };
    play.onclick = () => {
      if (timer !== undefined) {
        paused = true;
        stop();
        return;
      }
      if (!paused) select(start);
      paused = false;
      play.textContent = 'Pause';
      timer = setTimeout(advance, 800);
    };
  }
  root.append(foot, live);
  function duration() {
    const time = getComputedStyle(root).getPropertyValue('--xpui-time-quick').trim();
    if (!Number.isFinite(parseFloat(time))) return 320;
    return parseFloat(time) * (time.endsWith('ms') ? 1 : 1000);
  }
  // Start at the on-screen length, including after an interrupted scrub.
  function previousLengths() {
    const selector =
      config.legend === 'sorted'
        ? 'rect[data-series]:not([fill="var(--ec-rule)"])'
        : kind === 'goal-rings' || kind === 'radial-chart' || kind === 'gauge'
          ? '[stroke-dasharray]:not([data-track])'
          : null;
    if (!selector || !motion.matches || !root.isConnected) return;
    const property = config.legend === 'sorted' ? 'width' : 'strokeDasharray';
    const timing = {
      duration: duration(),
      easing: getComputedStyle(root).getPropertyValue('--xpui-ease-out').trim() || 'cubic-bezier(.2,.8,.2,1)',
    };
    const key = (el) => el.closest('[data-series]')?.dataset.series;
    const before = new Map(
      [...chart.querySelectorAll(selector)].map((el) => [key(el), getComputedStyle(el)[property]]),
    );
    return () => {
      for (const el of chart.querySelectorAll(selector)) {
        const from = before.get(key(el));
        if (!from) continue;
        const to = getComputedStyle(el)[property];
        if (from === to) continue;
        el.animate([{ [property]: from }, { [property]: to }], timing);
        const cap = el.parentNode.querySelector('[data-end]');
        if (cap) {
          cap.animate([{ rotate: parseFloat(from) * 3.6 + 'deg' }, { rotate: cap.style.rotate }], timing);
          // Keep both ends round until the arc closes.
          if (parseFloat(to) === 100) cap.parentNode.animate({ opacity: [1, 1] }, timing);
        }
        if (kind === 'gauge') {
          const delta = (parseFloat(from) - parseFloat(to)) * 1.8;
          chart
            .querySelector('[data-needle]')
            .animate([{ rotate: delta + 'deg' }, { rotate: '0deg' }], timing);
        }
      }
    };
  }
  let previousReading;
  function render() {
    const update = previousLengths();
    const row = model.columns[i];
    const values = row.filter((_, j) => !hidden.has(j));
    const order = ranks(row),
      tiles = squares(row);
    const total = sum(values);
    const missing = model.series.filter((s) => s.values[i] === null).map((s) => s.name);
    if (!scene) chart.replaceChildren();
    if (config.legend === 'goal')
      root.style.setProperty('--goal-width', String(target).length * 8 + 36 + 'px');
    const state = { ...model, i, start, end, hidden, pie, uid, target, pinned };
    let caption;
    if (config.inspect || waterfall) {
      scene ??= config.draw(chart, state);
      scene.move(i);
      caption = scene.caption;
      inspect(active);
    } else caption = config.draw(chart, state);
    if (!shape) numbers.set(detail, caption);
    update?.();
    if (config.note) numbers.set(note, config.note(state));
    if (shape) shape.textContent = pie ? 'Show donut' : 'Show pie';
    numbers.set(period, labels[i]);
    rail.setAttribute('aria-valuemin', start + 1);
    rail.setAttribute('aria-valuemax', end + 1);
    rail.setAttribute('aria-valuenow', i + 1);
    rail.setAttribute(
      'aria-valuetext',
      labels[i] + ', ' + total + ' ' + unit + (missing.length ? ', missing ' + missing.join(', ') : ''),
    );
    ticks.forEach((tick, k) => {
      tick.hidden = k < start || k > end;
      tick.classList.toggle('current', k === i);
      tick.classList.toggle('near', Math.abs(k - i) === 1);
    });
    first.textContent = labels[start];
    last.textContent = labels[end];
    const formatted = total.toLocaleString('en-US');
    numbers.set(value, formatted);
    previous.setAttribute('aria-disabled', String(i === start));
    next.setAttribute('aria-disabled', String(i === end));
    for (const { item, number, j } of items) {
      const v = row[j];
      item.move?.(i);
      let amount;
      switch (config.legend) {
        case 'goal':
          amount = v + ' / ' + target;
          break;
        case 'level':
          amount = v + ' / ' + sum(model.series[j].values);
          break;
        case 'percent':
        case 'pattern':
          amount = percent(v, total);
          break;
        case 'tiles':
          amount = total ? tiles[j] + '%' : 'N/A';
          break;
        case 'rank':
          amount = '#' + order[j];
          break;
        case 'comparison':
          amount = (model.columns[i - 1]?.[j] ?? 'N/A') + ' → ' + v;
          break;
        case 'slope':
          amount = model.columns[0][j] + ' → ' + v;
          break;
        case 'filter':
          item.setAttribute('aria-pressed', String(!hidden.has(j)));
          item.setAttribute('aria-disabled', String(!hidden.has(j) && values.length === 1));
          amount = hidden.has(j) ? 'Off' : v;
          break;
        default:
          amount = v === null ? 'Missing' : v;
      }
      numbers.set(number, amount);
      if (config.legend === 'shape')
        item.setAttribute(
          'aria-description',
          ['Circle', 'Square', 'Triangle', 'Diamond'][j] + '. Keep this series highlighted.',
        );
      if (scene) item.setAttribute('aria-description', comparison(j) + '. Keep this series highlighted.');
      if (goal)
        item.setAttribute('aria-description', centerText(j) + ' of goal. Keep this size highlighted.');
    }
    if (concentric) pick(pinned);
    if (config.legend === 'sorted')
      for (const it of [...items].sort((a, b) => row[b.j] - row[a.j])) controls.append(it.item);
    const text = [
      labels[i],
      formatted + ' ' + unit,
      caption,
      ...(config.note ? [numbers.text(note)] : []),
      ...items.map(({ j, number }) => model.series[j].name + ' ' + numbers.text(number)),
    ].join(', ');
    if (config.discrete) {
      plot.setAttribute('role', 'img');
      plot.setAttribute('aria-label', text);
    } else {
      plot.setAttribute('aria-valuemin', start + 1);
      plot.setAttribute('aria-valuemax', end + 1);
      plot.setAttribute('aria-valuenow', i + 1);
      plot.setAttribute('aria-valuetext', text);
    }
    live.textContent = [plot, rail].includes(root.getRootNode().activeElement) ? '' : text;
    if (previewIndex !== undefined) return;
    const changed = previousReading && (previousReading.index !== i || previousReading.total !== total);
    previousReading = { index: i, label: labels[i], total, unit, ...(missing.length ? { missing } : {}) };
    if (changed)
      host.dispatchEvent(new CustomEvent('periodchange', { bubbles: true, detail: { ...previousReading } }));
  }
  function select(index, { auto = false, tracking = false, preview = false } = {}) {
    const committing = previewIndex !== undefined && !preview;
    if (preview) previewIndex ??= i;
    else previewIndex = undefined;
    if (!auto && play) {
      paused = false;
      stop();
    }
    if (!tracking && !(scene && controls.querySelector(':focus-visible'))) clearRead();
    const target = Math.max(start, Math.min(end, index));
    if (target === i && !committing) return;
    i = target;
    render();
  }
  root.onkeydown = (e) => {
    if (e.key === 'Escape') {
      if (pinned !== null) pin(pinned);
      clearRead();
    }
    if (e.target.matches('input') || e.metaKey || e.altKey || e.ctrlKey) return;
    const at = {
      ArrowLeft: i - 1,
      ArrowDown: i - 1,
      ArrowRight: i + 1,
      ArrowUp: i + 1,
      Home: start,
      End: end,
    }[e.key];
    if (typeof at === 'number') {
      e.preventDefault();
      select(at);
    }
  };
  if (!config.discrete) {
    plot.tabIndex = 0;
    plot.setAttribute('role', 'slider');
    plot.setAttribute('aria-label', 'Period');
    function point(e) {
      const r = chart.getBoundingClientRect();
      let px = ((e.clientX - r.left) / r.width) * 336,
        span = 336;
      if (config.multiples) {
        span /= model.series.length;
        px = Math.min(335.999, Math.max(0, px)) % span;
      }
      const pos = (px - 8) / (span - 16);
      select(start + (config.cells ? Math.floor(pos * count) : Math.round(pos * (end - start))), {
        tracking: true,
        preview: previewOnHover && e.type === 'pointermove' && !plot.hasPointerCapture(e.pointerId),
      });
    }
    if (previewOnHover)
      plot.addEventListener('pointerleave', () => {
        if (previewIndex !== undefined) select(previewIndex);
      });
    track(
      plot,
      (e) => {
        point(e);
        read(e);
      },
      hover,
    );
  } else {
    track(plot, read, hover, false);
  }
  function scrub(e) {
    const r = rail.getBoundingClientRect();
    select(start + Math.floor(((e.clientX - r.left) / r.width) * (end - start + 1)));
  }
  track(rail, scrub, hover);
  let grabbed = null;
  function read(e) {
    // Pointer capture keeps a drag alive across boundaries. Hit-test the drawing
    // again to read the mark under the finger after a period change.
    const hit =
      !scene || plot.hasPointerCapture(e.pointerId)
        ? plot.getRootNode().elementFromPoint(e.clientX, e.clientY)
        : e.target;
    clearTimeout(dismiss);
    const mark = chart.contains(hit)
      ? (hit.closest('[data-series],[data-week],[data-light]')?.dataset ?? {})
      : {};
    const r = plot.getBoundingClientRect();
    const fraction = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const yRatio = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    let j = mark.series === undefined ? null : Number(mark.series);
    let k = mark.week === undefined ? i : Number(mark.week);
    if (kind === 'scatter-chart' || kind === 'dot-swarm') {
      const x = fraction * 336,
        y = yRatio * 168;
      let nearest = Infinity;
      for (const point of chart.querySelectorAll('[data-week]')) {
        const d = (point.cx.baseVal.value - x) ** 2 + (point.cy.baseVal.value - y) ** 2;
        if (d < nearest) {
          nearest = d;
          k = Number(point.dataset.week);
        }
      }
      select(k, { tracking: true });
    }
    if (config.multiples) j = Math.min(model.series.length - 1, Math.floor(fraction * model.series.length));
    if (config.legend === 'rows')
      j = Math.min(
        model.series.length - 1,
        Math.max(0, Math.floor(((yRatio * 168 - 12) * model.series.length) / 144)),
      );
    // Stay on the last band through a hairline seam or a zero-width sample.
    if (waterfall) {
      const step = hit?.closest('[data-step]')?.dataset.step;
      pick(step === undefined ? (j ?? pinned) : Number(step));
      return;
    }
    if (scene) {
      if (e.type === 'pointerdown' || (e.pointerType === 'touch' && grabbed === null)) grabbed = j;
      pick(pinned ?? grabbed ?? j ?? active);
      return;
    }
    pick(j ?? pinned);
    if (useCenter) return;
    const total = sum(model.columns[k].filter((_, j) => !hidden.has(j)));
    const amount = j === null ? total : model.columns[k][j];
    const name = j === null ? '' : model.series[j].name + ' · ';
    let text =
      name + labels[k] + ' · ' + (amount === null ? 'Missing' : amount.toLocaleString('en-US') + ' ' + unit);
    if (kind === 'ridge-chart') {
      const peak = Math.max(1, ...model.columns.flat());
      const bucket = Math.max(0, Math.min(7, Math.floor((fraction * 336 - 8) / 40)));
      const index = Math.max(
        0,
        Math.min(model.series.length - 1, Math.floor(((yRatio * 168 - 18) * model.series.length) / 132)),
      );
      const { name, values } = model.series[index];
      const low = Math.ceil((bucket * peak) / 8),
        high = bucket === 7 ? peak : Math.ceil(((bucket + 1) * peak) / 8) - 1;
      const n = values.filter((v) => v >= low && v <= high).length;
      pick(index);
      text =
        name +
        ' · ' +
        (high < low ? 'No counts' : low + (low === high ? '' : '–' + high) + ' ' + unit) +
        ' · ' +
        n +
        (n === 1 ? ' period' : ' periods');
    } else if (kind === 'usage-forecast') {
      const { rate, weeks } = runway(model.totals, i, target);
      const horizon = weeks === null ? 3 : Math.min(12, weeks);
      const pos = Math.round(Math.min(1, Math.max(0, (fraction * 336 - 8) / 320)) * (i + horizon));
      const used = sum(model.totals.slice(0, Math.min(i, pos) + 1));
      text =
        pos > i
          ? '+' + (pos - i) + ' wk · ≈' + Math.round(used + (pos - i) * rate) + ' used'
          : labels[pos] + ' · ' + used + ' used';
    } else if (kind === 'gauge') {
      const angle = Math.atan2(Math.max(0, 146 - yRatio * 168), 168 - fraction * 336);
      text = Math.round((angle / Math.PI) * Math.max(...model.totals)) + ' on scale · ' + total + ' actual';
    } else if (mark.light !== undefined) {
      const step = Math.ceil(model.peak / 80);
      const upto = (Number(mark.light) + 1) * step;
      text =
        (step === 1 ? '#' + upto : upto - step + 1 + '–' + upto) +
        ' · ' +
        Math.min(step, Math.max(0, total - upto + step)) +
        ' of ' +
        step +
        ' filled';
    } else if (kind === 'scatter-chart') {
      text =
        labels[k] +
        ' · ' +
        model.series
          .slice(0, 2)
          .map((s) => s.name + ' ' + s.values[k])
          .join(' · ');
    } else if (j !== null && ringLayout) {
      text =
        name +
        (kind === 'ring-chart-by-level' ? labels[k] + ' · ' : '') +
        amount +
        (config.target ? ' / ' + target : ' ' + unit);
    }
    tip.textContent = text;
    const x = Math.max(0, Math.min(e.clientX - r.left - tip.offsetWidth / 2, r.width - tip.offsetWidth));
    const y = e.clientY - r.top;
    const top = y < tip.offsetHeight + 12 ? y + 12 : y - tip.offsetHeight - 10;
    tip.style.translate = x + 'px ' + Math.max(0, Math.min(top, r.height - tip.offsetHeight)) + 'px';
    tip.classList.add('shown');
  }
  function clearRead() {
    grabbed = null;
    clearTimeout(dismiss);
    if (!scene) tip.classList.remove('shown');
    pick(pinned);
  }
  plot.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch') clearRead();
  });
  plot.addEventListener('pointercancel', clearRead);
  plot.addEventListener('pointerup', (e) => {
    grabbed = null;
    if (scene) {
      const r = plot.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) clearRead();
      return;
    }
    if (e.pointerType === 'touch' && !useCenter) dismiss = setTimeout(clearRead, 1600);
    else if (e.pointerType !== 'mouse') clearRead();
  });
  function leavePlot(e) {
    if (!plot.contains(e.target) && !(scene && controls.contains(e.target))) clearRead();
  }
  root.addEventListener('pointerdown', leavePlot, true);
  root.addEventListener('focusin', leavePlot, true);
  select(Math.floor((2 * count) / 3));
  host.replaceChildren(root);
  return {
    setPeriod: (index) => select(index),
    destroy: () => {
      stop();
      clearTimeout(dismiss);
      editor?.api.destroy();
      numbers.destroy();
      root.remove();
    },
  };
}
