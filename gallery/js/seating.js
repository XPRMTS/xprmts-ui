// Row-major order keeps keyboard navigation predictable. Never join across rows.
export const width = 5;
export const seats = Array.from({ length: 25 }, (_, i) => 'ABCDE'[Math.floor(i / width)] + ((i % width) + 1));
export const plans = {
  open: ['A3', 'B1', 'B2', 'B5', 'C5', 'D2', 'D3', 'E4'],
  busy: seats.filter((s) => !['A1', 'A5', 'B2', 'C1', 'D4', 'D5', 'E2'].includes(s)),
  full: seats,
};
export function together(blocked, size) {
  const candidates = [];
  for (let i = 0; i < seats.length; i++) {
    if ((i % width) + size > width) continue;
    const group = seats.slice(i, i + size);
    if (group.some((s) => blocked.includes(s))) continue;
    const dx = (i % width) + (size - 1) / 2 - 2,
      dy = Math.floor(i / width) - 2;
    candidates.push({ group, distance: dx * dx + dy * dy });
  }
  return candidates.sort((a, b) => a.distance - b.distance).map((c) => c.group);
}
export function move(index, key, blocked) {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -width, ArrowDown: width }[key];
  if (!step) return index;
  for (let i = index + step; i >= 0 && i < seats.length; i += step) {
    if (Math.abs(step) === 1 && Math.floor(index / width) !== Math.floor(i / width)) break;
    if (!blocked.includes(seats[i])) return i;
  }
  return index;
}
