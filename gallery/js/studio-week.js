export const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const hours = [9, 10, 11, 12, 13, 14, 15, 16];
export const time = (h) => (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
export const index = (col, row) => row * days.length + col;

// Derive each preview from the original week, so reversing a drag restores the old cells.
export function paint(week, from, to) {
  const result = new Set(week);
  const width = days.length;
  const x = from % width,
    y = Math.floor(from / width);
  const endX = to % width,
    endY = Math.floor(to / width);
  const erase = week.has(from);
  for (let i = Math.min(x, endX); i <= Math.max(x, endX); i++) {
    for (let j = Math.min(y, endY); j <= Math.max(y, endY); j++) {
      if (erase) result.delete(index(i, j));
      else result.add(index(i, j));
    }
  }
  return result;
}

export function ranges(week) {
  const out = [];
  days.forEach((day, col) => {
    let start;
    for (let row = 0; row <= hours.length; row++) {
      if (row < hours.length && week.has(index(col, row))) start ??= hours[row];
      else if (start !== undefined) {
        out.push({ day, start, end: hours[row - 1] + 1 });
        start = undefined;
      }
    }
  });
  return out;
}
