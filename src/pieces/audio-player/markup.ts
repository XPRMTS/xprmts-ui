/* xpui-lint: plays-when-pressed */
import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

export interface Sound {
  readonly src: string;
  readonly title: string;
  /** Both from `node src/pieces/audio-player/measure.ts <file>`. Without them there is a plain line until the first press. */
  readonly seconds?: number;
  readonly shape?: readonly number[];
  /** A line for whoever copies the markup, written as an HTML comment in front of the audio element. */
  readonly comment?: string;
}

/** The words of the button. One follows the other along one edge, so their order is the order they come in. */
const words = { again: "Try again", play: "Play", load: "Loading", pause: "Pause" };

export function audioPlayerTag(root: Html, { src, title, seconds, shape, comment }: Sound): Html {
  const measured = { ...(seconds && { "data-xpui-seconds": `${seconds}` }), ...(shape?.length && { "data-xpui-shape": shape.join(" ") }) };
  const drawing = html`<div class="xpui-audio-player__near"></div><svg class="xpui-audio-player__drawing"><path/><svg/></svg>`;
  return html`<div ${root} role="group" aria-label="${title}" ${attributes(measured)}>
    ${comment ? html`<!-- ${comment} -->
    ` : ""}<audio class="xpui-audio-player__own" preload="none" src="${src}" controls></audio>
    <div class="xpui-audio-player__times" aria-hidden="true"><span class="xpui-audio-player__at"></span><span class="xpui-audio-player__problem">${needsAttention()}Didn’t load</span><span class="xpui-audio-player__left"></span></div>
    <div class="xpui-audio-player__plate">
      <div class="xpui-audio-player__sound" aria-hidden="true"><div class="xpui-audio-player__rest">${drawing}</div><div class="xpui-audio-player__played">${drawing}</div></div>
      <input class="xpui-audio-player__range" type="range" min="0" max="100" value="0" step="1" aria-label="Place in ${title}">
    </div>
    <div class="xpui-audio-player__foot">
      <span class="xpui-audio-player__title">${title}</span>
      <button class="xpui-audio-player__button" type="button">${Object.entries(words).map(([state, word]) => html`<span data-xpui-word="${state}">${word}</span>`)}</button>
    </div>
  </div>`;
}
