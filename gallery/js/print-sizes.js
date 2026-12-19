export const sizes = [8, 12, 16, 20, 24, 28, 32].map((width) => ({ width, height: width * 1.25 }));
export function formatSize(index, unit) {
  const { width, height } = sizes[index];
  const convert = (n) => (unit === 'cm' ? Math.round(n * 25.4) / 10 : n);
  return convert(width) + ' × ' + convert(height);
}
export function stepFor(i, key) {
  if (key === 'Home') return 0;
  if (key === 'End') return sizes.length - 1;
  if (key === 'ArrowUp') return Math.max(0, i - 1);
  if (key === 'ArrowDown') return Math.min(sizes.length - 1, i + 1);
}
