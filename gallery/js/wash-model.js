// Each stop can be moved independently. Use percentages so a pasted background
// scales with its container and has no dependency on the editor.
const sets = {
  dusk: ['#140f35', [18, 80, 345, 95, 57], [84, 24, 228, 100, 57], [22, 18, 36, 100, 67]],
  pool: ['#052e43', [82, 69, 147, 96, 68], [12, 20, 192, 94, 52], [30, 90, 235, 96, 58]],
  flare: ['#341430', [75, 21, 42, 100, 64], [74, 83, 353, 100, 58], [10, 34, 274, 95, 62]],
};
export function mix(name, accent) {
  if (name === 'theme' && accent) {
    const { hue, saturation, light } = accent;
    const chroma = saturation > 25;
    const tint = (offset, s, l) => ({ h: (hue + offset + 360) % 360, s: Math.round(saturation * s), l });
    return {
      base: ink(tint(24, 0.6, 12)),
      points: [
        { x: 18, y: 80, ...tint(0, 1, light) },
        { x: 84, y: 24, ...tint(chroma ? 54 : 12, 0.87, chroma ? 47 : 29) },
        { x: 22, y: 18, ...tint(chroma ? -42 : -10, 0.95, chroma ? 71 : 88) },
      ],
    };
  }
  const [base, ...colors] = Object.hasOwn(sets, name) ? sets[name] : sets.dusk;
  return { base, points: colors.map(([x, y, h, s, l]) => ({ x, y, h, s, l })) };
}
export function ink({ h, s, l }) {
  return 'hsl(' + h + ' ' + s + '% ' + l + '%)';
}
export function background({ base, points }, spread = 'soft') {
  const edge = spread === 'tight' ? 48 : 84;
  return [
    ...points.map(
      (p) =>
        'radial-gradient(ellipse ' +
        edge +
        '% ' +
        edge +
        '% at ' +
        p.x +
        '% ' +
        p.y +
        '%, ' +
        ink(p) +
        ' 3%, hsl(' +
        p.h +
        ' ' +
        p.s +
        '% ' +
        p.l +
        '% / .4) 45%, transparent 100%)',
    ),
    base,
  ].join(',\n  ');
}
export const percent = (n) => Math.max(0, Math.min(100, Math.round(n)));
