import * as contracts from './contracts.js';
const formats = {
  'availability-picker': contracts.availability_picker,
  'departures-board': contracts.departures_board,
  'charging-status': contracts.charging_status,
  'activity-landscape': contracts.activity_landscape,
  'table-with-inner-rows': contracts.table_with_inner_rows,
  'branch-history': contracts.branch_history,
  'network-graph': contracts.network_graph,
  'build-your-own-plan': contracts.build_your_own_plan,
  'account-health': contracts.account_health,
  'price-forecast': contracts.price_forecast,
  'row-of-numbers': contracts.row_of_numbers,
  map: contracts.map,
  'customer-map': contracts.customer_map,
  'live-visitors': contracts.live_visitors,
  'flow-chart': contracts.flow_chart,
  'flows-between-groups': contracts.flows_between_groups,
  'data-flow-drawing': contracts.data_flow_drawing,
  'call-insights': contracts.call_insights,
  calendar: contracts.calendar,
  'expanding-status-window': contracts.expanding_status_window,
  'model-details': contracts.model_details,
  'patient-details': contracts.patient_details,
  'result-cards': contracts.result_cards,
  'tournament-bracket': contracts.tournament_bracket,
  'conversation-thread': contracts.conversation_thread,
  'explained-number': contracts.explained_number,
  'sourced-draft': contracts.sourced_draft,
  'heart-rate': contracts.heart_rate,
  'billing-overview': contracts.billing_overview,
  'forecast-card': contracts.forecast_card,
  'currency-swap': contracts.currency_swap,
  'feedback-board': contracts.feedback_board,
  'search-results-page': contracts.search_results_page,
  'team-directory-page': contracts.team_directory_page,
  dashboard: contracts.dashboard,
  'project-timeline': contracts.project_timeline,
  'people-overview-page': contracts.people_overview_page,
  'invoice-page': contracts.invoice_page,
  'paper-order': contracts.paper_order,
  'trading-calendar': contracts.trading_calendar,
  'red-pen-notes': contracts.red_pen_notes,
  'decoding-text': contracts.decoding_text,
  'word-behind-mist': contracts.word_behind_mist,
  'word-that-keeps-heat': contracts.word_that_keeps_heat,
  'hidden-text': contracts.hidden_text,
  'struck-headline': contracts.struck_headline,
  'text-shimmer': contracts.text_shimmer,
  'round-menu': contracts.round_menu,
  'terminal-replay': contracts.terminal_replay,
  'code-diff': contracts.code_diff,
  'private-data-mask': contracts.private_data_mask,
  'mentions-and-commands': contracts.mentions_and_commands,
  'menu-bar': contracts.menu_bar,
  autocomplete: contracts.autocomplete,
  'automation-step': contracts.automation_step,
  'how-a-model-picks-experts': contracts.how_a_model_picks_experts,
  'how-an-agent-loops': contracts.how_an_agent_loops,
  'how-drafting-ahead-works': contracts.how_drafting_ahead_works,
  'falling-words': contracts.falling_words,
  'share-button': contracts.share_button,
  'smooth-scroll': contracts.smooth_scroll,
  'scroll-manifesto': contracts.scroll_manifesto,
  'code-beneath-the-page': contracts.code_beneath_the_page,
  'how-a-web-address-is-found': contracts.how_a_web_address_is_found,
  'personal-note': contracts.personal_note,
  'how-a-backup-region-takes-over': contracts.how_a_backup_region_takes_over,
  'onboarding-drawing': contracts.onboarding_drawing,
  'how-a-card-payment-travels': contracts.how_a_card_payment_travels,
  'team-introduction': contracts.team_introduction,
  'help-center': contracts.help_center,
  'credits-roll': contracts.credits_roll,
  'video-chapters': contracts.video_chapters,
};
import { ledgerIssue } from './print-ledger.js';
import { volumeProfile } from './trade-volume.js';
import { scenarioIssue } from './scenarios.js';
import { dataScript, samples } from './tool-samples.js';

import * as checks from './record-inputs.js';
const recordChecks = {
  'uptime-history': checks.uptime,
  'activity-calendar': checks.activity,
  'editable-data-grid': checks.inventory,
  'savings-target': checks.savings,
  'budget-against-actual': checks.expenses,
  'dividend-income': checks.dividends,
  'pivot-table': checks.pivot,
  'funnel-chart': checks.funnel,
  'busiest-days': checks.weekly,
  'retention-by-group': checks.retention,
  'radar-chart': checks.radar,
  'server-rack': checks.servers,
  'weather-card': checks.weather,
  'reply-speed-readout': checks.speed,
  'clap-button': checks.applause,
  'shortcut-recorder': checks.shortcut,
  'world-clock': checks.clock,
  'qr-code': checks.destination,
  'chat-message': checks.message,
  'emoji-picker': checks.reaction,
  'sentence-scheduler': checks.schedule,
};

// Check the editable example before it can replace the last working preview.
const emptyLists = new Set([
  'sources',
  'files',
  'taken',
  'picks',
  'versions',
  'models',
  'suites',
  'tests',
  'limits',
  'spans',
]);
const triples = new Set(['scores', 'votes', 'holdings']);
function issue(value, sample, path, field) {
  if (Array.isArray(sample)) {
    if (!Array.isArray(value)) return 'Use a list for ' + path + '.';
    if (!value.length && !emptyLists.has(field)) return 'Add an entry to ' + path + '.';
    if (triples.has(field) && value.length !== 3) return 'Use three numbers for ' + path + '.';
    for (const [i, item] of value.entries()) {
      const problem = issue(item, sample[0], path + '[' + i + ']', field);
      if (problem) return problem;
    }
  } else if (typeof sample === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      return 'Use an object for ' + (path || 'the example') + '.';
    for (const [key, shape] of Object.entries(sample)) {
      const location = path ? path + '.' + key : key;
      if (!Object.hasOwn(value, key)) return 'Add ' + location + '.';
      const problem = issue(value[key], shape, location, key);
      if (problem) return problem;
    }
    for (const key of Object.keys(value)) {
      if (Object.hasOwn(sample, key)) continue;
      if (field === 'records' && key === 'alt' && typeof value[key] === 'string') continue;
      if (field === 'models' && ['vision', 'tools'].includes(key) && typeof value[key] === 'boolean')
        continue;
      if (field === 'limits' && key === 'tokenReset' && typeof value[key] === 'string' && value[key].trim())
        continue;
      if (field === 'limits' && key === 'tokensLeft' && Number.isSafeInteger(value[key]) && value[key] >= 0)
        continue;
      if (
        field === 'tests' &&
        ['error', 'actual', 'location'].includes(key) &&
        typeof value[key] === 'string'
      )
        continue;
      return 'Remove the unknown field ' + key + '.';
    }
  } else if (typeof sample === 'number') {
    if (field === 'loss' || field === 'validation')
      return Number.isFinite(value) && value >= 0 && value <= 10000
        ? undefined
        : 'Use a loss from 0 to 10,000.';
    if (!Number.isSafeInteger(value) || (value < 0 && field !== 'fundingBps' && field !== 'degrees'))
      return 'Use a nonnegative whole number for ' + path + '.';
    if (field === 'limit' && value === 0) return 'Set ' + path + ' above zero.';
    if (field === 'scores' && value > 100) return 'Use scores from 0 to 100.';
  } else if (typeof value !== typeof sample) {
    return 'Check ' + path + '. Use ' + (typeof sample === 'boolean' ? 'true or false.' : 'text.');
  } else if (typeof value === 'string' && !value.trim()) return 'Enter text for ' + path + '.';
}

export function inputRecipe(id, event) {
  const [hint, sample] = samples[id];
  return {
    label: 'Example JSON',
    rows: 12,
    noun: 'example',
    samples: [sample],
    hint: 'Edit the sample values to try your own data. ' + hint,
    prompt: 'Try the preview to see the event.',
    script: (data) => dataScript(id, event, data),
    validate(data) {
      if (Object.hasOwn(formats, id)) {
        if (!data || Object.keys(data).length !== 1 || !contracts.accepts(data.input, formats[id]))
          return 'Check input. ' + hint;
        return;
      }
      const input =
        id === 'chart-base' && Array.isArray(data?.values)
          ? { ...data, values: data.values.map((v) => (v === null ? 0 : v)) }
          : data;
      if (recordChecks[id]) {
        if (!data || typeof data !== 'object' || Array.isArray(data)) return 'Use a JSON object.';
        const error = recordChecks[id](data);
        if (error) return error;
      }
      let checked = input;
      if (id === 'activity-calendar') checked = { ...data, counts: data.counts.map((n) => n ?? 0) };
      if (id === 'uptime-history')
        checked = {
          ...data,
          services: data.services.map((row) => ({ ...row, minutes: row.minutes.map((n) => n ?? 0) })),
        };
      const problem = issue(checked, sample, '');
      if (problem) return problem;
      if (id === 'ask-your-data') return ledgerIssue(data.orders);
      if (
        id === 'trial-countdown' &&
        (!Number.isFinite(Date.parse(data.endsAt)) ||
          new Date(data.endsAt).toISOString().replace('.000Z', 'Z') !== data.endsAt)
      )
        return 'Use a UTC date and time like 2027-03-15T16:00:00Z.';
      if (
        id === 'star-field' &&
        (data.points.length < 2 ||
          data.points.length > 100 ||
          data.points.some(
            (pair) => pair.length !== 2 || pair[0] > 372 || pair[0] < 8 || pair[1] > 220 || pair[1] < 8,
          ))
      )
        return 'Use 2 to 100 points. Keep x from 8 to 372 and y from 8 to 220.';
      if (
        id === 'chart-base' &&
        (data.labels.length < 2 ||
          data.labels.length > 100 ||
          data.labels.length !== data.values.length ||
          !data.values.some(Number.isFinite) ||
          data.values.some((v) => v > 1000000000))
      )
        return 'Match 2 to 100 labels with counts up to a billion. Use null for gaps and include at least one count.';
      if (id === 'traveling-spark' && data.progress > 100) return 'Use progress from 0 to 100.';
      if (id === 'leaning-letters' && [...data.title.toUpperCase()].length > 12)
        return 'Use up to 12 letters.';
      if (id === 'mascot' && !['waiting', 'complete', 'idle'].includes(data.task))
        return 'Use waiting, complete or idle.';
      if (id === 'code-review' && (data.lines.length > 30 || data.firstLine < 1 || data.firstLine > 1000000))
        return 'Use at most 30 lines and a starting line from 1 to 1,000,000.';
      if (
        id === 'question-card' &&
        (data.choices.length < 2 ||
          data.choices.length > 4 ||
          new Set(data.choices).size !== data.choices.length)
      )
        return 'Supply two to four distinct answers.';
      if (
        id === 'ai-use-profile' &&
        (data.year < 1000 ||
          data.year > 9999 ||
          data.months.length !== 3 ||
          data.months.some((row) => row.length !== 12 || row.some((value) => value > 1e9)))
      )
        return 'Set a four-digit year and supply three rows of 12 monthly counts up to one billion.';
      if (id === 'ai-table-column' && data.prints.length > 50) return 'Use up to 50 print records.';
      if (id === 'ai-tool-servers' && data.checks.length !== 3)
        return 'Add one check each for Catalog, Calendar and Files.';
      if (id === 'answer-page' && (data.passages.length < 2 || data.passages.length > 4))
        return 'Supply two to four supporting passages.';
      if (
        id === 'feature-voting' &&
        (data.features.length > 10 ||
          data.budget < 1 ||
          data.budget > data.features.length ||
          new Set(data.features.map((f) => f.name)).size !== data.features.length ||
          data.features.some((f) => f.votes > 999999))
      )
        return 'Use up to ten distinct features with fewer than a million votes. Set the budget between one and the number of features.';
      if (id === 'volume-by-price') {
        try {
          volumeProfile(data);
        } catch (error) {
          return error.message;
        }
      }
      if (id === 'prize-wheel' && data.winner > 7) return 'Use a winning index from 0 to 7.';
      if (
        id === 'effort-slider' &&
        !/^(low,medium(,high)?|low,high|medium,high)$/.test(data.levels.join(','))
      )
        return 'Choose two or three levels from low, medium and high in that order.';
      if (id === 'training-run' && (data.epochs.length < 2 || data.epochs.length > 200))
        return 'Use 2–200 epochs.';
      if (
        id === 'how-caching-works' &&
        (data.blocks.length > 16 || data.blocks.some((b) => b.tokens < 1 || b.tokens > 10000000))
      )
        return 'Use up to 16 blocks of 1 to 10 million tokens each.';
      const invalid = scenarioIssue(id, data);
      if (invalid) return invalid;
      if (id === 'seat-map') {
        if (!['1', '2', '3'].includes(data.group)) return 'Use a group size of 1, 2 or 3.';
        const seats = data.taken.concat(data.picks);
        if (seats.some((seat) => !/^[A-E][1-5]$/.test(seat))) return 'Use rows A to E and seats 1 to 5.';
        if (new Set(seats).size !== seats.length) return 'List each seat once.';
      }
      for (const key of ['models', 'versions', 'memories']) {
        const rows = data[key];
        if (rows && new Set(rows.map((r) => r.id)).size !== rows.length)
          return 'Give each entry a unique id.';
      }
    },
  };
}
