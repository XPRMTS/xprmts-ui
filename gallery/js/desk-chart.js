import { h } from '../pieces/core.js';
import { key, press } from './specimen.js';
import { ranges, usd } from './finance.js';

export function deskChart(chart, quotes, x, scale) {
  const svg = chart.querySelector('svg');
  function path(cls) {
    const el = document.createElementNS(svg.namespaceURI, 'path');
    el.setAttribute('class', 'desk-' + cls);
    svg.insertBefore(el, chart.querySelector('.market-clock'));
    return el;
  }
  const wicks = path('wicks'), up = path('up'), down = path('down');
  const average = path('average'), level = path('level');
  const ticks = [14, 46, 79, 112, 144].map(y => {
    const label = h('span', { 'aria-hidden': true });
    label.style.top = y / 158 * 100 + '%';
    chart.append(label);
    label.className = 'desk-tick';
    return label;
  });
  const axis = h('div', { class:'desk-hours', 'aria-hidden':true });
  for (let i = 0; i < 9; i += 2) {
    const label = h('span', {}, String(i + 9).padStart(2, '0') + ':00');
    label.style.left = x(i)/3 + '%';
    axis.append(label);
  }
  const values = h('div', { class: 'desk-values' });
  const low = h('span'), high = h('span'), marker = h('i');
  const range = h('div', {class:'desk-range'}, low, h('span', {}, 'Session range'), high,
    h('div', { 'aria-hidden':true }, marker));
  let selected, candles = true, overlay = true, y, means, lo, hi;
  const priceLabels = [];
  function labels() {
    ticks.forEach((tick, i) => {
      tick.textContent = candles ? priceLabels[i] : Number(((2 - i) * scale / 2).toFixed(1)) + '%';
    });
  }
  const toggle = key('Show candlesticks', 'Candles', () => {
    candles = true;
    refresh();
  });
  const compare = key('Compare returns since open', 'Compare', () => {
    candles = false;
    refresh();
  });
  const avg = key('Three-hour moving average of closing prices', '3h MA', () => {
    overlay = !overlay;
    refresh();
  });
  const bar = h('div', { class: 'desk-bar' },
    h('div', { class: 'desk-modes', role: 'group', 'aria-label': 'Chart view' }, toggle, compare, avg), values);
  function refresh() {
    press(toggle, candles);
    press(compare, !candles);
    press(avg, candles && overlay);
    if (selected !== undefined) labels();
    avg.disabled = !candles;
    chart.dataset.view = candles ? 'candles' : 'returns';
    chart.setAttribute('aria-label', candles ? 'Hourly candlesticks in USD' : 'Percentage change since 09:00');
    average.style.display = overlay ? '' : 'none';
  }
  function series(j) {
    const rows = ranges[j], { prices } = quotes[j];
    lo = Math.min(...rows.map(r => r[2]));
    hi = Math.max(...rows.map(r => r[1]));
    low.textContent = usd(lo);
    high.textContent = usd(hi);
    const step = Math.ceil((hi - lo) / 400) * 100;
    const base = Math.round((hi + lo) / 200) * 100;
    y = price => 79 - (price - base) * 32.5 / step;
    ticks.forEach((_, i) => priceLabels[i] = ((base + (2 - i) * step) / 100).toFixed(2));
    labels();
    means = prices.map((c,i) => i < 2 ? null : (prices[i-2] + prices[i-1] + c) / 3);
    const bodies = ['', ''];
    wicks.setAttribute('d', rows.map(([open, high, low], i) => {
      const close = prices[i];
      bodies[Number(close < open)] += 'M' + (x(i)-5) + ' ' + y(open) + 'h10V' + y(close) + 'h-10Z';
      return 'M' + x(i) + ' ' + y(high) + 'V' + y(low);
    }).join(''));
    up.setAttribute('d', bodies[0]);
    down.setAttribute('d', bodies[1]);
    average.setAttribute('d', 'M' + means.slice(2).map((v,i) => x(i+2) + ' ' + y(v)).join('L'));
    selected = j;
  }
  function paint(j, i) {
    if (selected !== j) series(j);
    const close = quotes[j].prices[i];
    marker.style.left = (close - lo) / (hi - lo) * 100 + '%';
    level.setAttribute('d', 'M8 ' + y(close) + 'H292');
    avg.textContent = candles && overlay && means[i] !== null ? '3h MA ' + usd(means[i]) : '3h MA';
    values.textContent = candles ?
      [...ranges[j][i], close].map((n,k) => 'OHLC'[k] + ' ' + (n / 100).toFixed(2)).join('  ') :
      'Return since 09:00 · %';
  }
  refresh();
  function describe(j, i) {
    if (!candles) return '';
    const [o, hi, lo] = ranges[j][i];
    return ', open ' + usd(o) + ', high ' + usd(hi) + ', low ' + usd(lo) +
      (overlay && means?.[i] != null ? ', average ' + usd(means[i]) : '');
  }
  return { bar, axis, range, paint, describe };
}
