import { seriesData } from './model.js';

export const tickets = {
  title: 'Tickets by day',
  labels: ['Thu', 'Fri', 'Sat', 'Sun'],
  unit: 'tickets',
  series: [
    { name: 'Online', values: [14, 22, 12, 17] },
    { name: 'Door', values: [6, 9, 11, 8] },
  ],
};

export function chartIssue(id, data) {
  if (!data || !Array.isArray(data.series) || !data.series.every((s) => s && typeof s === 'object'))
    return 'Supply a list of series.';
  if (data.title !== undefined && typeof data.title !== 'string') return 'Use text for the title.';
  try {
    seriesData(data, id === 'chart-reading-line', id === 'step-by-step-total');
  } catch (error) {
    return error.message + '.';
  }
}
