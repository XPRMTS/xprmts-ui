import { gesture } from '../gesture.js';
import { arc, routeError } from '../globe-data.js';
import { deliveries, globeScript } from '../recipes.js';
import { h, run, still } from '../../pieces/core.js';
import { studio, select, row, code, state } from '../studio.js';
import { focusFrame, key, press, arrow } from '../specimen.js';
import { land } from '../globe-land.js';

export const id = 'globe',
  name = 'Globe',
  about = 'Explore orders by city';
export const use =
  'Spin the globe sideways. Release on the highlighted city, tap a pin or use the arrows. Pass cities with a unique city name, lon, lat and a whole number of orders. Add an origin to draw a route. Send a new list to update totals or an empty list to clear the map.';
export const keys = [
  ['Left or Right', 'Visit another city.'],
  ['Up or Down', 'Change region or move between destinations.'],
  ['Home or End', 'Go to the first or last city.'],
];
const modes = ['Europe', 'Asia', 'Americas'];
export const settings = (t) => [select(t, 'mode', 'Region', 'europe', modes, 'Choose the starting region.')];
const pacific = {
  origin: { city: 'Tokyo', lon: 139.69, lat: 35.68 },
  cities: [
    { city: 'Honolulu', lon: -157.86, lat: 21.31, orders: 18 },
    { city: 'Seattle', lon: -122.33, lat: 47.61, orders: 0 },
  ],
};
export const variants = [
  ['Region totals', { mode: 'asia' }],
  ['From Brooklyn', deliveries],
  ['Across the Pacific', pacific],
];
export const connect = globeScript();
export const dataExample = {
  samples: [deliveries, pacific, { cities: [] }],
  script: globeScript,
  validate: routeError,
  rows: 14,
  label: 'Route JSON',
  nextLabel: 'Next route',
  noun: 'route',
  hint: 'Change a destination or its order count.',
  prompt: 'Choose a city to inspect the event.',
};

const rad = Math.PI / 180;
const { sin, cos } = Math;
function vector(lon, lat) {
  return [sin(lon * rad) * cos(lat * rad), sin(lat * rad), cos(lon * rad) * cos(lat * rad)];
}
// Only the globe chunk loads the shared land mask. Precompute the 3D vertices once.
const dots = land.flatMap((row, j) =>
  Array.from(row, (bit, k) =>
    bit === '1' ? vector(((k + 0.5) * 360) / row.length - 180, j * 2 - 89) : null,
  ).filter(Boolean),
);
const samples = [
  [
    ['Paris', 2.35, 48.86, 35],
    ['Stockholm', 18.07, 59.33, 24],
    ['Lisbon', -9.14, 38.72, 13],
  ],
  [
    ['Tokyo', 139.69, 35.68, 21],
    ['Singapore', 103.82, 1.35, 14],
    ['Mumbai', 72.88, 19.08, 8],
  ],
  [
    ['New York', -74, 40.71, 42],
    ['Mexico City', -99.13, 19.43, 26],
    ['São Paulo', -46.63, -23.55, 18],
  ],
].map((group) => group.map(([city, lon, lat, orders]) => ({ city, lon, lat, orders, v: vector(lon, lat) })));
const wrap = (a) => ((((a + 540) % 360) + 360) % 360) - 180;
const cx = 180,
  cy = 132,
  radius = 112;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'globechange');
  let origin,
    route = [],
    custom,
    cities = [],
    totals = [],
    zones = [],
    targets = [];
  let region = 0,
    city = 0,
    yaw = 0,
    pitch = 18,
    target = 0,
    tilt = pitch;
  let drag,
    frame = false,
    dead = false,
    hover = -1,
    pins = [],
    stops = [],
    queued = 0;
  const bands = Array.from({ length: 12 }, () => []);
  const canvas = h('canvas', {
    class: 'earth',
    width: 1080,
    height: 792,
    role: 'slider',
    tabindex: 0,
    'aria-label': 'Order destination',
    'aria-valuemin': 1,
    'aria-valuemax': 9,
    'aria-description': 'Drag to turn. Move left or right for cities and up or down for regions.',
  });
  const ctx = canvas.getContext('2d');
  ctx.scale(3, 3);
  const area = state(''),
    count = h('strong'),
    place = h('strong'),
    part = code('');
  const stage = h('div', { class: 'globe-stage' }, canvas);
  focusFrame(canvas, stage);
  stage.style.setProperty('--globe-diameter', (100 * radius) / cx + '%');
  const list = h('div', { class: 'regions', role: 'group' });
  const message = h('div', { role: 'status', tabindex: -1 });
  const step = (d) => choose(region, (city + d + cities[region].length) % cities[region].length);
  const previous = arrow('Previous city', -1, step),
    nextCity = arrow('Next city', 1, step);
  const destination = h('div', { class: 'destination', 'aria-live': 'polite' }, place, part);
  const dashboard = [row(area, count), stage, row(previous, destination, nextCity), list];
  function updateOptions(data = {}) {
    const focus = host.getRootNode().activeElement;
    const old = custom && cities[region]?.[city]?.city;
    const focused = targets.indexOf(focus);
    const keep = focused >= 0 ? cities[region][focused]?.city : null;
    const hadFocus = host.contains(focus);
    endTurn();
    pins = [];
    route = [];
    custom = 'cities' in data || 'origin' in data;
    const error = custom && routeError(data);
    if (error || (custom && !data.cities.length)) {
      cities = [];
      message.textContent = error || 'No destinations yet.';
      host.replaceChildren(message);
      if (hadFocus) message.focus({ preventScroll: true });
      return;
    }
    if (!host.contains(stage)) host.replaceChildren(...dashboard);
    origin = custom && data.origin ? { ...data.origin } : null;
    cities = custom ? [data.cities.map((p) => ({ ...p, v: vector(p.lon, p.lat) }))] : samples;
    stops = cities.flatMap((group, r) => group.map((p, i) => ({ r, i, lon: p.lon, lat: p.lat })));
    totals = cities.map((group) => group.reduce((n, c) => n + c.orders, 0));
    region = custom
      ? 0
      : Math.max(
          0,
          modes.findIndex((m) => m.toLowerCase() === data.mode),
        );
    const index = custom
      ? Math.max(
          0,
          cities[0].findIndex((p) => p.city === old),
        )
      : 0;
    list.className = custom ? 'routes' : 'regions';
    list.setAttribute('aria-label', custom ? 'Destinations' : 'Region totals');
    zones = custom
      ? []
      : modes.map((name, i) => key(null, [name, code(totals[i])], () => choose(i, 0), 'region'));
    targets = custom
      ? cities[0].map((p, i) => {
          const bar = h('span', { class: 'route-share', 'aria-hidden': 'true' });
          bar.style.setProperty('--share', p.orders / (totals[0] || 1));
          return key(null, [h('span', {}, p.city), bar, code(p.orders)], () => choose(0, i), 'route');
        })
      : [];
    list.replaceChildren(...zones, ...targets);
    previous.disabled = nextCity.disabled = cities[region].length === 1;
    canvas.setAttribute('aria-valuemax', cities.flat().length);
    canvas.setAttribute(
      'aria-description',
      custom
        ? 'Move between cities with the arrow keys.'
        : 'Drag to turn. Move left or right for cities and up or down for regions.',
    );
    choose(region, index, false);
    if (hadFocus && !host.contains(focus)) {
      const i = cities[0].findIndex((p) => p.city === keep);
      (targets[i] || canvas).focus({ preventScroll: true });
    }
  }

  function paint() {
    if (dead || !cities.length || !canvas.isConnected) return;
    const ink = getComputedStyle(canvas).color,
      light = getComputedStyle(host).color;
    const a = cos(yaw * rad),
      b = sin(yaw * rad),
      c = cos(pitch * rad),
      d = sin(pitch * rad);
    function project([u, v, w]) {
      const z = w * a - u * b;
      return [cx + radius * (u * a + w * b), cy - radius * (v * c - z * d), v * d + z * c];
    }
    ctx.clearRect(0, 0, 360, 264);
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.globalAlpha = 0.32;
    ctx.stroke();
    ctx.clip();
    const glow = ctx.createRadialGradient(164, 105, 10, cx, cy, radius);
    glow.addColorStop(0, 'transparent');
    glow.addColorStop(0.82, ink);
    glow.addColorStop(1, light);
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.095;
    ctx.fill();
    ctx.fillStyle = ink;
    // Batch land by depth so a spin costs a dozen fills per frame.
    for (const band of bands) band.length = 0;
    for (const [u, v, w] of dots) {
      const z = w * a - u * b,
        depth = v * d + z * c;
      if (depth <= 0) continue;
      bands[Math.round(depth * (bands.length - 1))].push(
        cx + radius * (u * a + w * b),
        cy - radius * (v * c - z * d),
      );
    }
    bands.forEach((points, j) => {
      const depth = j / (bands.length - 1),
        r = 0.46 + depth * 0.82;
      ctx.globalAlpha = 0.35 + 0.65 * depth;
      ctx.beginPath();
      for (let i = 0; i < points.length; i += 2) {
        ctx.moveTo(points[i] + r, points[i + 1]);
        ctx.arc(points[i], points[i + 1], r, 0, Math.PI * 2);
      }
      ctx.fill();
    });
    ctx.restore();
    const targetPin = drag?.candidate;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    for (const sign of [-1, 1]) {
      for (let i = -5; i <= 5; i++) {
        const angle = i * 0.078,
          dx = sign * cos(angle),
          dy = sin(angle);
        const len = i === 0 ? (targetPin ? 23 : 15) : i % 2 === 0 ? 7 : 4;
        ctx.globalAlpha = (i === 0 ? 1 : 0.55 - Math.abs(i) * 0.075) * (targetPin ? 1 : 0.76);
        ctx.lineWidth = i === 0 ? 2.25 : 1.5;
        ctx.beginPath();
        ctx.moveTo(dx * (radius + 9), dy * (radius + 9));
        ctx.lineTo(dx * (radius + 9 + len), dy * (radius + 9 + len));
        ctx.stroke();
      }
    }
    ctx.restore();
    const group = targetPin?.r ?? region,
      active = targetPin?.i ?? city;
    pins = cities[group].map((p) => project(p.v));
    const [x, y, z] = pins[active];
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = light;
    if (targetPin) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius);
      ctx.stroke();
      ctx.restore();
      if (!custom)
        for (const stop of stops) {
          if (stop.r === group) continue;
          const [px, py, pz] = project(cities[stop.r][stop.i].v);
          if (pz <= 0.05) continue;
          ctx.beginPath();
          ctx.arc(px, py, 3.5, 0, Math.PI * 2);
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
    }
    if (origin) {
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      let visible = false;
      for (const v of route) {
        const [px, py, depth] = project(v);
        if (depth > 0) {
          if (visible) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
        visible = depth > 0;
      }
      ctx.stroke();
      const [sx, sy, sz] = project(vector(origin.lon, origin.lat));
      if (sz > 0) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = ink;
        ctx.fillRect(-4, -4, 8, 8);
        ctx.strokeRect(-4, -4, 8, 8);
        ctx.restore();
      }
    }
    if (!custom)
      pins.forEach(([px, py, pz], i) => {
        if (pz <= 0.05) return;
        if (i !== active && z > 0.05) {
          const rise = Math.min(32, Math.hypot(x - px, y - py) * 0.38);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo((x + px) / 2, (y + py) / 2 - rise, px, py);
          ctx.globalAlpha = 0.75;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      });
    pins.forEach(([px, py, pz], i) => {
      if (pz <= 0.05) return;
      ctx.globalAlpha = Math.min(1, pz * 5);
      const r = i === active ? 6 : 4;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#17171f';
      ctx.stroke();
      ctx.fill();
      if (i === active || i === hover) {
        ctx.strokeStyle = light;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
    ctx.restore();
  }
  function travel() {
    if (still.matches) {
      yaw = target;
      pitch = tilt;
      paint();
      return;
    }
    if (frame) return;
    frame = true;
    run((dt) => {
      if (dead || drag?.intent.moved || !cities.length) return (frame = false);
      const f = 1 - Math.exp(-10 * dt);
      yaw += (target - yaw) * f;
      pitch += (tilt - pitch) * f;
      if (Math.abs(target - yaw) + Math.abs(tilt - pitch) < 0.08) {
        yaw = target;
        pitch = tilt;
        frame = false;
      }
      paint();
      return frame;
    });
  }
  function read(i, r = region) {
    const item = cities[r][i];
    place.textContent = item.city;
    part.textContent =
      item.orders +
      (item.orders === 1 ? ' order' : ' orders') +
      (totals[r] ? ' · ' + Math.round((100 * item.orders) / totals[r]) + '%' : '');
  }
  function show(r, i) {
    const label = origin ? 'From ' + origin.city : custom ? 'Destinations' : modes[r];
    area.textContent = label + (custom ? ' · orders' : ' · orders · 30 days');
    number(count, totals[r]);
    read(i, r);
    zones.forEach((el, j) => press(el, r === j));
    targets.forEach((el, j) => press(el, i === j));
  }
  function choose(next, i, send = true) {
    if (drag) endTurn();
    region = next;
    city = i;
    hover = -1;
    canvas.removeAttribute('data-pin');
    const item = cities[region][city];
    route = origin ? arc(vector(origin.lon, origin.lat), item.v) : [];
    const mid = route[32];
    const center = mid && mid.reduce((sum, x, i) => sum + x * item.v[i], 0) > 0.12;
    target = yaw + wrap(-(center ? Math.atan2(mid[0], mid[2]) / rad : item.lon) - yaw);
    tilt = center ? Math.asin(mid[1]) / rad : item.lat * 0.85;
    show(region, city);
    canvas.setAttribute('aria-valuenow', cities.slice(0, region).flat().length + city + 1);
    canvas.setAttribute(
      'aria-valuetext',
      (origin ? origin.city + ' to ' : '') +
        item.city +
        ', ' +
        item.orders +
        ' of ' +
        totals[region] +
        ' orders',
    );
    if (send) {
      travel();
      emit({
        region: custom ? null : modes[region],
        city: item.city,
        orders: item.orders,
        total: totals[region],
        ...(origin ? { origin: origin.city } : {}),
      });
    } else {
      yaw = target;
      pitch = tilt;
      paint();
    }
  }
  function hit(e) {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) * 360) / r.width,
      y = ((e.clientY - r.top) * 264) / r.height;
    let best = ((e.pointerType === 'touch' ? 22 : 12) * 360) / r.width,
      id = -1;
    pins.forEach(([px, py, z], i) => {
      const distance = Math.hypot(px - x, py - y);
      if (z > 0.05 && distance < best) {
        best = distance;
        id = i;
      }
    });
    return id;
  }
  function preview(i) {
    if (i === hover) return;
    hover = i;
    read(i < 0 ? city : i);
    canvas.toggleAttribute('data-pin', i >= 0);
    paint();
  }
  function endTurn() {
    cancelAnimationFrame(queued);
    queued = 0;
    drag = null;
    stage.removeAttribute('data-turn');
    area.setAttribute('aria-live', 'polite');
    destination.setAttribute('aria-live', 'polite');
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button || drag) return;
    preview(-1);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      width: canvas.getBoundingClientRect().width,
      pin: hit(e),
      intent: gesture(e),
    };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag) {
      if (e.pointerType === 'mouse') preview(hit(e));
      return;
    }
    if (e.pointerId !== drag.id || !drag.intent.move(e)) return;
    if (!drag.candidate) {
      drag.yaw = yaw;
      drag.pitch = pitch;
      drag.bias = wrap(yaw + cities[region][city].lon);
      destination.setAttribute('aria-live', 'off');
      area.setAttribute('aria-live', 'off');
      stage.toggleAttribute('data-turn', true);
    }
    const fraction = (e.clientX - drag.x) / drag.width;
    const delta = fraction * (200 + Math.min(110, Math.abs(fraction) * 210));
    yaw = drag.yaw + delta;
    // A route starts at its midpoint. Measure its rotation from the selected city.
    const heading = origin ? yaw - drag.bias : yaw;
    const distance = (p) => Math.abs(wrap(heading + p.lon));
    const nearest = stops.reduce((a, b) => (distance(a) <= distance(b) ? a : b), drag.candidate || stops[0]);
    if (drag.candidate !== nearest) {
      drag.candidate = nearest;
      show(nearest.r, nearest.i);
      if (origin) route = arc(vector(origin.lon, origin.lat), cities[nearest.r][nearest.i].v);
    }
    pitch = drag.pitch * (1 - Math.min(1, Math.abs(delta) / 90));
    if (!queued)
      queued = requestAnimationFrame(() => {
        queued = 0;
        paint();
      });
  };
  canvas.onpointerleave = () => {
    if (!drag) preview(-1);
  };
  canvas.onpointercancel =
    canvas.onlostpointercapture =
    canvas.onpointerup =
      (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const { pin, intent, candidate } = drag;
        endTurn();
        if (e.type === 'pointerup') {
          if (intent.tap && pin >= 0) {
            choose(region, pin);
            return;
          }
          if (candidate && (region !== candidate.r || city !== candidate.i)) {
            choose(candidate.r, candidate.i);
            return;
          }
        }
        if (!candidate) return;
        if (origin) route = arc(vector(origin.lon, origin.lat), cities[region][city].v);
        show(region, city);
        travel();
      };
  canvas.onkeydown = (e) => {
    const zone = (d) => (custom ? step(d) : choose((region + d + cities.length) % cities.length, 0));
    const actions = {
      ArrowRight: () => step(1),
      ArrowLeft: () => step(-1),
      ArrowUp: () => zone(-1),
      ArrowDown: () => zone(1),
      Home: () => choose(region, 0),
      End: () => choose(region, cities[region].length - 1),
    };
    if (!Object.hasOwn(actions, e.key)) return;
    e.preventDefault();
    actions[e.key]();
  };
  updateOptions(options);
  const size = new ResizeObserver(paint);
  size.observe(canvas);
  const observer = new MutationObserver(paint);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'data-accent', 'data-xpui-theme', 'data-xpui-accent'],
  });
  onClose(() => {
    dead = true;
    endTurn();
    observer.disconnect();
    size.disconnect();
  });
  return { destroy: dispose, updateOptions };
}
