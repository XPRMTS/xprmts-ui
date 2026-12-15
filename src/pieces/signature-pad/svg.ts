import { emptyStroke, outline, type Outline, type Stroke } from "./pen.ts";

/** A curve through the corners of an outline, for the file: a tenth of the corners, and as smooth. */
class Words implements Outline {
  d = "";
  private at: number[] = [];
  private readonly unit: number;
  constructor(unit: number) { this.unit = unit; }
  moveTo(x: number, y: number): void { this.at = [x * this.unit, y * this.unit]; }
  lineTo(x: number, y: number): void { this.at.push(x * this.unit, y * this.unit); }
  arc(x: number, y: number, r: number): void {
    const a = this.n(r * this.unit), b = this.n(2 * r * this.unit);
    this.d += `M${this.n((x + r) * this.unit)} ${this.n(y * this.unit)}a${a} ${a} 0 1 1-${b} 0a${a} ${a} 0 1 1 ${b} 0z`;
    this.at = [];
  }
  closePath(): void {
    const { at } = this, n = at.length / 2;
    if (!n) return;
    const p = (i: number, k: number): number => at[((i + n) % n) * 2 + k]!;
    let x = +this.n(at[0]!), y = +this.n(at[1]!);
    this.d += `M${x} ${y}c`;
    for (let i = 0; i < n; i++) {
      const to = [0, 1].flatMap((half) => [0, 1].map((k) => half ? p(i + 1, k) - (p(i + 2, k) - p(i, k)) / 6 : p(i, k) + (p(i + 1, k) - p(i - 1, k)) / 6)).concat(p(i + 1, 0), p(i + 1, 1));
      const said = to.map((v, k) => this.n(v - (k % 2 ? y : x)));
      this.d += said.map((word, k) => (k || i) && !word.startsWith("-") ? ` ${word}` : word).join("");
      x = +(x + +said[4]!).toFixed(2); y = +(y + +said[5]!).toFixed(2);
    }
    this.d += "z";
    this.at = [];
  }
  private n(v: number): string { return String(Math.round(v * 100) / 100).replace(/^(-?)0\./, "$1."); }
}

/** As few places as still show every bend. */
function fewer(s: Stroke): Stroke {
  const few = emptyStroke(), n = s.x.length, way = (i: number): number => Math.atan2(s.y[i]! - s.y[i - 1]!, s.x[i]! - s.x[i - 1]!);
  let turned = 0, last = 0;
  for (let i = 0; i < n; i++) {
    if (i > 1) { const d = way(i) - way(i - 1); turned += Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }
    const ends = i < 14 || i > n - 15 ? 3 : 18;
    if (i && i < n - 1 && turned < 0.3 && s.l[i]! - last < ends) continue;
    turned = 0; last = s.l[i]!;
    for (const key of ["x", "y", "r", "t", "l"] as const) few[key].push(s[key][i]!);
  }
  return few;
}

/** A stroke as the words of one SVG path. */
export function pathOf(stroke: Stroke, unit: number): string {
  const to = new Words(unit);
  outline(to, fewer(stroke));
  return to.d;
}
