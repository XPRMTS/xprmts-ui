import { bulgesOf, flatOf, type Stand } from "./halves.ts";
import { throughLight, type Lab, type Lit } from "./glow.ts";

const inkOf = (lab: Lab, pale: number, brightest: number, alpha = 1): string =>
  `rgb(${throughLight(lab, pale, brightest).map((part) => Math.round(255 * (part <= 0.0031308 ? 12.92 * part : 1.055 * part ** (1 / 2.4) - 0.055))).join(" ")} / ${alpha.toFixed(3)})`;

/** A grey that lets the ground through, as it looks on the dark part under it: the rim and a half would be brighter where both lie. */
const onBed = ([L, a, b, cover = 1]: Lab, bed: Lab): Lab => [bed[0] + (L - bed[0]) * cover, bed[1] + (a - bed[1]) * cover, bed[2] + (b - bed[2]) * cover];

/**
 * The light beside a name, 8 to 16px. It is always one whole disc with one soft edge: what the halves leave open is nearly black
 * (nearly white on a light ground), and a fine rim in the light's own colour runs all the way round, so that never touches the
 * ground. `across` is the disc in the screen's own pixels, and the canvas is twice as wide, for a little glow. A `ring` keeps it
 * apart from a picture that it lies on.
 */
export function paintSmall(canvas: HTMLCanvasElement, across: number, stand: Stand, lit: Lit & { readonly bed: Lab }, ring?: { readonly color: string; readonly width: number }): boolean {
  const pen = canvas.getContext("2d");
  if (!pen) return false;
  if (canvas.width !== across * 2 || canvas.height !== across * 2) canvas.width = canvas.height = across * 2;
  const brightest = lit.onDark ? 0.96 : 0.93;
  const r = across / 2;
  const unit = across / 12;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, across * 2, across * 2);
  // an odd disc has its middle in the middle of a pixel
  const odd = across % 2;
  pen.translate(across + odd / 2, across + odd / 2);

  pen.fillStyle = inkOf(lit.bed, 0, brightest);
  pen.beginPath();
  pen.arc(0, 0, r, 0, 7);
  pen.fill();

  // only the disc takes ink from here on, so its edge is drawn once and stays smooth
  pen.globalCompositeOperation = "source-atop";
  // the rim lies under the halves, so it only shows where they leave the disc open. It goes past the edge, which cuts it
  pen.fillStyle = inkOf(onBed(lit.front, lit.bed), lit.pale, brightest);
  pen.beginPath();
  pen.arc(0, 0, r + 1, 0, 7);
  pen.arc(0, 0, r - Math.max(1, unit), 7, 0, true);
  pen.fill("evenodd");

  pen.save();
  pen.rotate(stand.turn);
  // where the halves touch, their seam goes between two pixels; a gap around the middle does that by itself
  pen.translate((odd / 2) * Math.max(0, 1 - stand.apart * unit), 0);
  // on edge a half stays a few pixels thick, or there would be next to nothing to see halfway through a turn
  const [out, back] = bulgesOf(stand, 0.32).map((bulge) => bulge * unit) as [number, number];
  const high = stand.radius * unit;
  // where the seam lies across the pixels, the one half goes a little under the other, or a dark line would show between them
  const under = 0.8 * Math.abs(Math.sin(2 * stand.turn)) * Math.max(0, 1 - flatOf(stand) * unit);
  for (const way of [1, -1]) {
    pen.save();
    pen.scale(way, way);
    pen.translate(flatOf(stand) * unit, stand.slip * unit);
    pen.fillStyle = inkOf(onBed(way > 0 ? lit.back : lit.front, lit.bed), lit.pale, brightest);
    pen.beginPath();
    pen.ellipse(0, 0, out, high, 0, -Math.PI / 2, Math.PI / 2);
    pen.ellipse(0, 0, back, high, 0, Math.PI / 2, (3 * Math.PI) / 2);
    if (way > 0 && under > 0) pen.rect(-under, -high, under * 2, high * 2);
    pen.fill();
    pen.restore();
  }
  pen.restore();

  pen.globalCompositeOperation = "destination-over";
  if (ring) {
    pen.fillStyle = ring.color;
    pen.beginPath();
    pen.arc(0, 0, r + ring.width, 0, 7);
    pen.fill();
  }
  const strength = (lit.level * 0.62 + lit.swell * 0.2) * (lit.onDark ? 0.5 : 0.4);
  if (strength > 0.004) {
    const glow = pen.createRadialGradient(0, 0, r * 0.9, 0, 0, across);
    for (const at of [0, 0.25, 0.5, 0.75, 1]) glow.addColorStop(at, inkOf(lit.light, lit.pale, 0.96, strength * (1 - at) ** 2));
    pen.fillStyle = glow;
    pen.fillRect(-across * 2, -across * 2, across * 4, across * 4);
  }
  pen.globalCompositeOperation = "source-over";
  return true;
}
