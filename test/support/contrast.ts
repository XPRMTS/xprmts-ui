/** WCAG contrast for the two ways the tokens write a colour: `#rrggbb` and `rgb(r g b / a)`. */

type Rgb = readonly [number, number, number];

function parse(color: string): { rgb: Rgb; alpha: number } {
  if (/^#[0-9a-f]{6}$/i.test(color)) {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
    return { rgb: [r!, g!, b!], alpha: 1 };
  }
  const match = color.match(/^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/);
  if (!match) throw new Error(`cannot read the colour "${color}"`);
  return { rgb: [Number(match[1]), Number(match[2]), Number(match[3])], alpha: Number(match[4]) };
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** The contrast of `front` as it looks lying on `back`, which must be solid. */
export function contrast(front: string, back: string): number {
  const under = parse(back).rgb;
  const { rgb, alpha } = parse(front);
  const seen = rgb.map((channel, i) => channel * alpha + under[i]! * (1 - alpha)) as unknown as Rgb;
  const [light, dark] = [luminance(seen), luminance(under)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}
