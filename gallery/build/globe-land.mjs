// Rebuild with node gallery/build/globe-land.mjs ne_110m_land.geojson
// https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson
import { readFileSync, writeFileSync } from 'node:fs';
const source = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const coast = source.features.flatMap(({ geometry }) => geometry.coordinates);
const rows = [];
// Shorten each parallel towards the poles to keep dot spacing uniform.
for (let lat = -89; lat < 90; lat += 2) {
  const size = Math.round(180 * Math.cos((lat * Math.PI) / 180));
  const crossings = [];
  for (const ring of coast)
    for (let i = 1; i < ring.length; i++) {
      const [x1, y1] = ring[i - 1],
        [x2, y2] = ring[i];
      if (y1 > lat !== y2 > lat) crossings.push(x1 + ((x2 - x1) * (lat - y1)) / (y2 - y1));
    }
  const row = Array.from({ length: size }, (_, i) => {
    const lon = -180 + ((i + 0.5) * 360) / size;
    return crossings.filter((x) => x < lon).length % 2;
  });
  rows.push(row.join(''));
}
writeFileSync(
  new URL('../js/globe-land.js', import.meta.url),
  '// Natural Earth, 1:110m land. Generated with build/globe-land.mjs.\nexport const land=[\n' +
    rows.map((r) => "  '" + r + "'").join(',\n') +
    '\n];\n',
);
