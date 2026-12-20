import {
  sum,
  ratio,
  percent,
  squares,
  average,
  ranks,
  bands,
  streamControls,
  fold,
  swarm,
  histogram,
  runway,
  rectangles,
} from './model.js';

// All drawings share a coordinate system. Text and controls stay in normal flow.
const W = 336,
  H = 168,
  top = 12,
  base = H - 12;
const ink = 'var(--ec-ink)',
  soft = 'var(--ec-rule)',
  accent = 'var(--ec-accent)';
const inks = [accent, ink, 'var(--ec-mid)', 'var(--ec-alt)'];
function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...children);
  return el;
}
const line = (x1, y1, x2, y2, stroke = soft, width = 1, extra = {}) =>
  svg('line', { x1, y1, x2, y2, stroke, 'stroke-width': width, ...extra });
const dot = (cx, cy, r, fill, extra = {}) => svg('circle', { cx, cy, r, fill, ...extra });
const area = (pts, fill, extra = {}) => svg('polygon', { points: pts.join(' '), fill, ...extra });
const path = (pts, stroke = accent, width = 3, extra = {}) =>
  svg('polyline', {
    points: pts.join(' '),
    fill: 'none',
    stroke,
    'stroke-width': width,
    'stroke-linejoin': 'round',
    ...extra,
  });
const x = (i, n) => 8 + (i * (W - 16)) / (n - 1);
const y = (v, peak) => base - ratio(v, peak) * (base - top);
const points = (values, peak) => values.map((v, i) => [x(i, values.length), y(v, peak)]);
const grid = (chart) => {
  for (let i = 0; i <= 4; i++) {
    const h = top + (i * (base - top)) / 4;
    chart.append(line(8, h, W - 8, h, soft, 1, i === 4 ? {} : { 'stroke-dasharray': '3 4' }));
  }
};
function cursor(chart, [cx, cy]) {
  chart.append(
    line(cx, top, cx, base, ink, 1.3),
    dot(cx, cy, 6, accent, { stroke: 'var(--ec-paper)', 'stroke-width': 3 }),
  );
}

export function canvas(uid) {
  return svg('svg', {
    id: uid + '-plot',
    viewBox: '0 0 ' + W + ' ' + H,
    'aria-hidden': 'true',
    focusable: 'false',
  });
}

const rect = (x, y, width, height, fill, extra = {}) => svg('rect', { x, y, width, height, fill, ...extra });
const highlight = (chart, i, n) =>
  chart.append(line(x(i, n), top, x(i, n), base, ink, 1.2, { 'stroke-dasharray': '3 3' }));
const peakOf = (columns) => Math.max(1, ...columns.flat());
function seriesMark(j, el) {
  el.dataset.series = j;
  return el;
}
function mark(j, [cx, cy], size) {
  return seriesMark(j, symbol(j, cx, cy, size));
}
function symbol(j, cx, cy, size) {
  const fill = inks[j];
  if (j === 0) return dot(cx, cy, size, fill);
  if (j === 1) return rect(cx - size, cy - size, size * 2, size * 2, fill);
  if (j === 2)
    return area(
      [
        [cx, cy - size * 1.35],
        [cx + size * 1.3, cy + size],
        [cx - size * 1.3, cy + size],
      ],
      fill,
    );
  return area(
    [
      [cx, cy - size * 1.4],
      [cx + size, cy],
      [cx, cy + size * 1.4],
      [cx - size, cy],
    ],
    fill,
  );
}
function trace(chart, values, peak, i) {
  const pts = points(values, peak);
  grid(chart);
  chart.append(path(pts));
  cursor(chart, pts[i]);
}
function surface(chart, { totals, peak, i, uid }) {
  const pts = points(totals, peak);
  grid(chart);
  chart.append(
    svg(
      'defs',
      {},
      svg(
        'linearGradient',
        { id: uid, x2: 0, y2: 1 },
        svg('stop', { offset: 0, 'stop-color': accent, 'stop-opacity': 0.58 }),
        svg('stop', { offset: 1, 'stop-color': accent, 'stop-opacity': 0.05 }),
      ),
    ),
  );
  chart.append(area([[8, base], ...pts, [W - 8, base]], 'url(#' + uid + ')'), path(pts));
  cursor(chart, pts[i]);
  return 'Peak ' + Math.max(...totals);
}
// Grouped columns retain their scale when a series is switched off.
function comparisonColumns(chart, { columns, series, i, count, hidden }) {
  const width = (W - 16) / count,
    visible = series.filter((_, j) => !hidden.has(j)).length;
  const peak = peakOf(columns),
    bar = (width * 0.82) / visible;
  grid(chart);
  columns.forEach((column, k) => {
    let slot = 0;
    column.forEach((value, j) => {
      if (hidden.has(j)) return;
      const left = 8 + k * width + width * 0.09 + slot++ * bar,
        cy = y(value, peak);
      chart.append(
        seriesMark(
          j,
          rect(left, cy, bar * 0.88, base - cy, inks[j], {
            rx: Math.min(bar * 0.24, 3),
            opacity: k === i ? 1 : 0.52,
            'data-week': k,
          }),
        ),
      );
    });
  });
}

// Encode identity by shape even when the chart has no color.
function observations(chart, { columns, series, i, count }) {
  const peak = peakOf(columns);
  grid(chart);
  chart.append(rect(x(i, count) - 8, top - 5, 16, base - top + 10, soft, { rx: 8 }));
  series.forEach(({ values }, j) => {
    points(values, peak).forEach(([cx, cy], k) => {
      const same = columns[k].flatMap((v, n) => (v === values[k] ? [n] : []));
      const spacing = Math.min(k === i ? 13 : 9, 280 / ((count - 1) * same.length));
      const shift = spacing * (same.indexOf(j) - (same.length - 1) / 2);
      const center = Math.max(
        8 + (spacing * (same.length - 1)) / 2,
        Math.min(W - 8 - (spacing * (same.length - 1)) / 2, cx),
      );
      const point = mark(
        j,
        [center + shift, cy],
        Math.min(k === i ? 5 : 3.7, same.length > 1 ? spacing * 0.38 : 80 / count),
      );
      point.setAttribute('data-week', k);
      point.setAttribute('stroke', 'var(--ec-paper)');
      point.setAttribute('stroke-width', '1');
      chart.append(point);
    });
  });
}
// A narrow alpha ramp on each radius follows the mathematical circle even at 1x.
// A slightly wider stroke puts the browser's tessellated edges outside the paint.
function roundInk(chart, r, width, color, cx = W / 2, cy = H / 2) {
  const inner = r - width / 2,
    outer = r + width / 2;
  const id = chart.id + '-edge-' + r + '-' + (inks.indexOf(color) + 1);
  const paint = { stroke: 'url(#' + id + ')', 'stroke-width': width + 1.5, 'data-band': width };
  if (chart.getElementById(id)) return paint;
  const gradient = svg('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx, cy, r: outer + 1 });
  const stop = (at, opacity) =>
    gradient.append(svg('stop', { offset: at / (outer + 1), 'stop-color': color, 'stop-opacity': opacity }));
  const edge = 0.4 / Math.max(1, window.devicePixelRatio);
  if (inner > 0) {
    stop(inner - edge, 0);
    stop(inner + edge, 1);
  }
  stop(outer - edge, 1);
  stop(outer + edge, 0);
  chart.append(gradient);
  return paint;
}
function ring(chart, r, start, amount, color, width, series, week) {
  if (amount <= 0) return;
  const arc = dot(W / 2, H / 2, r, 'none', {
    ...(week === undefined ? {} : { 'data-week': week }),
    ...(series === undefined ? {} : { 'data-series': series }),
    ...(color === soft ? { 'data-track': '' } : {}),
    ...roundInk(chart, r, width, color),
    pathLength: 100,
    'stroke-dasharray': amount * 100 + ' 100',
    transform: 'rotate(' + (start * 360 - 90) + ' 168 84)',
  });
  chart.append(arc);
  return arc;
}
function progressRing(chart, r, amount, width, j) {
  const track = ring(chart, r, 0, 1, soft, width);
  const group = seriesMark(j, svg('g', {}, track));
  const arc = ring(chart, r, 0, amount, inks[j], width);
  if (arc) {
    // Round ends use the nominal band width. Fade the entire group together.
    const cap = (angle) =>
      svg('path', {
        d: 'M168 ' + (84 - r) + 'h0',
        stroke: inks[j],
        'stroke-width': width,
        'stroke-linecap': 'round',
        style: 'transform-origin:168px 84px;rotate:' + angle + 'deg',
      });
    const end = cap(amount * 360);
    end.dataset.end = '';
    // At 100% the ends overlap and double-paint the edge at twelve o'clock.
    group.append(arc, svg('g', { 'data-caps': '', opacity: amount < 1 ? 1 : 0 }, cap(0), end));
  }
  chart.append(group);
}
// Draw the data once. The needle and its intersections never take a pointer hit.
function guide(chart, count, caption, points) {
  const layer = svg('g', { 'pointer-events': 'none', class: 'ec-guide' });
  const rule = line(0, top - 3, 0, base + 3, ink, 1, {
    'stroke-dasharray': '2 3',
    'stroke-linecap': 'round',
  });
  layer.append(line(0, top - 3, 0, base + 3, 'var(--ec-paper)', 2.5, { opacity: 0.7 }), rule);
  const marks = points.map((_, j) =>
    dot(0, 0, 3.5, ink, { 'data-point': j, stroke: 'var(--ec-paper)', 'stroke-width': 1.75 }),
  );
  layer.append(...marks);
  chart.append(layer);
  return {
    caption,
    move(i) {
      layer.setAttribute('transform', 'translate(' + x(i, count) + ' 0)');
      marks.forEach((mark, j) => {
        const cy = points[j][i];
        mark.setAttribute('cy', cy ?? 0);
        mark.setAttribute('visibility', cy === null ? 'hidden' : 'visible');
      });
    },
    focus(index) {
      marks.forEach((mark, j) => mark.classList.toggle('ec-active', index === j));
    },
  };
}

function breakdown(series, share = false) {
  const sizes = ['Small', 'Medium', 'Large'];
  const bySize = series.length === sizes.length && series.every(({ name }, i) => name === sizes[i]);
  if (share) return bySize ? 'Share by size' : 'Share by series';
  return bySize ? 'By size' : series.length + ' series';
}

function stack(chart, { columns, totals, count, uid, series }, patterned) {
  const points = [];
  const offsets = Array(count).fill(0);
  for (let j = 0; j < columns[0].length; j++) {
    const start = offsets.slice();
    const positions = (column) => column.map((v, k) => [x(k, count), y(v, 1)]);
    columns.forEach((c, k) => {
      offsets[k] += ratio(c[j], totals[k]);
    });
    points.push(columns.map((c, k) => (c[j] ? y((start[k] + offsets[k]) / 2, 1) : null)));
    let fill = inks[j];
    if (patterned) {
      const id = uid + '-' + j;
      const motif = [
        line(0, 0, 0, 8, ink, 4),
        dot(4, 4, 1.8, ink),
        line(4, 0, 4, 8, ink, 1.6),
        rect(1, 1, 4, 4, ink),
      ][j];
      chart.append(
        svg(
          'defs',
          {},
          svg(
            'pattern',
            {
              id,
              patternUnits: 'userSpaceOnUse',
              width: 8,
              height: 8,
              patternTransform: 'rotate(' + [40, 0, -40, 0][j] + ')',
            },
            motif,
          ),
        ),
      );
      fill = 'url(#' + id + ')';
    }
    chart.append(
      area([...positions(start), ...positions(offsets).reverse()], fill, {
        'data-series': j,
        stroke: 'var(--ec-paper)',
        'stroke-width': 1,
      }),
    );
  }
  return guide(chart, count, breakdown(series, !patterned), points);
}
const distribution = { legend: 'percent', discrete: true };
const comparison = { discrete: true, legend: 'comparison' };
const change = (totals, i) => {
  if (!i) return 'First period';
  const d = totals[i] - totals[i - 1];
  return (d > 0 ? '+' : '') + d + ' vs prior';
};

export const views = {
  'goal-rings': {
    title: 'Size goals',
    about: 'Check each size against a weekly target',
    discrete: true,
    legend: 'goal',
    use: 'Set a weekly goal. Point to a ring to see the percentage reached. Select it to follow that size across weeks.',
    target: 'Goal per size',
    defaultTarget: 20,
    draw(chart, { columns, i, target }) {
      columns[i].forEach((v, j) => {
        progressRing(chart, 69 - j * 16, Math.min(1, v / target), 12, j);
      });
      return columns[i].filter((v) => v >= target).length + ' of ' + columns[i].length + ' met';
    },
  },
  'bulb-chart': {
    title: 'Print counter',
    about: 'Count orders in rows of lights',
    discrete: true,
    use: 'Count the lights from the bottom left. A partial light shows a fraction of a unit when volumes are high.',
    draw(chart, { totals, i, peak, uid }) {
      const step = Math.ceil(peak / 80);
      const filled = totals[i] / step;
      for (let k = 0; k < 80; k++) {
        const cx = 16 + (k % 16) * 20.25,
          cy = 124 - 20 * Math.floor(k / 16);
        const f = filled - k;
        if (f > 0 && f < 1) {
          chart.append(
            svg(
              'defs',
              {},
              svg(
                'linearGradient',
                { id: uid },
                svg('stop', { offset: f, 'stop-color': accent }),
                svg('stop', { offset: f, 'stop-color': soft }),
              ),
            ),
          );
        }
        chart.append(
          dot(cx, cy, 7, f >= 1 ? accent : f <= 0 ? soft : 'url(#' + uid + ')', { 'data-light': k }),
        );
      }
      return '1 light = ' + step.toLocaleString('en-US');
    },
  },
  'dot-swarm': {
    title: 'Weekly spread',
    about: 'See how often weekly totals repeat',
    discrete: true,
    use: 'Each dot is one week. Higher totals sit farther right. The outline marks the selected week.',
    note: ({ unit, totals, i }) => {
      const n = totals.filter((v) => v === totals[i]).length;
      return (
        '0 → ' +
        Math.max(...totals) +
        ' ' +
        unit +
        ' · ' +
        n +
        (n === 1 ? ' period' : ' periods') +
        ' at ' +
        totals[i]
      );
    },
    draw(chart, { totals, i }) {
      const { points, radius } = swarm(totals);
      chart.append(line(14, base, 322, base));
      points.forEach((pt, k) =>
        chart.append(
          dot(...pt, radius, k === i ? accent : ink, { 'data-week': k, opacity: k === i ? 1 : 0.48 }),
        ),
      );
      chart.append(dot(...points[i], radius + 2, 'none', { stroke: accent, 'stroke-width': 2 }));
      return '0 to ' + Math.max(...totals);
    },
  },
  'ridge-chart': {
    title: 'Weekly frequency',
    about: 'Compare the usual volumes for each size',
    legend: 'value',
    discrete: true,
    use: 'Read low to high from left to right. Taller peaks mean more weeks at that volume. Dots mark the selected week.',
    note: ({ unit, columns, series, i }) => {
      const peak = peakOf(columns);
      const bin = (v) => Math.min(7, Math.floor((8 * v) / peak));
      return (
        '0 → ' +
        peak +
        ' ' +
        unit +
        ' · Periods in each selected band ' +
        series.map((s) => s.values.filter((v) => bin(v) === bin(s.values[i])).length).join(' / ')
      );
    },
    draw(chart, { series, columns, i }) {
      const peak = peakOf(columns),
        h = 132 / series.length;
      const counts = series.map((s) => histogram(s.values, peak));
      const max = peakOf(counts);
      counts.forEach((bins, j) => {
        const floor = 30 + (j + 1) * h - 12;
        const edge = [[8, floor], ...bins.map((n, k) => [28 + 40 * k, floor - (h * n) / max]), [328, floor]];
        chart.append(
          area(edge, inks[j], { opacity: 0.27, 'data-series': j }),
          seriesMark(j, path(edge, inks[j], 2)),
          line(8, floor, 328, floor, inks[j], 1),
          seriesMark(j, dot(8 + (320 * columns[i][j]) / peak, floor, 5, inks[j])),
        );
      });
      return '0 to ' + Math.max(...columns.flat());
    },
  },
  'ring-chart-by-level': {
    title: 'Sizes and weeks',
    about: 'Explore the weeks inside each size total',
    legend: 'level',
    discrete: true,
    use: 'The inner ring splits the whole run by size. The outer ring divides each size by week. Arrows highlight one week across all sizes.',
    draw(chart, { series, i, totals }) {
      const total = sum(totals);
      if (!total) {
        ring(chart, 42, 0, 1, soft, 24);
        ring(chart, 67, 0, 1, soft, 19);
        return 'No orders';
      }
      let offset = 0;
      series.forEach(({ values }, j) => {
        ring(chart, 42, offset / total, sum(values) / total, inks[j], 24, j);
        values.forEach((v, k) => {
          if (v) {
            const gap = Math.min((v / total) * 0.1, 0.0018);
            ring(chart, 67, offset / total + gap * 0.5, v / total - gap, inks[j], 19, j, k);
            if (k !== i) chart.lastChild.setAttribute('opacity', 0.24);
          }
          offset += v;
        });
      });
      return 'Run ' + total.toLocaleString('en-US');
    },
  },
  'usage-forecast': {
    title: 'Paper supply',
    about: 'Estimate when the paper stock will run out',
    discrete: true,
    target: 'Starting stock',
    defaultTarget: 600,
    use: 'The solid line tracks total use through the selected week. Dashes extend the recent three-week average toward the stock limit.',
    note({ totals, i, target }) {
      const { used, weeks } = runway(totals, i, target);
      const balance = target - used;
      return (
        used.toLocaleString('en-US') +
        ' used · ' +
        Math.abs(balance).toLocaleString('en-US') +
        (balance < 0 ? ' over limit' : ' remaining') +
        (weeks > 12 ? ' · Next 12 weeks shown' : '')
      );
    },
    draw(chart, { totals, i, target }) {
      const { used, rate, weeks } = runway(totals, i, target);
      const horizon = weeks === null ? 3 : Math.min(12, weeks);
      const n = i + 1 + horizon,
        peak = Math.max(target, used, rate * horizon + used);
      const pos = (k) => (n === 1 ? 8 : x(k, n));
      let cumulative = 0;
      const pts = totals.slice(0, i + 1).map((v, k) => [pos(k), y((cumulative += v), peak)]);
      grid(chart);
      chart.append(line(8, y(target, peak), 328, y(target, peak), ink, 2), path(pts));
      if (horizon)
        chart.append(
          line(...pts[i], 328, y(used + rate * horizon, peak), accent, 3, { 'stroke-dasharray': '6 5' }),
        );
      chart.append(dot(...pts[i], 5, accent));
      return weeks === null
        ? 'No recent use'
        : weeks === 0
          ? 'Stock used'
          : weeks + ' week' + (weeks === 1 ? '' : 's') + ' left';
    },
  },
  gauge: {
    title: 'Weekly volume',
    discrete: true,
    about: 'Compare a week with the busiest week',
    use: 'The dial starts at zero. The needle shows this week as a share of the highest weekly total.',
    draw(chart, { totals, i, peak }) {
      const ratio = totals[i] / peak;
      const point = (fraction, r) => [
        168 - r * Math.cos(fraction * Math.PI),
        146 - r * Math.sin(fraction * Math.PI),
      ];
      const arc = svg('path', {
        d: 'M40 146 A128 128 0 0 1 296 146',
        fill: 'none',
        ...roundInk(chart, 128, 20, soft, 168, 146),
        pathLength: 100,
      });
      chart.append(arc);
      if (ratio) {
        const active = arc.cloneNode();
        active.setAttribute('stroke', roundInk(chart, 128, 20, accent, 168, 146).stroke);
        active.setAttribute('stroke-dasharray', ratio * 100 + ' 100');
        chart.append(active);
      }
      for (let k = 0; k <= 10; k++)
        chart.append(line(...point(k / 10, 101), ...point(k / 10, k % 5 ? 109 : 114), ink, k % 5 ? 1 : 2));
      chart.append(
        line(168, 146, ...point(ratio, 92), ink, 4, {
          'stroke-linecap': 'round',
          'data-needle': '',
          style: 'transform-origin:168px 146px',
        }),
        dot(168, 146, 8, ink),
      );
      if (totals.some(Boolean)) {
        chart.append(
          svg('text', { x: 270, y: 148, fill: ink, 'text-anchor': 'end', 'font-size': 14 }, String(peak)),
        );
      }
      return totals.some(Boolean) ? percent(totals[i], peak) + ' of ' + peak : 'No orders';
    },
  },
  'ribbon-chart': {
    title: 'Order leaders',
    legend: 'value',
    about: 'Follow the largest orders as sizes trade places',
    use: 'Read each week from largest to smallest. Ribbons join the same size across weeks.',
    inspect: true,
    draw(chart, { columns, count, series, peak }) {
      const slots = columns.map((row) => bands(row, true));
      const bridges = [];
      const w = 70 / count;
      const edge = (k, j, side) => 84 + (slots[k][j][side] * 144) / peak;
      for (let k = 1; k < count; k++) {
        const a = x(k - 1, count) + w,
          b = x(k, count) - w;
        const bridge = svg('g');
        series.forEach((_, j) => {
          bridge.append(
            area(
              [
                [a, edge(k - 1, j, 0)],
                [b, edge(k, j, 0)],
                [b, edge(k, j, 1)],
                [a, edge(k - 1, j, 1)],
              ],
              inks[j],
              { 'data-series': j },
            ),
          );
        });
        bridges.push(bridge);
        chart.append(bridge);
      }
      slots.forEach((row, k) =>
        row.forEach((_, j) => {
          const start = edge(k, j, 0);
          chart.append(
            rect(x(k, count) - w, start, 2 * w, edge(k, j, 1) - start, inks[j], { 'data-series': j }),
          );
        }),
      );
      const mark = dot(0, 5, 4, accent, { 'pointer-events': 'none' });
      chart.append(mark);
      return {
        caption: 'Largest first',
        move(i) {
          mark.setAttribute('cx', x(i, count));
          bridges.forEach((bridge, k) =>
            bridge.setAttribute('opacity', k === i || k === i - 1 ? 0.68 : 0.32),
          );
        },
      };
    },
  },
  'folded-line-chart': {
    title: 'Volume by size',
    legend: 'rows',
    about: 'Compare peaks in a small space',
    inspect: true,
    use: 'Each row shows one size. Each brighter layer adds another band of orders. Follow the dots to read the last layer.',
    draw(chart, { columns, series, count }) {
      const step = Math.ceil(peakOf(columns) / 3),
        h = 144 / series.length;
      const points = series.map(({ values }, j) => {
        const bottom = top + (j + 1) * h;
        const row = seriesMark(j, svg('g'));
        for (let level = 0; level < 3; level++) {
          const pts = fold(values, step, level).map(([k, f]) => [x(k, count), bottom - f * (h - 6)]);
          row.append(
            area([[8, bottom], ...pts, [328, bottom]], accent, { opacity: [0.29, 0.51, 0.92][level] }),
          );
          const edge = pts.map(([px, py], k) => {
            const start = !k || (py === bottom && pts[k - 1][1] === bottom);
            return (start ? 'M' : 'L') + px + ',' + py;
          });
          row.append(
            svg('path', {
              d: edge.join(' '),
              fill: 'none',
              stroke: accent,
              opacity: 0.56,
              'stroke-width': 1,
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
            }),
          );
        }
        chart.append(row, line(8, bottom, 328, bottom));
        // A positive multiple of the band size reaches its top, not its baseline.
        return values.map((v) => bottom - ((v ? ((v - 1) % step) + 1 : 0) * (h - 6)) / step);
      });
      return guide(chart, count, step + ' per band', points);
    },
  },
  'step-by-step-total': {
    title: 'How orders add up',
    legend: 'steps',
    discrete: true,
    about: 'Trace each step into the total',
    use: 'Select a step to follow it across weeks. Each number above a step is the new balance. Stripes mark deductions.',
    draw(chart, { columns, totals, labels, uid, series }) {
      const balances = columns.map((row) => {
        let level = 0;
        return row.map((v) => (level += v));
      });
      const values = balances.flat(),
        low = Math.min(0, ...values),
        high = Math.max(0, ...values);
      const at = (n) => 156 - 130 * ratio(n - low, high - low);
      const width = 328 / (series.length + 1),
        bar = width * 0.67,
        end = 332 - (width + bar) / 2;
      const layer = svg('g'),
        hits = svg('g'),
        net = rect(end, 0, bar, 0, ink, { class: 'ec-net' });
      const hatch = uid + '-minus';
      const stripes = svg(
        'pattern',
        { id: hatch, patternUnits: 'userSpaceOnUse', width: 5, height: 5, patternTransform: 'rotate(35)' },
        rect(0, 0, 2.5, 5, ink),
      );
      const zero = at(0);
      chart.append(stripes, line(4, zero, 332, zero), layer, net);
      const total = svg('text', { x: end + bar / 2, fill: ink });
      const marks = series.map((_, j) => {
        const left = 4 + (j + 0.5) * width - bar / 2,
          color = inks[j];
        const link = rect(left + bar, 0, end - left - bar, 0, color, { class: 'ec-link' });
        const step = rect(left, 0, bar, 0, color, { class: 'ec-rise' });
        const slice = rect(end, 0, bar, 0, color, { class: 'ec-slice' });
        const guide = line(left + bar, 0, left + width, 0, color, 1.3, { 'stroke-dasharray': '2 3' });
        const number = svg('text', { x: left + bar / 2, fill: color });
        const group = svg('g', { 'data-series': j }, step, guide, slice, number);
        layer.append(link);
        chart.append(group);
        hits.append(rect(4 + j * width, 0, width, 168, 'transparent', { 'data-step': j }));
        return { step, slice, guide, link, number, group, color };
      });
      chart.append(total, hits);
      function setRect(node, a, b) {
        node.setAttribute('y', Math.min(a, b));
        node.setAttribute('height', Math.abs(b - a));
      }
      const short = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 });
      function label(node, value, y) {
        node.textContent = Math.abs(value) > 9999 ? short.format(value) : value;
        node.setAttribute('transform', 'translate(0 ' + (y - 7) + ')');
      }
      return {
        move(i) {
          const row = columns[i],
            stacked = row.every((v) => v >= 0);
          const change = totals[i] - totals[i - 1];
          this.caption = i
            ? (change > 0 ? '+' : '') + change.toLocaleString('en') + ' vs ' + labels[i - 1]
            : 'First period';
          let start = zero;
          marks.forEach(({ step, slice, guide, link, number, color }, j) => {
            const value = balances[i][j],
              y = at(value);
            setRect(step, start, y);
            step.setAttribute('fill', row[j] < 0 ? 'url(#' + hatch + ')' : color);
            setRect(slice, stacked ? start : y, y);
            setRect(link, stacked ? start : y, y);
            guide.setAttribute('transform', 'translate(0 ' + y + ')');
            label(number, value, Math.min(y, start));
            start = y;
          });
          setRect(net, stacked ? start : zero, start);
          total.textContent = stacked ? 'Total' : 'Net';
          total.setAttribute('transform', 'translate(0 ' + (Math.min(zero, start) - 7) + ')');
        },
        focus(index) {
          marks.forEach(({ link, group }, j) => {
            link.classList.toggle('traced', j === index);
            group.classList.toggle('traced', j === index);
          });
        },
      };
    },
  },
  'tiny-trend-line': {
    title: 'Order trend',
    short: true,
    legend: 'trends',
    about: 'Read the direction of orders in one row',
    use: 'Move along the small line to see each total and the change from the previous week.',
    draw(chart, { totals, peak, i, count }) {
      const pts = totals.map((v, k) => [x(k, count), 59 - (v * 50) / peak]);
      chart.append(path(pts, accent, 2.6), dot(...pts[i], 5, ink));
      return change(totals, i);
    },
  },
  'number-that-opens-into-a-chart': {
    title: 'Order count',
    reveal: true,
    about: 'Open a weekly figure to see its history',
    use: 'Select the count to open or close its history. The arrows work in either view.',
    draw(chart, { totals, i, peak }) {
      trace(chart, totals, peak, i);
      return change(totals, i);
    },
  },
  'replay-a-line-chart': {
    title: 'Weekly orders',
    play: true,
    about: 'Replay the order history one week at a time',
    use: 'Press Replay to start at the first week. Pause to read a value or move along the line.',
    draw(chart, { totals, i, peak, count }) {
      const pts = points(totals, peak);
      grid(chart);
      chart.append(path(pts.slice(0, i + 1)));
      cursor(chart, pts[i]);
      return i + 1 + ' of ' + count;
    },
  },
  'ranking-over-time': {
    title: 'Weekly leaders',
    legend: 'sorted',
    discrete: true,
    play: true,
    about: 'Watch the leading sizes change week by week',
    use: 'Replay the weeks on one scale. A short mark shows the previous count for each size.',
    draw(chart, { columns, i }) {
      const peak = peakOf(columns),
        row = columns[i],
        h = 144 / row.length;
      row
        .map((v, j) => ({ v, j }))
        .sort((a, b) => b.v - a.v)
        .forEach(({ v, j }, rank) => {
          const start = top + rank * h;
          chart.append(rect(8, start, (320 * v) / peak, h - 10, inks[j], { rx: 4, 'data-series': j }));
          if (i) {
            const prev = 8 + (320 * columns[i - 1][j]) / peak;
            chart.append(
              line(prev, start - 3, prev, start + h - 7, 'var(--ec-paper)', 5),
              line(prev, start - 3, prev, start + h - 7, ink, 2),
            );
          }
        });
      return i ? 'Prior week' : 'First period';
    },
  },
  'stream-chart': {
    title: 'Weekly volume',
    legend: 'value',
    about: 'Track the weekly mix',
    inspect: true,
    use: 'Each band shows one size. Its thickness tracks the number of prints. Follow a band to compare it with the previous week.',
    draw(chart, { columns, count, series, peak }) {
      const knots = streamControls(columns);
      const points = series.map((_, j) => {
        const edge = (k, side, t = 0) => 84 + (knots[k][1 + t][j][side] * 144) / peak;
        const at = (k, side, t = 0) => [x(k + t / 3, count), edge(k, side, t)].join(',');
        function boundary(side, dir) {
          let k = dir === 1 ? 0 : count - 1;
          let d = at(k, side);
          for (; k + dir < count && k + dir >= 0; k += dir) {
            d += ' C' + at(k, side, dir) + ' ' + at(k + dir, side, -dir) + ' ' + at(k + dir, side);
          }
          return d;
        }
        chart.append(
          seriesMark(
            j,
            svg('path', {
              d: 'M' + boundary(0, 1) + ' L' + boundary(1, -1) + ' Z',
              fill: inks[j],
              stroke: 'var(--ec-paper)',
              'stroke-width': 0.75,
              'stroke-linejoin': 'round',
            }),
          ),
        );
        return columns.map((row, k) => (row[j] ? (edge(k, 0) + edge(k, 1)) / 2 : null));
      });
      return guide(chart, count, 'Peak ' + Math.max(...columns.map(sum)), points);
    },
  },
  'area-chart': {
    about: 'Read the volume under a trend line',
    title: 'Weekly totals',
    use: 'Move along the filled area to read each total. The baseline is zero.',
    draw: surface,
  },
  'bars-and-lines-together': {
    title: 'Orders and average',
    about: 'Compare weekly volumes with a rolling average',
    use: 'Bars count prints. The line averages up to three weeks ending at the selected week.',
    draw(chart, { totals, peak, i, count }) {
      grid(chart);
      const step = 320 / count;
      const means = average(totals);
      const pts = totals.map((v, k) => {
        const cx = 8 + step * (k + 0.5),
          cy = y(v, peak);
        chart.append(
          rect(cx - step * 0.37, cy, step * 0.74, base - cy, accent, {
            opacity: k === i ? 1 : 0.35,
            rx: Math.min(3, step / 4),
          }),
        );
        return [cx, y(means[k], peak)];
      });
      chart.append(path(pts, ink, 2.6), dot(...pts[i], 5, ink));
      return 'Avg ' + means[i].toFixed(1);
    },
    cells: true,
  },
  'chart-reading-line': {
    title: 'Orders by week',
    about: 'Point to a week to read each size',
    legend: 'value',
    use: 'Follow the guide across the chart. The values below it track the selected week.',
    draw(chart, s) {
      grid(chart);
      const peak = peakOf(s.columns);
      const lines = s.series.map(({ values }) => points(values, peak));
      lines.forEach((pts, j) => {
        const values = s.series[j].values;
        let segment = [];
        const flush = () => {
          if (segment.length > 1) chart.append(seriesMark(j, path(segment, inks[j], 2)));
          else if (segment.length) chart.append(mark(j, segment[0], 3));
          segment = [];
        };
        pts.forEach((pt, k) => {
          if (values[k] === null) flush();
          else segment.push(pt);
        });
        flush();
        if (values[s.i] !== null) chart.append(mark(j, pts[s.i], 5));
      });
      const cx = x(s.i, s.count);
      chart.append(line(cx, top, cx, base, ink, 1.5), dot(cx, top, 3, ink), dot(cx, base, 3, ink));
      if (s.columns[s.i].includes(null)) return 'Partial total';
      if (s.columns[s.i - 1]?.includes(null)) return 'Prior incomplete';
      return change(s.totals, s.i);
    },
  },
  'chart-point-marks': {
    title: 'Weekly observations',
    about: 'Identify each size by its shape',
    legend: 'shape',
    use: 'Match the marks to the labels. Each size keeps its own shape in grayscale.',
    draw(chart, s) {
      observations(chart, s);
      return breakdown(s.series);
    },
  },
  'chart-legend': {
    title: 'Compare sizes',
    cells: true,
    about: 'Filter the grouped columns',
    legend: 'filter',
    use: 'Select a size to hide its columns and remove it from the total. Select it again to restore it.',
    draw(chart, s) {
      comparisonColumns(chart, s);
      return s.series.length - s.hidden.size + ' shown';
    },
  },
  'chart-range-selector': {
    title: 'Order history',
    about: 'Zoom in on a stretch of the order history',
    window: true,
    use: 'Set the first and last week. The chart and its controls stay within that range.',
    draw(chart, { totals, peak, i, start, end }) {
      trace(chart, totals.slice(start, end + 1), peak, i - start);
      return end - start + 1 + ' weeks';
    },
  },
  'chart-patterns': {
    title: 'Print mix',
    about: 'Read the mix by texture',
    legend: 'pattern',
    use: 'Follow each fill through the weeks. The patterns also work in black and white.',
    inspect: true,
    draw(chart, s) {
      return stack(chart, s, true);
    },
  },
  'shares-over-time': {
    title: 'Print mix',
    about: 'Compare each size as a share of orders',
    legend: 'percent',
    use: 'Each week fills the same height. Compare the thickness of a band across weeks.',
    inspect: true,
    draw(chart, s) {
      return stack(chart, s, false);
    },
  },
  'pie-and-donut-chart': {
    ...distribution,
    title: 'Share by size',
    about: 'Switch between a pie and a ring',
    pie: true,
    use: 'Choose the shape. Use the arrows to compare the split each week.',
    draw(chart, { columns, totals, i, pie }) {
      let offset = 0;
      if (!totals[i]) ring(chart, 57, 0, 1, soft, 34);
      columns[i].forEach((v, j) => {
        const r = ratio(v, totals[i]);
        ring(chart, pie ? 38 : 57, offset, r, inks[j], pie ? 76 : 34, j);
        offset += r;
      });
      return pie ? 'Pie' : 'Donut';
    },
  },
  'tree-map': {
    ...distribution,
    title: 'Space by size',
    about: 'Compare orders by the area of each block',
    use: 'Select a block to split its series into periods. Choose a period to inspect it. Press the selected name or Escape to return.',
    note: ({ pinned, series, i, labels }) =>
      pinned === null
        ? 'Select a block to explore its history'
        : labels[i] +
          ' · ' +
          series[pinned].values[i] +
          ' of ' +
          sum(series[pinned].values) +
          ' · Select ' +
          series[pinned].name +
          ' to return',
    draw(chart, { columns, i, pinned, series }) {
      if (!(pinned == null ? columns[i] : series[pinned].values).some(Boolean)) {
        const label = pinned == null ? 'No counts this period' : 'No counts in this series';
        chart.append(
          svg('text', { x: 168, y: 90, fill: ink, 'text-anchor': 'middle', 'font-size': 15 }, label),
        );
        return 'No counts';
      }
      if (pinned != null) {
        const { name, values } = series[pinned];
        rectangles(values).forEach(({ x, y, width, height }, k) => {
          if (!values[k]) return;
          chart.append(
            rect(x * W, top + y * 144, width * W, height * 144, inks[pinned], {
              'data-series': pinned,
              'data-week': k,
              opacity: k === i ? 1 : 0.48,
              stroke: 'var(--ec-paper)',
              'stroke-width': 2,
            }),
          );
        });
        return name + ' · ' + values.length + ' periods';
      }
      rectangles(columns[i]).forEach(({ x, y, width, height }, j) => {
        chart.append(
          rect(x * W, top + y * 144, width * W, height * 144, inks[j], {
            'data-series': j,
            stroke: 'var(--ec-paper)',
            'stroke-width': 2,
          }),
        );
      });
      return 'By area';
    },
  },
  'hundred-square-chart': {
    ...distribution,
    title: 'Out of 100',
    about: 'Count one square per percentage point',
    legend: 'tiles',
    use: 'The tiles fill left to right. Rounding assigns exactly 100 tiles when orders exist.',
    draw(chart, { columns, i }) {
      const filled = squares(columns[i]).flatMap((n, j) => Array(n).fill(j));
      for (let k = 0; k < 100; k++)
        chart.append(
          rect(8 + 16 * (k % 20), 45 + 16 * Math.floor(k / 20), 13, 13, inks[filled[k]] ?? soft, {
            rx: 2,
            ...(k < filled.length ? { 'data-series': filled[k] } : {}),
          }),
        );
      return '1 square = 1%';
    },
  },
  'single-split-bar': {
    ...distribution,
    title: 'Order split',
    about: 'Divide one bar by the share of each size',
    short: true,
    use: 'Read a whole week as a single bar. Each width is proportional to the number of prints.',
    draw(chart, { columns, totals, i, series }) {
      let left = 0;
      columns[i].forEach((v, j) => {
        const width = W * ratio(v, totals[i]);
        chart.append(
          rect(left, 8, width, 52, inks[j], {
            'data-series': j,
            stroke: 'var(--ec-paper)',
            'stroke-width': 2,
          }),
        );
        left += width;
      });
      return breakdown(series);
    },
  },
  'radial-chart': {
    ...distribution,
    title: 'Volumes by size',
    legend: 'value',
    about: 'Compare volumes against a shared maximum',
    use: 'A full ring marks the largest count for any size. Select a ring to follow that size across weeks.',
    draw(chart, { columns, i }) {
      const peak = peakOf(columns);
      columns[i].forEach((v, j) => {
        progressRing(chart, 70 - 16 * j, v / peak, 11, j);
      });
      return 'Max ' + peak;
    },
  },
  'grid-of-small-charts': {
    title: 'Size trends',
    about: 'See each series separately on the same scale',
    legend: 'value',
    use: 'Each small chart starts at zero. The guide moves across all of them together.',
    inspect: true,
    draw(chart, { columns, count, series }) {
      const peak = peakOf(columns);
      const span = W / series.length;
      const guides = series.map(({ values }, j) => {
        const pts = values.map((v, k) => [j * span + 8 + ((span - 16) * k) / (count - 1), y(v, peak)]);
        const mark = seriesMark(j, dot(0, 0, 4, inks[j]));
        const layer = svg('g', { 'pointer-events': 'none' }, line(0, top, 0, base, ink, 1), mark);
        chart.append(
          line(j * span + 8, base, (j + 1) * span - 8, base),
          seriesMark(j, path(pts, inks[j], 2.5)),
          layer,
        );
        return (i) => {
          layer.setAttribute('transform', 'translate(' + pts[i][0] + ' 0)');
          mark.setAttribute('cy', pts[i][1]);
        };
      });
      return { caption: 'Same scale', move: (i) => guides.forEach((move) => move(i)) };
    },
    multiples: true,
  },
  'heat-map': {
    title: 'Order intensity',
    about: 'Find unusually busy weeks for each size',
    legend: 'rows',
    cells: true,
    use: 'Columns are weeks. Rows follow the sizes below. Darker or brighter cells show larger counts.',
    inspect: true,
    draw(chart, { columns, series, count }) {
      const peak = peakOf(columns),
        w = 320 / count,
        h = 144 / series.length;
      series.forEach(({ values }, j) => {
        const row = seriesMark(j, svg('g'));
        values.forEach((v, k) =>
          row.append(
            rect(8 + w * k, top + j * h, w - 2, h - 2, accent, {
              rx: Math.min(4, w / 4),
              opacity: 0.08 + (0.92 * v) / peak,
            }),
          ),
        );
        chart.append(row);
      });
      const frame = rect(6, top - 3, w + 2, 148, 'none', {
        stroke: ink,
        'stroke-width': 2,
        rx: 5,
        'pointer-events': 'none',
      });
      chart.append(frame);
      return { caption: 'Max ' + peak, move: (i) => frame.setAttribute('x', 6 + i * w) };
    },
  },
  'scatter-chart': {
    title: 'Size pairs',
    about: 'See which weeks sold both sizes together',
    discrete: true,
    legend: 'pair',
    use: 'Each dot is one week. The first size runs across and the second runs up. The ring marks the selected pair.',
    draw(chart, { series, count, i }) {
      const [a, b] = series,
        ax = Math.max(1, ...a.values),
        by = Math.max(1, ...b.values);
      grid(chart);
      chart.append(line(8, top, 8, base, ink), line(8, base, 328, base, ink));
      const positions = Array.from({ length: count }, (_, k) => [
        8 + (320 * a.values[k]) / ax,
        y(b.values[k], by),
      ]);
      const [px, py] = positions[i];
      chart.append(
        line(px, py, px, base, accent, 1.5, { 'data-series': 0, 'stroke-dasharray': '3 3' }),
        line(8, py, px, py, ink, 1.5, { 'data-series': 1, 'stroke-dasharray': '3 3' }),
      );
      positions.forEach((pt, k) => chart.append(dot(...pt, 4.5, accent, { opacity: 0.7, 'data-week': k })));
      chart.append(dot(...positions[i], 7, 'none', { stroke: ink, 'stroke-width': 2 }));
      return 'All sizes';
    },
  },
  'compare-two-periods': {
    ...comparison,
    title: 'Weekly change',
    about: 'Compare two weeks of orders side by side',
    use: 'For each size the lighter bar shows the previous week. The solid bar shows the selected week.',
    draw(chart, { columns, totals, i }) {
      const peak = peakOf(columns),
        span = W / columns[i].length;
      columns[i].forEach((v, j) => {
        for (const [side, amount] of [columns[i - 1]?.[j], v].entries()) {
          if (amount === undefined) continue;
          const cy = y(amount, peak);
          chart.append(
            rect(j * span + span * (0.14 + 0.38 * side), cy, span * 0.34, base - cy, inks[j], {
              'data-series': j,
              'data-week': i - 1 + side,
              opacity: side ? 1 : 0.3,
              rx: 4,
            }),
          );
        }
      });
      return change(totals, i);
    },
  },
  'before-and-after-lines': {
    ...comparison,
    title: 'Then and now',
    about: 'Read changes between the first and selected weeks',
    legend: 'slope',
    use: 'The left point represents the first week. The right point follows your selection.',
    draw(chart, { columns, i, labels }) {
      const peak = peakOf(columns);
      grid(chart);
      columns[i].forEach((v, j) => {
        const a = y(columns[0][j], peak),
          b = y(v, peak);
        const first = mark(j, [8, a], 5);
        first.dataset.week = 0;
        chart.append(line(8, a, 328, b, inks[j], 3, { 'data-series': j }), first, mark(j, [328, b], 5));
      });
      return 'From ' + labels[0];
    },
  },
  'rank-changes': {
    title: 'Rank by week',
    about: 'Follow changes in position over time',
    legend: 'rank',
    use: 'First place is at the top. Matching counts share the same rank.',
    draw(chart, { columns, count, i, series }) {
      const places = columns.map(ranks);
      highlight(chart, i, count);
      series.forEach((_, j) => {
        const pts = places.map((r, k) => [
          x(k, count),
          top + ((base - top) * (r[j] - 1)) / (series.length - 1),
        ]);
        chart.append(seriesMark(j, path(pts, inks[j], 2.6)));
        pts.forEach((pt, k) => chart.append(mark(j, pt, k === i ? 6 : Math.min(3, 90 / count))));
      });
      return breakdown(series);
    },
  },
  'ranked-list-with-bars': {
    title: 'Top sizes',
    about: 'Rank sizes by the number of prints',
    legend: 'sorted',
    discrete: true,
    use: 'The longest bar leads. The order and lengths update together as you move between weeks.',
    draw(chart, { columns, i }) {
      const values = columns[i],
        peak = Math.max(1, ...values),
        h = 144 / values.length;
      values
        .map((v, j) => ({ v, j }))
        .sort((a, b) => b.v - a.v)
        .forEach(({ v, j }, rank) => {
          chart.append(
            rect(0, top + rank * h, W, h - 6, soft, { rx: 5, 'data-series': j }),
            rect(0, top + rank * h, (W * v) / peak, h - 6, inks[j], { rx: 5, 'data-series': j }),
          );
        });
      return 'High to low';
    },
  },
};
