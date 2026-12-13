import { attributes, html, type Html } from "../../core/index.ts";
import { outlineOf, standOf, states, type Status } from "./halves.ts";

export interface StatusLight {
  readonly state?: Status;
  readonly size?: "small" | "large";
  readonly words?: Readonly<Record<Status, string>>;
  /** Whose state it is, such as "Chat". A screen reader hears it with the word when that changes, for a page with several. */
  readonly of?: string;
}

const WORDS: Readonly<Record<Status, string>> = { online: "Online", busy: "Busy", away: "Away", offline: "Offline" };

/** The light itself, as it stands without a script. */
function point(state: Status, isLarge: boolean): Html {
  const half = (name: "front" | "back"): Html =>
    html`<path class="${`xpui-status-light__${name}`}" fill="currentColor" d="${outlineOf(standOf(state, isLarge), name)}"/>`;
  return html`<span class="xpui-status-light__point" aria-hidden="true"><svg class="xpui-status-light__flat" viewBox="0 0 12 12" data-xpui-accent="berry"><circle class="xpui-status-light__bed" fill="currentColor" cx="6" cy="6" r="5.5"/>${half("back")}${half("front")}</svg><canvas class="xpui-status-light__picture"></canvas></span>`;
}

/** The inside of the piece. All four words are there, so nothing beside it moves when it changes. */
export function statusInside({ state = "online", size = "small", words = WORDS, of }: StatusLight = {}): Html {
  return html`${point(state, size === "large")}<span class="xpui-status-light__words" aria-hidden="true">${states.map(
    (name) => html`<span class="${`xpui-status-light__word xpui-status-light__word--${name}`}">${words[name]}</span>`,
  )}</span><span class="xpui-status-light__said" role="status" ${attributes(of ? { "data-xpui-of": of } : {})}>${of ? `${of}: ` : ""}${words[state]}</span>`;
}

/**
 * Only the light, for another piece that shows a status: an avatar, a badge. It says nothing, so the piece around it puts the state
 * in words. `className` is that piece's own class, to place it, and to give it another size with `--xpui-status-light-size`.
 * `mountsItself` is for a piece that most pages use without a light, and that doesn't bring its script: the light's own script finds it.
 */
export function statusDrawing({ state = "online", size = "small", className, mountsItself = false }: Pick<StatusLight, "state" | "size"> & { readonly className?: string; readonly mountsItself?: boolean } = {}): Html {
  const shows = { class: className ? `xpui-status-light ${className}` : "xpui-status-light", ...(state !== "online" && { "data-xpui-state": state }), ...(size === "large" && { "data-xpui-size": size }), ...(mountsItself && { "data-xpui": "status-light" }) };
  return html`<span ${attributes(shows)}>${point(state, size === "large")}</span>`;
}
