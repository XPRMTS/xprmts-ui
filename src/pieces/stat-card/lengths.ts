/**
 * What a number says as a quantity, from the way you wrote it: "1,284,930", "12.5", "1.284,93". A separator followed by three digits is
 * a thousands mark, unless it is the other kind of mark that already stood before it. Not a number: `NaN`.
 */
export function valueOf(text: string): number {
  const written = text.replace(/[^\d.,]/g, "");
  if (!/\d/.test(written)) return Number.NaN;
  const last = Math.max(written.lastIndexOf("."), written.lastIndexOf(","));
  if (last < 0) return Number(written);
  const before = written.slice(0, last);
  const isDecimal = written.length - last - 1 !== 3 || (/[.,]/.test(before) && !before.includes(written[last]!));
  return Number(before.replace(/[.,]/g, "") + (isDecimal ? "." : "") + written.slice(last + 1));
}

/** How long each of two bars is, from 0 to 1: the larger value is the whole width, the other is true to it. Nothing to show: 0 and 0. */
export function lengthsOf(now: string, earlier: string): { readonly now: number; readonly was: number } {
  const [a, b] = [valueOf(now), valueOf(earlier)];
  if (!(a > 0 && b > 0 && Number.isFinite(a) && Number.isFinite(b))) return { now: 0, was: 0 };
  const most = Math.max(a, b);
  return { now: Number((a / most).toFixed(4)), was: Number((b / most).toFixed(4)) };
}
