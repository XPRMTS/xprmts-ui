import { html, type Html } from "../../core/index.ts";
import { shapeOf, VOICES, type Sound } from "../../behaviours/sound.ts";
import { AXIS_MS } from "./sound-kit.ts";

/** The sounds the card shows, in their order, with their names. The kit has `tick` too, which needs no plate of its own. */
export const SHOWN: readonly { readonly sound: Sound; readonly name: string }[] = [
  { sound: "open", name: "Open" },
  { sound: "close", name: "Close" },
];

/** The drawing's box: one column a unit, the middle line at half the height. */
const COLUMNS = 60;
const HIGH = 40;

/**
 * A sound's shape as one area, mirrored on the middle line: its loudest moment in every 2.5 ms, from the same numbers that make
 * it, so the picture is the sound. Drawn here, once, as the markup is made: it needs no script.
 */
export function shapePath(sound: Sound): string {
  const half = HIGH / 2;
  const heights = shapeOf(sound, COLUMNS, AXIS_MS);
  const at = (h: number): number => Math.max(0.4, h * (half - 1)); // never thinner than a hairline, so silence is a line
  const top = heights.map((h, x) => `L${x + 0.5} ${(half - at(h)).toFixed(2)}`).join("");
  const bottom = heights.map((h, x) => `L${x + 0.5} ${(half + at(h)).toFixed(2)}`).reverse().join("");
  return `M0 ${half}${top}L${COLUMNS} ${half}${bottom}Z`;
}

const drawing = (path: string): Html =>
  html`<svg class="xpui-sound-kit__drawing" viewBox="0 0 ${COLUMNS} ${HIGH}" preserveAspectRatio="none" focusable="false"><path d="${path}"/></svg>`;

/** What a plate shows: the shape, the name and the length. The lit copy over it is the same, in the accent's ink. */
const face = (name: string, ms: number, path: string): Html =>
  html`<span class="xpui-sound-kit__shape">${drawing(path)}</span><span class="xpui-sound-kit__foot"><span class="xpui-sound-kit__name">${name}</span><span class="xpui-sound-kit__length">${ms} ms</span></span>`;

/**
 * One plate: a button that plays its sound. Its name for a screen reader is "Play the Open sound, 140 ms", and what is drawn is hidden from one. It is disabled in the
 * markup, so that without a script, or without Web Audio, it is a picture and not a button that does nothing.
 */
const plate = (sound: Sound, name: string): Html => {
  const { ms } = VOICES[sound];
  const path = shapePath(sound);
  return html`<button class="xpui-sound-kit__plate" type="button" data-xpui-sound-name="${sound}" disabled><span class="xpui-sound-kit__face" aria-hidden="true">${face(name, ms, path)}</span><span class="xpui-sound-kit__heard" aria-hidden="true"><span class="xpui-sound-kit__face">${face(name, ms, path)}</span></span><span class="xpui-sound-kit__said">Play the ${name} sound, ${ms} ms</span></button>`;
};

/** The card: open and close side by side, with the cut between them. */
export const soundKitMarkup = (root: Html): Html => html`<div ${root}>${SHOWN.map(({ sound, name }) => plate(sound, name))}</div>`;
