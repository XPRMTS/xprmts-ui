import { attributes, html, type Html } from "../../core/index.ts";

/** What one person said, in their words, with who they are. `picture` is a square photo of them, given by the page. */
export interface Said {
  readonly words: string;
  readonly name: string;
  readonly role?: string;
  readonly picture?: string;
}
/**
 * A place still to be filled: the length of the words that will stand there, in lines, and how far the last one runs, from
 * 0.2 to 1. It is drawn as a form, with the lines to write on and their names.
 */
export interface Blank {
  readonly lines: number;
  readonly last: number;
}
export type Voice = Said | Blank;

const isBlank = (voice: Voice): voice is Blank => "lines" in voice;
const two = (n: number): string => String(n).padStart(2, "0");
const between = (low: number, value: number, high: number): number => Math.min(high, Math.max(low, Number.isFinite(value) ? value : low));

/** Four places of four lengths, so that they read as four different people and never as one placeholder four times. */
export const BLANKS: readonly Blank[] = [
  { lines: 4, last: 0.62 },
  { lines: 2, last: 0.4 },
  { lines: 5, last: 0.3 },
  { lines: 3, last: 0.8 },
];
/** As many places as asked, the four lengths in turn. */
export const blanks = (count: number): Blank[] => Array.from({ length: between(1, Math.round(count), 24) }, (_, i) => BLANKS[i % BLANKS.length]!);

function words(voice: Voice): Html {
  if (!isBlank(voice)) return html`<blockquote class="xpui-testimonials__words"><p>${voice.words}</p></blockquote>`;
  const count = between(1, Math.round(voice.lines), 12);
  const last = `--xpui-testimonials-last: ${Math.round(between(0.2, voice.last, 1) * 100)}%`;
  return html`<blockquote class="xpui-testimonials__words" data-xpui-blank>${Array.from({ length: count }, (_, i) =>
    i === 0
      ? html`<span class="xpui-testimonials__line" ${attributes(count === 1 ? { style: last } : {})}><span class="xpui-testimonials__caption">Their words</span></span>`
      : html`<span class="xpui-testimonials__line" ${attributes(i === count - 1 ? { style: last } : {})}></span>`,
  )}</blockquote>`;
}

function who(voice: Voice): Html {
  if (isBlank(voice))
    return html`<figcaption class="xpui-testimonials__who" data-xpui-blank><span class="xpui-testimonials__face" aria-hidden="true"></span><span class="xpui-testimonials__names"><span class="xpui-testimonials__name"><span class="xpui-testimonials__caption">Name</span></span><span class="xpui-testimonials__role"><span class="xpui-testimonials__caption">Role</span></span></span></figcaption>`;
  const face = voice.picture ? html`<span class="xpui-testimonials__face"><img class="xpui-testimonials__picture" ${attributes({ src: voice.picture, alt: "", draggable: "false" })}></span>` : "";
  const role = voice.role ? html`<span class="xpui-testimonials__role">${voice.role}</span>` : "";
  return html`<figcaption class="xpui-testimonials__who">${face}<span class="xpui-testimonials__names"><span class="xpui-testimonials__name">${voice.name}</span>${role}</span></figcaption>`;
}

/**
 * A slice for each voice, and the voices. The slices come first, so that Tab reaches the chosen one before its voice; the stylesheet sets
 * them beside the stage. `lit` is the one that is shown first. Without a script all of them stand one under
 * the other and the slices are not there: everything can still be read. The script gives the slices and the voices their names for
 * a screen reader, as tabs and their panels.
 */
export function voicesMarkup(voices: readonly Voice[], lit = 0, label = "What people say"): Html {
  const all = voices.length;
  if (all === 0) return html``; // no voices, nothing drawn: not an empty tablist and a hairline box
  const on = between(0, Math.round(lit), Math.max(0, all - 1));
  return html`<div class="xpui-testimonials__column" role="tablist" aria-orientation="vertical" ${attributes({ "aria-label": label })}>${voices.map(
    (_, i) =>
      html`<button class="xpui-testimonials__slice" type="button" role="tab" ${attributes({ "aria-selected": i === on ? "true" : "false", tabindex: i === on ? "0" : "-1" })}><span class="xpui-testimonials__number">${two(i + 1)}</span><span class="xpui-testimonials__said"> of ${two(all)}</span></button>`,
  )}</div><div class="xpui-testimonials__stage"><div class="xpui-testimonials__voices">${voices.map(
    (voice, i) => html`<figure class="xpui-testimonials__voice"><p class="xpui-testimonials__count" aria-hidden="true"><bdi>${two(i + 1)} of ${two(all)}</bdi></p>${words(voice)}${who(voice)}</figure>`,
  )}</div></div>`;
}
