import { support, threadError, sampleResponder } from './chat-threads.js';
import { routeError } from './globe-data.js';
import { snapshot } from './book-snapshot.js';
import { samples } from './tool-samples.js';
import { inputRecipe } from './example-input.js';
import { tickets, chartIssue } from './charts/input.js';
import { openingBook, deliveries, sampleMarket, sampleAlert, sampleCandle } from './recipes.js';
import { marketError } from './market-sessions.js';
import { sessionError } from './alert-session.js';
import { candleError } from './candle-session.js';

const session = { symbol: true, openHour: true, pricesCents: [true] };
const location = { city: true, lat: true, lon: true };
const price = { price: true, size: true };
const schemas = {
  'market-screen': { sessions: [session] },
  'price-alert': { session, thresholdCents: true, direction: true },
  'candlestick-chart': { session: { ...session, rangesCents: [[true]] }, pinIndex: true },
  'order-book': { status: true, bids: [price], asks: [price] },
  globe: { cities: [{ ...location, orders: true }], origin: location },
  chat: {
    threads: [{ id: true, title: true, text: true, reply: true, messages: [{ role: true, content: true }] }],
  },
  chart: { title: true, labels: [true], unit: true, series: [{ name: true, values: [true] }] },
};

// The domain validators check prices, counts and messages. Also check what goes in the file.
function checkKeys(value, shape, path = '') {
  if (shape === true) {
    if (value && typeof value === 'object') throw Error('Check the value at ' + path + '.');
    return;
  }
  if (shape === price && Array.isArray(value)) {
    if (value.length !== 2) throw Error('Use a price and a size at ' + path + '.');
    shape = [true];
  }
  if (!value || typeof value !== 'object' || Array.isArray(shape) !== Array.isArray(value))
    throw Error('Check ' + (path || 'the example') + '.');
  for (const [key, child] of Object.entries(value)) {
    const next = path ? path + '.' + key : key;
    if (!Array.isArray(shape) && !Object.hasOwn(shape, key))
      throw Error('Remove the unknown field ' + next + '.');
    checkKeys(child, Array.isArray(shape) ? shape[0] : shape[key], next);
  }
}

const sessions = {
  'market-screen': [sampleMarket, marketError],
  'price-alert': [sampleAlert, sessionError],
  'candlestick-chart': [sampleCandle, candleError],
};

export function pageInput(row) {
  const recipe = inputFor(row);
  if (recipe) recipe.schema = schemas[row.element?.family === 'chart' ? 'chart' : row.id];
  return recipe;
}

function inputFor({ id, event, element }) {
  if (id === 'data-viewer')
    return {
      sample: samples[id][1].record,
      hint: 'Open any JSON object or array. Saved files include every field, even those you have not opened.',
      validate: (record) => (!record || typeof record !== 'object' ? 'Use an object or array.' : ''),
      options: (record) => ({ record }),
    };
  if (id === 'chat')
    return {
      sample: support,
      hint: 'Each thread streams its supplied reply. Applying data clears the current conversation.',
      validate: (data) =>
        threadError(data) ||
        (data.threads.some((t) => typeof t.reply !== 'string' || !t.reply.trim())
          ? 'Add a sample reply to each thread.'
          : ''),
      options: ({ threads }) => ({ threads, respond: sampleResponder(threads) }),
    };
  if (id === 'globe')
    return {
      sample: deliveries,
      hint: 'List each city with its latitude, longitude and number of orders.',
      validate: routeError,
      options: ({ origin, cities }) => ({ origin, cities }),
    };
  if (id === 'order-book')
    return {
      sample: openingBook,
      hint: 'Each row contains a price and size. Use an empty list for an empty side.',
      validate(data) {
        const result = snapshot(data);
        return result.error && data?.status !== 'error' ? result.message : '';
      },
      options: ({ bids, asks, status }) => ({ bids, asks, status }),
    };
  if (element?.family === 'chart')
    return {
      sample: tickets,
      options: (data) => ({ data }),
      validate: (data) => chartIssue(id, data),
      hint: 'Use two to four series. Each label needs one value per series.',
    };
  if (Object.hasOwn(sessions, id)) {
    const [sample, validate] = sessions[id];
    return { sample, validate, hint: 'Use whole cents for hourly prices. Start and finish on the same day.' };
  }
  if (!samples[id]?.[1]) return;
  const { validate, hint } = inputRecipe(id, event);
  return { sample: samples[id][1], validate, hint };
}

export function parseInput(recipe, text) {
  if (new Blob([text]).size > 65536) throw Error('Keep the JSON under 64 KB.');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error('Check the JSON syntax.');
  }
  if (recipe.schema) checkKeys(data, recipe.schema);
  const problem = recipe.validate(data);
  if (problem) throw Error(problem);
  return data;
}

export function formatInput(data) {
  const text = JSON.stringify(data, null, 2);
  return new Blob([text]).size <= 65536 ? text : JSON.stringify(data);
}
