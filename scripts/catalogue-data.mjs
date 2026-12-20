import catalogue from '../gallery/catalogue.json' with { type: 'json' };

const entries = Object.values(catalogue);
const groups = Object.groupBy(entries, (entry) => entry.group);
const labels = Object.keys(groups).sort();
const counts = (test) => [entries, ...labels.map((label) => groups[label])].map((group) => group.filter(test).length);

const data = {
  title: 'Library by category',
  unit: 'examples',
  labels: ['All', ...labels],
  series: [
    { name: 'TypeScript', values: counts((item) => !!item.piece) },
    { name: 'Gallery', values: counts((item) => !item.piece) },
  ],
};
console.log(JSON.stringify(data, null, 2));
