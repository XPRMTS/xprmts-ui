// The sample agent checks local data. Model and effort travel with the request
// when a host supplies a responder instead.
export const models = [
  { id: 'swift', name: 'Swift', description: 'Concise answers', context: 'Quick checks' },
  { id: 'craft', name: 'Craft', description: 'Detailed reviews', context: 'Suggested fixes' },
  { id: 'lens', name: 'Lens', description: 'Visual descriptions', context: 'Image metadata' },
];
export const levels = [
  { id: 'low', name: 'Low', scope: 'Check titles' },
  { id: 'medium', name: 'Medium', scope: 'Check titles and image descriptions' },
  { id: 'high', name: 'High', scope: 'Also check IDs and links' },
];
export const sample = [
  { id: 'arrival', title: 'The Visitor', alt: 'A halo shines over a winged figure.', href: '/arrival' },
  { id: 'ignition', title: 'Light Me Up', alt: '', href: '/ignition' },
];
export const correction = 'A blue face tilts back against a wall of orange fire.';
export function review(items, effort = 'high') {
  const result = [];
  const present = (v) => typeof v === 'string' && !!v.trim();
  function suite(name, checks) {
    result.push({
      name,
      tests: checks.map(([title, key, valid, error]) => {
        const i = items.findIndex((item, index) => !valid(item?.[key], index));
        return i < 0
          ? { title }
          : {
              title,
              error,
              location: 'Record ' + (i + 1) + ' · ' + key,
              actual: JSON.stringify(items[i]?.[key]) ?? 'missing',
              index: i,
            };
      }),
    });
  }
  suite('Titles', [
    ['Every print has a title', 'title', present, 'Expected a nonempty title.'],
    [
      'Titles have no extra spaces',
      'title',
      (v) => typeof v === 'string' && v === v.trim(),
      'Remove spaces at the ends of the title.',
    ],
  ]);
  if (effort !== 'low')
    suite('Accessibility', [
      ['Every image has alt text', 'alt', present, 'Expected an image description.'],
      [
        'Descriptions include more than the title',
        'alt',
        (v, i) => !v || v !== items[i]?.title,
        'Describe what appears in the image.',
      ],
    ]);
  if (effort === 'high') {
    const seen = new Set();
    suite('Navigation', [
      [
        'Print IDs are unique',
        'id',
        (v) => present(v) && !seen.has(v) && seen.add(v),
        'Use a unique print ID.',
      ],
      [
        'Links match their print IDs',
        'href',
        (v, i) => v === '/' + items[i]?.id,
        'Expected a path matching the print ID.',
      ],
    ]);
  }
  return result;
}
export const testsOf = (suites) => suites.flatMap((s) => s.tests);
export function report(suites) {
  const tests = testsOf(suites),
    failed = tests.filter((t) => t.error);
  return (
    tests.length -
    failed.length +
    ' of ' +
    tests.length +
    ' passed' +
    (failed.length ? ' · ' + failed.length + ' failed' : '')
  );
}
export async function inspectFile(file) {
  if (!file) return sample;
  if (file.size > 512 * 1024 || !file.name.toLowerCase().endsWith('.json'))
    throw Error('Choose a gallery JSON file under 512 KB.');
  let rows;
  try {
    rows = JSON.parse(await file.text());
  } catch {
    throw Error('This file is not valid JSON.');
  }
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row))
  )
    throw Error('Use a JSON array of print records.');
  return rows;
}
