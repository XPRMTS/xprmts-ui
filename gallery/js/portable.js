import { elementLines, elementMarkup } from './element-markup.js';

const chart = {
  event: 'periodchange',
  detail: 'Read index, label, total and unit as the visible period changes.',
  help: 'Use 2–52 unique labels and 2–4 series. Give each series one whole count per label.',
  options: `data: {
    title: 'Tickets by day',
    labels: ['Thu', 'Fri', 'Sat', 'Sun'],
    unit: 'tickets',
    series: [
      {name: 'Online', values: [14, 22, 12, 17]},
      {name: 'Door', values: [6, 9, 11, 8]}
    ]
  }`,
};
const photos = {
  event: 'printchange',
  detail: 'Read index and title when a visitor chooses a picture. The first index is zero.',
  help: 'Replace both paths with images from your site. Each picture needs a title and alternative text.',
  options: `pictures: [
    {src: './dawn.jpg', title: 'Dawn', alt: 'Sunrise over the bay'},
    {src: './dusk.jpg', title: 'Dusk', alt: 'Last ferry at sunset'}
  ]`,
};
const sound = {
  event: 'cueplay',
  detail: 'Read cue and started. Playback can be unavailable or blocked by the browser.',
  help: 'The button plays a sample on request. You can also call play() from your own button after someone enables sounds.',
};
const queue = {
  ...photos,
  event: 'orderchange',
  detail: 'Read order and selected as arrays of original picture indexes, starting at zero.',
};
const palette = {
  ...photos,
  event: 'colorchange',
  detail: 'Read hex and the picture index when a visitor picks a color.',
};

export function portable(id, family) {
  const spec =
    family === 'chart'
      ? chart
      : family === 'sound'
        ? sound
        : id === 'color-palette'
          ? palette
          : ['pin-button', 'bulk-actions-bar'].includes(id)
            ? queue
            : photos;
  const tag = 'xpui-' + id;
  const setup = spec.options
    ? `
component.configure({
  ${spec.options}
})`
    : '';
  return {
    family,
    event: spec.event,
    detail:
      id === 'chart-reading-line'
        ? 'Read index, label, unit and total. Partial totals also include missing, a list of the series with no observation.'
        : spec.detail,
    help: id === 'chart-reading-line' ? spec.help + ' Use null to leave a gap.' : spec.help,
    code: (values) => elementLines(id, values),
    embed: (values) => elementMarkup(id, values),
    connect: `<script type="module">
await customElements.whenDefined('${tag}')
const component = document.getElementById('${id}')${setup}
component.addEventListener('${spec.event}', event => {
  console.log(event.detail)
})
</script>`,
  };
}

export const inputs = {
  'reasoning-display': [
    'agentrun',
    {
      question: 'Ready to publish?',
      steps: [{ title: 'Checked the build', detail: '12 tests passed' }],
      answer: 'The build passed.',
    },
  ],
  'streaming-text': ['agenttext', { start: true, delta: 'Ready for review.', done: true }],
  'agent-progress': [
    'agentprogress',
    { tasks: ['Read files', 'Check links', 'Write report'], completed: 2, status: 'Writing the report' },
  ],
  'image-generation': ['agentimage', { start: true, prompt: 'Sunrise over the bay', progress: 75 }],
  'sound-lit-edge': ['agentvoice', { state: 'Speaking', level: 0.8 }],
};

export function sendExample(id) {
  const [name, detail] = inputs[id];
  return `<script type="module">
await customElements.whenDefined('xpui-${id}')
const component = document.getElementById('${id}')
component.dispatchEvent(new CustomEvent('${name}', {
  detail: ${JSON.stringify(detail, null, 2).replaceAll('\n', '\n  ')}
}))
</script>`;
}
