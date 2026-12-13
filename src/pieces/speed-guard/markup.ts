import { html, type Html } from "../../core/index.ts";
import { LEVELS, type Level } from "../../behaviours/speed.ts";

/** The words of the four levels, as a visitor reads them. */
export const NAMES: Readonly<Record<Level, string>> = { full: "Full", light: "Light", lean: "Lean", still: "Still" };

/** How many new pictures one second of film has at each level: film on twos, threes and fours, and one held frame. */
export const NEW_PICTURES: Readonly<Record<Level, number>> = { full: 12, light: 8, lean: 6, still: 1 };

/** The twelve frames of one second: a solid one is a new picture, a hairline one holds the picture before it. */
const SECOND = 12;
const isNew = (level: Level, frame: number): boolean => new Set(Array.from({ length: NEW_PICTURES[level] }, (_, i) => Math.floor((i * SECOND) / NEW_PICTURES[level]))).has(frame);

/** One level: its name, and one second of film at it. The strip is a picture of the rule, so a screen reader skips it. */
const level = (name: Level): Html =>
  html`<li class="xpui-speed-guard__level" data-xpui-level="${name}"><span class="xpui-speed-guard__name">${NAMES[name]}</span><span class="xpui-speed-guard__second" aria-hidden="true">${Array.from({ length: SECOND }, (_, frame) =>
    isNew(name, frame) ? html`<span class="xpui-speed-guard__frame" data-xpui-new></span>` : html`<span class="xpui-speed-guard__frame"></span>`,
  )}</span><span class="xpui-speed-guard__rate">${NEW_PICTURES[name] === 1 ? "Held" : NEW_PICTURES[name] + " fps"}</span></li>`;

/** The four levels, the fullest first. Nothing says which one is this browser's until the script has asked. */
export const levels = (): Html => html`${LEVELS.map(level)}`;
