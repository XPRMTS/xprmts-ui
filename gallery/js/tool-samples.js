// The first check describes something the user can see after pasting the script.
export const samples = {
  'availability-picker': [
    'Use up to 40 unique slot numbers. Monday at 9 is 0, Friday at 9 is 4 and Friday at 16 is 39. The sample shows “Open slots”.',
    { input: { title: 'Open slots', slots: [0, 1, 12, 15] } },
  ],
  'departures-board': [
    'Give three departures with a name, scheduled HH:MM time, delay in minutes (0–720), short platform and five capital letters for the flap display. The sample shows “River line”.',
    {
      input: {
        trains: [
          { name: 'River line', time: '08:27', platform: '02', city: 'PARIS', delayMinutes: 0 },
          { name: 'Coast line', time: '09:45', platform: '09', city: 'GENOA', delayMinutes: 12 },
          { name: 'Hill line', time: '11:00', platform: '10', city: 'TURIN', delayMinutes: 0 },
        ],
      },
    },
  ],
  'charging-status': [
    'Use an initial percentage, a connected flag and a limit from 60–100 in steps of five. Snapshots stay fixed until you send another update. The sample shows “85%”.',
    { input: { percent: 33, connected: false, limit: 85 } },
  ],
  'activity-landscape': [
    'Give seven days from Monday, each with 24 whole hourly counts starting at midnight. The sample shows “Peak at 13:00”.',
    {
      input: {
        orders: [
          [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 101, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 102, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 103, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 104, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 105, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 106, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        ],
      },
    },
  ],
  'table-with-inner-rows': [
    'Use 1–12 named orders. Give each 1–20 line items with a label and whole dollar amount. The sample shows “Edition A”.',
    {
      input: {
        orders: [
          {
            name: 'Edition A',
            items: [
              { label: 'Giclee', usd: 32 },
              { label: 'Mat', usd: 8 },
            ],
          },
          { name: 'Edition B', items: [{ label: 'Ink', usd: 13 }] },
        ],
      },
    },
  ],
  'branch-history': [
    'Give five revision titles and two branch names. Revisions alternate between the main and trial branches. The sample shows “Original”.',
    {
      input: {
        revisions: ['Original', 'Solid fill', 'Change type', 'Trim', 'Merge'],
        branches: ['Base', 'Trial'],
      },
    },
  ],
  'network-graph': [
    'Use five distinct names up to four letters. Each connection pairs two different indexes from 0 to 4. The sample shows “Amy”.',
    {
      input: {
        people: ['Amy', 'Lee', 'Ira', 'Tom', 'Ali'],
        links: [
          [0, 1],
          [1, 3],
          [2, 4],
        ],
      },
    },
  ],
  'build-your-own-plan': [
    'Give a monthly base charge and three named extras in whole dollars. The sample shows “Ink”.',
    { input: { base: 12, labels: ['Ink', 'Frames', 'Paper'], fees: [7, 20, 4] } },
  ],
  'account-health': [
    'Use three account names and three percentages per account for renewals, activity and on-time payment. The sample shows “Proof”.',
    {
      input: {
        accounts: ['Proof', 'North', 'Field'],
        metrics: [
          [96, 31, 5],
          [90, 90, 90],
          [0, 0, 0],
        ],
      },
    },
  ],
  'price-forecast': [
    'Use whole dollars today and estimates with symmetric spreads at 7, 14 and 30 days. The intermediate curve is illustrative. The sample shows “Frame cost”.',
    { input: { title: 'Frame cost', today: 65, estimates: [53, 48, 50], spreads: [2, 4, 8] } },
  ],
  'row-of-numbers': [
    'For 7 days, 30 days and a year, give prior and current visits, orders and prints. Ratios with a zero denominator show N/A. The sample shows “120”.',
    {
      input: {
        periods: [
          [
            [20, 2, 4],
            [120, 3, 7],
          ],
          [
            [50, 2, 4],
            [150, 3, 7],
          ],
          [
            [100, 2, 4],
            [200, 3, 7],
          ],
        ],
      },
    },
  ],
  map: [
    'Give three places, addresses and separated pin positions in percentages from 15 to 85 on the illustration. The sample shows “East bank”.',
    {
      input: {
        title: 'East bank',
        labels: ['Cafe', 'Pool', 'Park'],
        positions: [
          [20, 40],
          [50, 20],
          [76, 64],
        ],
        addresses: ['2 King Way', '14 Maple', '11 Court'],
      },
    },
  ],
  'customer-map': [
    'Give an edition, three collector aliases and their whole print counts. The sample shows “Summer”.',
    { input: { edition: 'Summer', labels: ['Ana', 'Ben', 'Lou'], prints: [10, 0, 15] } },
  ],
  'live-visitors': [
    'Supply three sections and the last 17 one-second counts per section, oldest first. Configure again for a new snapshot. The sample shows “Home”.',
    {
      input: {
        labels: ['Home', 'Blog', 'Work'],
        counts: [
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
          [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
          [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
        ],
        end: '10:30:00',
      },
    },
  ],
  'flow-chart': [
    'Give three short source names up to six letters and shipped order counts. The sample shows “100 shipped”.',
    { input: { labels: ['Web', 'Kiosk', 'Store'], orders: [30, 20, 50] } },
  ],
  'flows-between-groups': [
    'Give counts for A to B, B to A and B to B. A to A is fixed at zero. The sample shows “31”.',
    { input: { transfers: [31, 10, 14] } },
  ],
  'data-flow-drawing': [
    'Supply the CSV label and decreasing or equal counts for rows read, unique rows and saved rows. The sample shows “Orders”.',
    { input: { file: 'Orders', counts: [120, 100, 98] } },
  ],
  'call-insights': [
    'Give two names, 17 consecutive 15-second speaker IDs (1 or 2) and three notes for the call and each speaker. The sample shows “Hold the release.”.',
    {
      input: {
        speakers: ['Ray', 'June'],
        turns: [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1],
        notes: ['Hold the release.', 'Check the mix.', 'One more take.'],
      },
    },
  ],
  calendar: [
    'Give a Monday date, HH:MM time and booked and blocked day indexes from Monday 0 to Sunday 6. The sample shows “14:00”.',
    { input: { monday: '2026-06-29', time: '14:00', booked: 2, blocked: [3, 4] } },
  ],
  'expanding-status-window': [
    'Give a job, detail, percent and seconds left. New snapshots replace the sample timer. The sample shows “Mixdown”.',
    { input: { job: 'Mixdown', detail: 'Side A', percent: 62, seconds: 27 } },
  ],
  'model-details': [
    'Supply three models with roles, context sizes in tokens and prices in cents per million input tokens. The sample shows “Pine”.',
    {
      input: {
        labels: ['Pine', 'Elm', 'Ash'],
        roles: ['Chat', 'Speech', 'Code'],
        context: [8000, 4000, 16000],
        cents: [42, 0, 120],
      },
    },
  ],
  'patient-details': [
    'Use three fictional aliases with ages, times, visit types and contact preferences. Keep private records out of downloads. The sample shows “Dee”.',
    {
      input: {
        labels: ['Dee', 'Moe', 'Rue'],
        ages: [18, 48, 72],
        times: ['Wed 12:00', 'Thu 13:00', 'Fri 14:00'],
        visits: ['Intake', 'Review', 'Check'],
        contact: ['Text', 'Call', 'Email'],
      },
    },
  ],
  'result-cards': [
    'Give three result titles with a source, passage and note for each. The sample shows “Ink”.',
    {
      input: {
        labels: ['Ink', 'Press', 'Cut'],
        results: [
          ['Manual 1', 'Load paper', 'Feed flat'],
          ['Manual 2', 'Press slowly', 'Inspect the edges'],
          ['Manual 3', 'Cut twice', 'Use the guides'],
        ],
      },
    },
  ],
  'tournament-bracket': [
    'Supply four teams and zero to three winner indexes for the first semifinal, second semifinal and final. The sample shows “Red”.',
    { input: { teams: ['Red', 'Blue', 'Grey', 'Gold'], winners: [0, 2] } },
  ],
  'conversation-thread': [
    'Supply a title and 1–30 alternating messages. Set unread to the number of trailing unread messages. The sample shows “Ticket 32”.',
    { input: { title: 'Ticket 32', messages: ['New proof', 'Looks good', 'Send it'], unread: 2 } },
  ],
  'explained-number': [
    'Give new orders, repeat orders and returns. The total subtracts returns. The sample shows “Net +45”.',
    { input: { counts: [36, 18, 9] } },
  ],
  'sourced-draft': [
    'Give three groups of claim, supporting text and citation. The sample shows “Juniper”.',
    {
      input: {
        claims: [
          ['Juniper', 'Juniper wood', 'Order 1'],
          ['Ten runs', '10', 'Sheet 2'],
          ['June', 'June 2', 'Log 3'],
        ],
      },
    },
  ],
  'heart-rate': [
    'Give a start time and 2–240 one-minute BPM samples. The trace shows the recorded trend. The sample shows “07:00”.',
    { input: { start: '07:00', bpm: [72, 73, 77, 78, 72, 70] } },
  ],
  'billing-overview': [
    'Give three monthly print counts and labels, a positive allowance and whole dollar base and unit prices. The sample shows “Jan”.',
    { input: { labels: ['Jan', 'Feb', 'Mar'], base: 14, price: 3, limit: 80, prints: [0, 34, 68] } },
  ],
  'forecast-card': [
    'Use percentages totaling 100 and quotes in cents for rain, sun, snow and fog. The sample shows “12%”.',
    { input: { percent: [12, 50, 30, 8], quotes: [11, 52, 24, 13] } },
  ],
  'currency-swap': [
    'Give three distinct three-letter codes, rates per USD from 0.0001 to 100000 and a timestamp. The sample shows “09:30 UTC”.',
    { input: { asOf: '09:30 UTC', currencies: ['JPY', 'AUD', 'CHF'], rates: [152.7, 1.47, 0.87] } },
  ],
  'feedback-board': [
    'Supply a topic and up to 24 unique short requests. The sample shows “More venues”.',
    { input: { topic: 'Events', requests: ['More venues', 'Longer sets'] } },
  ],
  'search-results-page': [
    'Give 1–40 rows with a unique name, category and detail. The sample shows “Cove”.',
    {
      input: {
        rows: [
          ['Cove', 'Poster', 'A2, unframed'],
          ['Day', 'Photograph', 'Two editions'],
        ],
      },
    },
  ],
  'team-directory-page': [
    'Give 1–40 rows with a unique name, category and detail. The sample shows “Nia Day”.',
    {
      input: {
        rows: [
          ['Nia Day', 'Audio', 'Nia · Stage 1 · Ext 20'],
          ['Jay Kim', 'Lights', 'Jay · Stage 2 · Ext 32'],
        ],
      },
    },
  ],
  dashboard: [
    'Give visits, orders and 12 print counts for each of week, month and year. The sample shows “990”.',
    {
      input: {
        visits: [990, 820, 799],
        orders: [12, 15, 26],
        prints: [
          [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
          [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
          [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
        ],
      },
    },
  ],
  'project-timeline': [
    'Give a month and three tasks with deadlines from day 1 through 10. The sample shows “Mix”.',
    { input: { month: 'Sep', labels: ['Plan', 'Mix', 'Deliver'], days: [1, 6, 9] } },
  ],
  'people-overview-page': [
    'Give three day names and four people. Shifts use whole hours from 9 to 18 or null for away. The sample shows “Dar”.',
    {
      input: {
        labels: ['Tue', 'Wed', 'Thu'],
        people: ['Dar', 'Jon', 'Kit', 'Mae'],
        shifts: [
          [[9, 12], [10, 17], null, [13, 17]],
          [[9, 12], [10, 17], null, [13, 17]],
          [[9, 12], [10, 17], null, [13, 17]],
        ],
      },
    },
  ],
  'invoice-page': [
    'Give the recipient, a single line item, a whole dollar unit price and quantity from 1–12. The sample shows “Orbit Press”.',
    { input: { recipient: 'Orbit Press', item: 'Booklet', price: 36, quantity: 4 } },
  ],
  'paper-order': [
    'Supply cash in cents and three unique symbols with whole shares and nine hourly prices in cents. Orders stay local. The sample shows “ARC”.',
    {
      input: {
        cashCents: 95000,
        quotes: [
          { symbol: 'ARC', shares: 0, pricesCents: [2000, 2025, 2050, 2075, 2100, 2125, 2150, 2175, 2200] },
          { symbol: 'SKY', shares: 1, pricesCents: [2012, 2037, 2062, 2087, 2112, 2137, 2162, 2187, 2212] },
          { symbol: 'FOX', shares: 2, pricesCents: [2024, 2049, 2074, 2099, 2124, 2149, 2174, 2199, 2224] },
        ],
      },
    },
  ],
  'trading-calendar': [
    'Give a starting month and three lists of weekday net cents from the first weekday onward. Enter zero for a closed weekday. The sample shows “October”.',
    {
      input: {
        start: '2025-10',
        ledger: [
          [2320, -1234, 3400],
          [123, -4500, 0],
          [0, 7800],
        ],
      },
    },
  ],
  'red-pen-notes': [
    'Interleave four plain text passages with three edits. Give each original, replacement and reason. The sample shows “After the storm”.',
    {
      input: {
        title: 'After the storm',
        parts: ['We saw ', ' stars in a ', ' sky over the ', ' tonight.'],
        edits: [
          ['tow', 'two', 'Spelling'],
          ['blue', 'clear', 'Color'],
          ['seaa', 'sea', 'Spelling'],
        ],
      },
    },
  ],
  'decoding-text': [
    'Enter a word with up to seven English letters. The sample shows “ECHO decoded”.',
    { input: { word: 'Echo' } },
  ],
  'word-behind-mist': [
    'Enter a word with up to seven English letters. The sample shows “ECHO”.',
    { input: { word: 'Echo' } },
  ],
  'word-that-keeps-heat': [
    'Enter a word with up to seven English letters. The sample shows “E”.',
    { input: { word: 'Echo' } },
  ],
  'hidden-text': [
    'Give a question and short answer. This only hides the answer visually. The sample shows “Which lake”.',
    { input: { question: 'Which lake is deepest?', answer: 'Lake Baikal' } },
  ],
  'struck-headline': [
    'Supply a headline and three different endings. The sample shows “Find your”.',
    { input: { line: 'Find your', words: ['sound', 'voice', 'rhythm'] } },
  ],
  'text-shimmer': [
    'Give three short stage labels ending with the completed state. The sample shows “Reading files”.',
    { input: { stages: ['Reading files', 'Building tracks', 'Mix ready'] } },
  ],
  'round-menu': [
    'Give four unique paper finishes. The sample shows “Satin”.',
    { input: { finishes: ['Satin', 'Rag', 'Soft', 'Linen'] } },
  ],
  'terminal-replay': [
    'Use six sanitized log lines and a delay of 100–5000 ms. Text never runs. The sample shows “$ npm test”.',
    { input: { lines: ['$ npm test', 'Read files', 'Test 1', 'Test 2', 'Pass', 'Done'], intervalMs: 550 } },
  ],
  'code-diff': [
    'Supply a label and pairs of original and new pixel values for corner radius and padding. The sample shows “Sale”.',
    { input: { label: 'Sale', radius: [6, 16], padding: [5, 12] } },
  ],
  'private-data-mask': [
    'Use fictional values only. The browser retains the unmasked name, email and order number. The sample shows “Name”.',
    { input: { name: 'Example Artist', email: 'artist@example.org', order: '#991' } },
  ],
  'mentions-and-commands': [
    'Include at least one @name and one /command. Use letters, digits, underscores or hyphens. The sample shows “@Ivy”.',
    { input: { entries: ['@Ivy', '@Noel', '/approve', '/archive'] } },
  ],
  'menu-bar': [
    'Give three menus with three distinct commands each. Listen for the selected command. The sample shows “Load”.',
    {
      input: {
        labels: ['Set', 'Song', 'Mix'],
        commands: [
          ['Load', 'Save', 'Delete'],
          ['Mark', 'Jump', 'Loop'],
          ['Solo', 'Mute', 'Reset'],
        ],
      },
    },
  ],
  autocomplete: [
    'Give a sentence with at least two words separated by a space. The sample shows “me at six”.',
    { input: { sentence: 'Meet me at six.' } },
  ],
  'automation-step': [
    'Give a trigger and three different action names. Listen for the ordered steps. The sample shows “On Save”.',
    { input: { labels: ['Render', 'Check', 'Send'], trigger: 'Save' } },
  ],
  'how-a-model-picks-experts': [
    'Supply three tasks with tokens and three expert names. Each task has three integer weights totaling 100. The sample shows “riff”.',
    {
      input: {
        labels: ['Audio', 'Code', 'Prose'],
        tokens: ['riff', 'def', 'edit'],
        groups: ['Sound', 'Logic', 'Word'],
        weights: [
          [60, 30, 10],
          [10, 80, 10],
          [15, 5, 80],
        ],
      },
    },
  ],
  'how-an-agent-loops': [
    'Give a task, its missing value, a question and reply, and three stage descriptions. The sample shows “Pod 03”.',
    {
      input: {
        ref: 'Pod 03',
        item: 'Interview',
        value: 'WAV',
        question: 'Which format?',
        reply: 'WAV please.',
        notes: ['Missing file format.', 'Ask the producer.', 'WAV is supported.'],
      },
    },
  ],
  'how-drafting-ahead-works': [
    'Supply three draft tokens and a correction to the final token. The sample shows “blue”.',
    { input: { tokens: ['one', 'blue', 'sky'], replacement: 'bird' } },
  ],
  'falling-words': [
    'Supply four short words in reading order. The sample shows “music”.',
    { input: { words: ['Turn', 'up', 'the', 'music'] } },
  ],
  'share-button': [
    'Give an HTTPS URL without credentials, a heading and an email message. The sample shows “Listen”.',
    { input: { url: 'https://example.org/audio', title: 'Listen', message: 'Our latest track' } },
  ],
  'smooth-scroll': [
    'Give three section titles and the matching passages. The sample shows “Intro”.',
    {
      input: {
        labels: ['Intro', 'Verse', 'Hook'],
        lines: ['Play the first loop.', 'Add vocals.', 'Bring in the band.'],
      },
    },
  ],
  'scroll-manifesto': [
    'Give three section titles and the matching passages. The sample shows “Intro”.',
    {
      input: {
        labels: ['Intro', 'Verse', 'Hook'],
        lines: ['Play the first loop.', 'Add vocals.', 'Bring in the band.'],
      },
    },
  ],
  'code-beneath-the-page': [
    'Give a title, visible caption and source excerpt. The excerpt displays as text. The sample shows “Live”.',
    { input: { title: 'Track', caption: 'Live', source: '<strong>Live</strong>' } },
  ],
  'how-a-web-address-is-found': [
    'Give a host name and IPv4 address for the walkthrough. It makes no network requests. The sample shows “mix.example”.',
    { input: { host: 'mix.example', ip: '192.0.2.17' } },
  ],
  'personal-note': [
    'Give a subject, recipient, sender and short message. The sample shows “Thanks”.',
    { input: { subject: 'Thanks', recipient: 'Luna', fromName: 'Ace', message: 'Loved your gig.' } },
  ],
  'how-a-backup-region-takes-over': [
    'Give distinct primary and backup regions. This walkthrough sends no traffic. The sample shows “Austin”.',
    { input: { regions: ['Austin', 'Dallas'] } },
  ],
  'onboarding-drawing': [
    'Give a greeting, completion message, label, two radii from 5–90 and 4–48 rings. The sample shows “Ready to mix?”.',
    { input: { title: 'Ready to mix?', done: 'Mixer ready', label: 'Orbit', radii: [75, 41], rings: 19 } },
  ],
  'how-a-card-payment-travels': [
    'Give a fictional item, amount in cents and receipt reference. This walkthrough never charges a card. The sample shows “Album”.',
    { input: { item: 'Album', amountCents: 1350, receipt: 'R-18' } },
  ],
  'team-introduction': [
    'Give three names. Match each to a role, short bio and specialty. The sample shows “Mika”.',
    {
      input: {
        labels: ['Mika', 'Kai', 'Liam'],
        records: [
          ['Producer', 'I make loops.', 'Beats'],
          ['Writer', 'I write lyrics.', 'Poems'],
          ['Singer', 'I sing.', 'Vocals'],
        ],
      },
    },
  ],
  'help-center': [
    'Give a title and up to 30 unique questions with categories and answers. The sample shows “File types”.',
    {
      input: {
        title: 'Audio help',
        items: [
          ['File types', 'Formats', 'Upload WAV or FLAC.'],
          ['How long?', 'Limits', 'Up to five minutes.'],
        ],
      },
    },
  ],
  'credits-roll': [
    'Give a title and 1–16 roles and matching contributor names. The sample shows “On tour”.',
    {
      input: {
        title: 'On tour',
        roles: ['Lighting', 'Audio', 'Crew', 'Keys'],
        names: ['Jay', 'Nia', 'Luna', 'Will'],
      },
    },
  ],
  'video-chapters': [
    'Choose a local video on the page. Give three chapter names and increasing whole seconds starting at zero. The sample shows “Setup”.',
    { input: { labels: ['Setup', 'Take', 'Outro'], seconds: [0, 12, 31] } },
  ],

  'uptime-history': [
    'Start on a UTC date (YYYY-MM-DD). Use 1–3 unique service names up to 24 characters. For the same 1–31 days, give each service 0–1440 whole minutes down per day. Use null for missing days. Next incident selects February 29 with 36 minutes down.',
    {
      start: '2024-02-26',
      services: [
        { name: 'Playback', minutes: [0, 0, null, 36, 0, 0, 0] },
        { name: 'Uploads', minutes: [0, 0, 0, 0, 0, 12, 0] },
      ],
    },
  ],
  'activity-calendar': [
    'Start on a YYYY-MM-DD date. Give 1–1,096 daily counts up to 9,999,999. Use null for missing reports and 0 for quiet days. Peak selects February 29 with 12 commits.',
    {
      start: '2024-02-05',
      unit: 'Commits',
      counts: [2, 3, 0, 1, 5, 0, 0, 4, 0, 6, 3, 1, null, 2, 4, 7, 3, 9, 2, 0, 2, 4, 6, 0, 12],
    },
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
