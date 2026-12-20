// The first check describes something the user can see after pasting the script.
export const samples = {
  'uptime-history': [
    'Start on a UTC date (YYYY-MM-DD). Use 1–3 unique service names up to 24 characters. For the same 1–31 days, give each service 0–1440 whole minutes down per day. Use null for missing days. Next incident selects February 29 with 36 minutes down.',
    {start:'2024-02-26', services:[
      {name:'Playback', minutes:[0,0,null,36,0,0,0]},
      {name:'Uploads', minutes:[0,0,0,0,0,12,0]},
    ]},
  ],
  'activity-calendar': [
    'Start on a YYYY-MM-DD date. Give 1–1,096 daily counts up to 9,999,999. Use null for missing reports and 0 for quiet days. Peak selects February 29 with 12 commits.',
    {start:'2024-02-05', unit:'Commits', counts:[2,3,0,1,5,0,0,4,0,6,3,1,null,2,4,7,3,9,2,0,2,4,6,0,12]},
  ],
  'editable-data-grid': [
    'Edit Poster to 6 copies. The total becomes 10. Read items from the event to save the named rows.',
    {
      items: [
        { name: 'Poster', copies: 3 },
        { name: 'Booklet', copies: 4 },
      ],
    },
  ],
  'savings-target': [
    'Lens needs four deposits of $125. Use whole cents for every amount. Move the deposit to recalculate the finish month.',
    {
      goals: [
        { name: 'Lens', targetCents: 75000, savedCents: 25000, monthlyCents: 12500 },
        { name: 'Trip', targetCents: 150000, savedCents: 60000, monthlyCents: 30000 },
      ],
    },
  ],
  'budget-against-actual': [
    'Choose Tour. Rent runs $20 over plan. Each cost has one budget and two actual amounts in whole USD.',
    {
      runs: ['Setup', 'Tour'],
      costs: [
        { name: 'Rent', planned: 500, actual: [480, 520] },
        { name: 'Gear', planned: 300, actual: [305, 300] },
      ],
    },
  ],
  'dividend-income': [
    'Supply quarterly cents per share for up to three symbols. Q2 pays $3.50 across these two positions.',
    {
      positions: [
        { symbol: 'SUN', shares: 10, income: [20, 30, 10, 25] },
        { symbol: 'SEA', shares: 5, income: [0, 10, 10, 20] },
      ],
    },
  ],
  'pivot-table': [
    'Group by Channel. Pickup accounts for 12 of 15 prints.',
    {
      orders: [
        { size: 'XL', channel: 'Pickup', day: 'Wed', copies: 10 },
        { size: 'S', channel: 'Web', day: 'Thu', copies: 3 },
        { size: 'M', channel: 'Pickup', day: 'Thu', copies: 2 },
      ],
    },
  ],
  'funnel-chart': [
    'Select Joined. It represents 25% of the 80 invitations.',
    {
      stages: [
        { label: 'Invited', count: 80 },
        { label: 'Opened', count: 50 },
        { label: 'Joined', count: 20 },
      ],
    },
  ],
  'busiest-days': [
    'Enter one week starting Monday. The peak shifts from Thursday to Saturday when you choose Visitors.',
    { orders: [0, 5, 2, 11, 8, 3, 2], visitors: [3, 12, 8, 14, 12, 32, 10] },
  ],
  'retention-by-group': [
    'Supply weekly percentages starting at 100. In week two, June has 74% retention.',
    {
      cohorts: [
        { name: 'June', percent: [100, 80, 74, 53] },
        { name: 'July', percent: [100, 81, 79, 63] },
      ],
    },
  ],
  'radar-chart': [
    'Supply three profiles with five scores from 0 to 10. Select Bass to see its attack score of 9.',
    {
      axes: ['Attack', 'Decay', 'Tone', 'Space', 'Body'],
      profiles: [
        { name: 'Keys', values: [5, 8, 3, 10, 7] },
        { name: 'Bass', values: [9, 6, 7, 3, 8] },
        { name: 'Lead', values: [2, 5, 9, 6, 4] },
      ],
    },
  ],
  'server-rack': [
    'Use one minute per CPU reading. Select Spike to see Mixer at 98% load.',
    {
      nodes: [
        {
          name: 'Mixer',
          steady: [10, 25, 36, 34, 24, 17, 10, 32, 20, 41, 22, 12, 18, 11, 24],
          spike: [20, 31, 43, 40, 52, 55, 67, 78, 88, 76, 77, 76, 85, 95, 98],
        },
      ],
    },
  ],
  'weather-card': [
    'Use local readings every two hours from 06:00 through 22:00 in °C. Oslo starts at −3°C at noon.',
    {
      cities: [
        {
          name: 'Oslo',
          degrees: [-8, -7, -5, -3, -1, 0, -2, -3, -5],
          conditions: ['Clear', 'Clear', 'Clear', 'Clear', 'Cloudy', 'Cloudy', 'Cloudy', 'Cloudy', 'Cloudy'],
        },
        {
          name: 'Boston',
          degrees: [7, 8, 10, 11, 15, 12, 10, 9, 8],
          conditions: ['Clear', 'Clear', 'Clear', 'Clear', 'Clear', 'Rain', 'Rain', 'Rain', 'Rain'],
        },
      ],
    },
  ],
  'reply-speed-readout': [
    'Each model has a first-token delay in milliseconds and a rate in tokens per second. Quick takes 600 ms for 21 tokens.',
    {
      benchmarks: [
        { name: 'Quick', rate: 40, firstMs: 100 },
        { name: 'Deep', rate: 80, firstMs: 500 },
        { name: 'Wide', rate: 60, firstMs: 350 },
      ],
      tokens: 21,
    },
  ],
  'clap-button': [
    'One clap takes the total from 22 to 23. Undo leaves the 20 claps from other people.',
    { title: 'Ocean study', byline: 'Field recordings', others: 20, n: 2 },
  ],
  'shortcut-recorder': [
    'Clear the supplied Ctrl + P shortcut. The keys list becomes empty.',
    { keys: ['Ctrl', 'P'] },
  ],
  'world-clock': [
    'Compare cities at midnight UTC on January 1. The later arrow advances the instant by one hour.',
    { instant: '2027-01-01T00:00:00Z' },
  ],
  'qr-code': [
    'The code opens the portfolio address. Enter a different HTTP or HTTPS URL to regenerate it.',
    { url: 'https://example.com/portfolio' },
  ],
  'chat-message': [
    'Choose Helpful. The rating includes the message ID m42. Regeneration requires a handler for agentregenerate.',
    { id: 'm42', text: 'The blue proof is ready.' },
  ],
  'emoji-picker': [
    'Add a reaction to the draft. Read message for the edited text.',
    { message: 'See you at sound check!' },
  ],
  'sentence-scheduler': [
    'Preview the supplied sentence to see Tuesday at 09:30. Connect the event to your own scheduler.',
    { text: 'Tuesday at 09:30' },
  ],
  'ask-your-data': [
    'Use one row per order and prices in cents. “Tue vs Wed sales” compares $320 with $240. Missing weekdays stay out of daily averages.',
    {
      orders: [
        { day: 'Mon', id: 'M01', prints: 4, unitCents: 4000 },
        { day: 'Tue', id: 'T02', prints: 3, unitCents: 4000 },
        { day: 'Tue', id: 'T03', prints: 5, unitCents: 4000 },
        { day: 'Wed', id: 'W04', prints: 6, unitCents: 4000 },
        { day: 'Fri', id: 'F05', prints: 0, unitCents: 4000 },
      ],
    },
  ],
  'trial-countdown': [
    'The clock uses an exact UTC deadline. Omit endsAt to step through a simulated trial.',
    { endsAt: '2027-03-15T16:00:00Z' },
  ],
  'star-field': [
    'Plot a custom constellation on a 380 × 228 sky. Use the arrows to compare it with Orion.',
    {
      constellation: 'Kite',
      points: [
        [92, 86],
        [162, 35],
        [212, 96],
        [141, 146],
        [92, 86],
        [141, 146],
        [210, 175],
        [245, 168],
        [291, 205],
      ],
    },
  ],
  'chart-base': [
    'Inspect daily orders. A gap means the count is missing. Zero means the count was recorded.',
    {
      unit: 'Orders',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      values: [8, 12, null, 9, 0, 18, 14],
    },
  ],
  'traveling-spark': [
    'Progress holds the spark at 64% of the track. Omit progress for continuous motion.',
    { progress: 64 },
  ],
  'leaning-letters': [
    'Pull the supplied title from one end to the other. Center restores its baseline.',
    { title: 'STUDIO' },
  ],
  mascot: ['Set task to waiting, complete or idle. Complete gives Pip a smile.', { task: 'complete' }],
  'code-review': [
    'Add a note to L43. The finding includes the file, revision and original line number.',
    {
      file: 'cart.js',
      revision: 'v2',
      firstLine: 42,
      lines: ['const unit = cart.unitCents', 'const count = cart.quantity', 'return unit * count'],
    },
  ],
  'ai-use-profile': [
    'Select Image. April has the most image prompts. Each row holds 12 months for Text, Image and Data respectively.',
    {
      year: 2025,
      months: [
        [5, 9, 3, 7, 4, 6, 8, 3, 8, 9, 10, 3],
        [10, 12, 7, 21, 9, 4, 9, 2, 4, 4, 1, 3],
        [4, 8, 6, 8, 3, 4, 6, 1, 4, 5, 3, 4],
      ],
    },
  ],
  'reply-draft': [
    'Change the proposed reply, then restore it before sending.',
    {
      message: 'Is the proof approved?',
      draft: 'Yes. Send the final PDF on Friday.',
    },
  ],
  'message-actions': [
    'Save the message twice. The second event sets saved to false.',
    { text: 'Edition 12 is ready for pickup.' },
  ],
  translation: [
    'Select Spanish to use the supplied Spanish text. The component displays your translations.',
    {
      english: 'The file is ready.',
      french: 'Le fichier est prêt.',
      spanish: 'El archivo está listo.',
      italian: 'Il file è pronto.',
    },
  ],
  'tone-control': [
    'Select Direct to use the shortest of three prepared replies.',
    {
      title: 'Review request',
      warm: 'Could you take a look when you have a moment?',
      direct: 'Review the proof.',
      formal: 'Please review the attached proof.',
    },
  ],
  'ai-table-column': [
    'Fill the column. Use your own print records with precomputed values.',
    {
      prints: [
        { name: 'Mono', size: 'A5', price: '$15', status: 'Available' },
        { name: 'Echo', size: 'A4', price: '$30', status: 'Reserved' },
      ],
    },
  ],
  'question-card': [
    'Select PDF, then confirm. Reset clears the answer.',
    {
      label: 'Delivery',
      question: 'Which format should I send?',
      choices: ['SVG', 'PDF', 'PNG'],
    },
  ],
  'feature-voting': [
    'Vote for two features, then withdraw one vote to free a slot.',
    {
      budget: 2,
      features: [
        { name: 'Dark mode', votes: 28 },
        { name: 'Bulk edit', votes: 15 },
        { name: 'Export CSV', votes: 12 },
      ],
    },
  ],
  'ai-tool-servers': [
    'Enable Calendar, then run the checks. The Calendar call fails. Each result is a local fixture.',
    {
      checks: [
        { call: 'catalog.search("Sun")', result: '3 prints found', failed: false },
        { call: 'calendar.free("Fri")', result: 'Permission denied', failed: true },
        { call: 'files.read("proof.pdf")', result: '7 pages', failed: false },
      ],
    },
  ],
  'answer-page': [
    'Select Pickup to read the dispatch note that supports the answer.',
    {
      question: 'Can I collect an edition on Saturday?',
      answer: 'Yes. Reserve by Friday and bring your order number.',
      passages: [
        {
          topic: 'Hours',
          title: 'Weekend hours',
          quote: 'Saturday, noon to four.',
          source: 'Studio hours · Saturday',
        },
        {
          topic: 'Pickup',
          title: 'Collection',
          quote: 'Reserve one day ahead. Bring the order number.',
          source: 'Dispatch note · §2',
        },
      ],
    },
  ],
  'training-run': [
    'In the last epoch, the lowest validation loss still belongs to epoch 10.',
    {
      epochs: [
        { loss: 1.24, validation: 1.29 },
        { loss: 1.13, validation: 1.17 },
        { loss: 0.96, validation: 1.02 },
        { loss: 0.89, validation: 0.98 },
        { loss: 0.66, validation: 0.84 },
        { loss: 0.62, validation: 0.73 },
        { loss: 0.61, validation: 0.74 },
        { loss: 0.52, validation: 0.67 },
        { loss: 0.46, validation: 0.58 },
        { loss: 0.39, validation: 0.5 },
        { loss: 0.33, validation: 0.52 },
        { loss: 0.28, validation: 0.56 },
        { loss: 0.26, validation: 0.64 },
        { loss: 0.21, validation: 0.72 },
        { loss: 0.19, validation: 0.81 },
      ],
    },
  ],
  'document-to-data': ['Choose Extract to parse the invoice.', { line: 'Mina · 4 prints · $80' }],
  'how-caching-works': [
    'Change Rules to break the match from the start.',
    {
      blocks: [
        { label: 'Rules', tokens: 1024 },
        { label: 'Tools', tokens: 512 },
        { label: 'Files', tokens: 1536 },
        { label: 'Question', tokens: 256 },
      ],
    },
  ],
  'call-spread': [
    'Break-even is $62.00. Set lower, upper and debit in cents per share.',
    {
      lower: 6000,
      upper: 6500,
      debit: 200,
      multiplier: 100,
    },
  ],
  'fx-cost': [
    'The spread is 1.2 pips. Use integer ticks of one tenth of a pip and base units.',
    {
      pair: 'EUR/USD',
      bid: 108420,
      ask: 108432,
      precision: 5,
      units: 10000,
    },
  ],
  'perp-margin': [
    'One simulated unit. Use whole dollars and signed funding in basis points.',
    {
      entry: 2000,
      collateral: 300,
      maintenanceBps: 500,
      oracle: 2000,
      fundingBps: 2,
    },
  ],
  'eval-comparison': [
    'One fix and one regression leave the same score. Labels match exactly.',
    {
      cases: [
        {
          id: 'A1',
          prompt: 'Can I exchange an unopened print?',
          expected: 'Returns',
          baseline: 'Returns',
          candidate: 'Sales',
        },
        {
          id: 'A2',
          prompt: 'The parcel never arrived.',
          expected: 'Delivery',
          baseline: 'Sales',
          candidate: 'Delivery',
        },
        {
          id: 'A3',
          prompt: 'I need a copy of my invoice.',
          expected: 'Billing',
          baseline: 'Billing',
          candidate: 'Billing',
        },
        {
          id: 'A4',
          prompt: 'Can I buy a framed set?',
          expected: 'Sales',
          baseline: 'Sales',
          candidate: 'Sales',
        },
      ],
    },
  ],
  'data-viewer': [
    'Open order. The event contains the selected object.',
    {
      record: { order: { id: 'A17', placed: true, tracking: null }, items: ['Paper', 'Ink'], notes: [] },
    },
  ],
  'volume-by-price': [
    'Compare 1 h with 4 h. Filled volume rises from 18 to 27 units. The open order adds nothing.',
    {
      trades: [
        { priceCents: 3030, units: 6, minutesAgo: 12, filled: true },
        { priceCents: 3025, units: 12, minutesAgo: 25, filled: true },
        { priceCents: 3030, units: 9, minutesAgo: 60, filled: true },
        { priceCents: 3010, units: 25, minutesAgo: 420, filled: true },
        { priceCents: 3025, units: 80, minutesAgo: 5, filled: false },
      ],
    },
  ],
  'effort-slider': [
    'Switch from Low to High. The missing image description fails the deeper check.',
    {
      levels: ['low', 'high'],
      records: [{ id: 'cover', title: 'Dawn', href: '/cover' }],
    },
  ],
  'prize-wheel': ['Spin to reveal the seventh slice, Pass. The event reports index 6.', { winner: 6 }],
  'usage-limits': [
    'Reviewer has 8 requests left. Writer still has requests but needs 500 tokens.',
    {
      limits: [
        { model: 'Reviewer', used: 42, limit: 50, reset: '00:00 UTC' },
        { model: 'Writer', used: 6, limit: 20, reset: '13:30 UTC', tokensLeft: 100, tokenReset: '14:00 UTC' },
      ],
    },
  ],
  'context-meter': [
    'Reserve 4,000 tokens for a reply. The input and reply exceed this window by 1,000 tokens.',
    {
      messageTokens: 1850,
      limit: 8000,
      reserveTokens: 4000,
      files: [{ name: 'src/app.ts', tokens: 3150 }],
    },
  ],
  'approval-card': [
    'Approve the draft once. The decision includes call-42.',
    {
      proposal: {
        id: 'call-42',
        agent: 'Editor',
        title: 'Save this draft?',
        description: 'Save one draft without publishing.',
        tool: 'draft.save',
      },
    },
  ],
  citations: [
    'Open Checks to read the passage from the build log.',
    {
      sources: [
        { claim: '12 tests', name: 'Checks', location: 'Build log', excerpt: '12 of 12 passed.' },
        { claim: '2 files', name: 'Output', location: 'Package log', excerpt: 'Built two files.' },
      ],
    },
  ],
  'activity-log': [
    'Run 42 contains a search and a paused write.',
    {
      run: 'Run 42',
      entries: [
        { name: 'Search', time: '10:15', detail: 'Read 3 files', status: 'ok' },
        { name: 'Write', time: '10:16', detail: 'Awaiting permission', status: 'paused' },
      ],
    },
  ],
  'tool-call': ['Run lookup for edition 14. The local handler returns Blue hour.', null],
  'agent-plan': [
    'Edit the two steps before you approve them.',
    {
      steps: ['Open the build report', 'Summarize failed tests'],
    },
  ],
  'chat-history': [
    'Search for invoice and open the billing conversation.',
    {
      threads: [
        {
          title: 'Billing',
          date: 'Monday',
          question: 'Where is the invoice?',
          reply: 'Open the billing tab.',
        },
        {
          title: 'Account',
          date: 'Sunday',
          question: 'How do I change my email?',
          reply: 'Open your profile.',
        },
      ],
    },
  ],
  'starter-prompts': [
    'Fill in the file name. Select Use prompt. Check event.detail.prompt for the edited text.',
    {
      prompts: [
        { name: 'Review', topic: 'Changes', text: 'Review {{File name}} for errors.' },
        { name: 'Explain', topic: 'Tests', text: 'Explain why the build failed.' },
      ],
    },
  ],
  'trace-timeline': [
    'The calls overlap. Read starts at 50 ms and ends at 250 ms.',
    {
      spans: [
        { name: 'Search', start: 0, duration: 120, detail: '6 matches' },
        { name: 'Read', start: 50, duration: 200, detail: '2 references' },
      ],
    },
  ],
  'handoff-to-a-person': [
    'Turn off history before you hand off the return request.',
    {
      message: 'How do I return order 41?',
      history: 'The customer has a return label.',
    },
  ],
  'agent-memory': [
    'Turn on Units to add Metric to the next reply.',
    {
      memories: [
        { id: 'tone', label: 'Tone', value: 'Keep answers short', enabled: true },
        { id: 'units', label: 'Units', value: 'Metric', enabled: false },
      ],
    },
  ],
  'catch-up': [
    'Read the release update and mark it as read.',
    {
      updates: [
        { channel: 'Release', title: 'Build ready', summary: 'All twelve checks passed.', time: '13:10' },
        { channel: 'Docs', title: 'Guide ready', summary: 'The install guide needs review.', time: '13:20' },
      ],
    },
  ],
  'restore-points': [
    'Restore V1 to bring back the original closing date.',
    {
      versions: [
        { id: 'v2', label: 'V2', title: 'Edited', text: 'Orders close on Friday.' },
        { id: 'v1', label: 'V1', title: 'Original', text: 'Orders close on Thursday.' },
      ],
    },
  ],
  'test-suite-for-ai': [
    'One test passed. Open the failed test to inspect the 404 response.',
    {
      suites: [
        {
          name: 'Build',
          tests: [
            { title: 'Compiles' },
            { title: 'Loads gallery', error: 'Expected 200', actual: '404', location: 'gallery.test.js:18' },
          ],
        },
      ],
    },
  ],
  'lead-scoring': [
    'Compare two leads. Change the weight to see the scores update.',
    {
      leads: [
        { name: 'Blue Gallery', scores: [90, 45, 62], note: 'Show in June' },
        { name: 'Lake House', scores: [70, 94, 52], note: 'Sample requested' },
      ],
    },
  ],
  'meeting-summary': [
    'Open the launch decision to see who will update the guide.',
    {
      title: 'Release review',
      notes: [
        {
          topic: 'Launch',
          at: '09:45',
          owner: 'Lee',
          decision: 'Guide approved',
          quote: 'I can add the examples before noon.',
          task: 'Update the guide',
        },
      ],
    },
  ],
  'model-picker': [
    'Choose Large to see its 64K context window.',
    {
      models: [
        { id: 'small', name: 'Small', description: 'Fast', context: '8K' },
        { id: 'large', name: 'Large', description: 'Detailed', context: '64K' },
      ],
    },
  ],
  'portfolio-allocation': [
    'Use the three sample symbols in order. Two INK shares and $15 cash give a total of $75.',
    {
      holdings: [2, 0, 0],
      cashCents: 1500,
    },
  ],
  'seat-map': [
    'C2 is taken. C3 starts selected at $18.',
    {
      taken: ['C2'],
      picks: ['C3'],
      group: '1',
    },
  ],
  poll: [
    'The poll starts with 10 votes. Vote once to see 11.',
    {
      votes: [4, 5, 1],
    },
  ],
};

export function dataScript(id, event, data = samples[id][1]) {
  const options =
    id === 'tool-call'
      ? `{
  async lookup({ input, signal }) {
    if (signal.aborted || input.edition !== 14) return null
    return { title: 'Blue hour', available: true }
  }
}`
      : JSON.stringify(data, null, 2).replaceAll('<', '\\u003c');
  return `<script type="module">
await customElements.whenDefined('xpui-${id}')
const component = document.getElementById('${id}')
component.configure(${options})
component.addEventListener('${event}', event => {
  console.log(event.detail)
})
</script>`;
}
