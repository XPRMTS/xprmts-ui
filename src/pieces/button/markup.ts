import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

export type ButtonState = "ready" | "working" | "failed" | "resting" | "disabled";

/** What the button says. Only `label` is needed: a state without words of its own keeps the label. */
export interface ButtonWords {
  /** Words, or words and an icon. */
  readonly label: string | Html;
  readonly working?: string | Html;
  /** Comes with a tick in front of it. */
  readonly done?: string | Html;
  /** Comes with the sign for "needs attention" in front of it. */
  readonly failed?: string | Html;
  /** While there is nothing to do here, as in "In use". */
  readonly resting?: string | Html;
}

export interface ButtonMarkup extends ButtonWords {
  /** "main" is the block with the slice: one to a view. */
  readonly kind?: "main" | "quiet" | "bare";
  readonly size?: "small" | "medium" | "large";
  /** "none" for one of a pair on a surface: no slice until it works, and none afterwards. */
  readonly slice?: "end" | "none";
  /** "trouble" for what can't be taken back, as in "Delete": pointed at or pressed, all of it takes the colour of trouble. */
  readonly tone?: "plain" | "trouble";
  /** "only" where the label is an icon and nothing else: as wide as it is high. Say what it does in `extra`, as `aria-label`. */
  readonly icon?: "only";
  /** A server can send the button as it stands: working, or failed. */
  readonly state?: ButtonState;
  /** A class of the piece around it, such as `xpui-dialog__close`. */
  readonly className?: string;
  /** Anything else for the tag: `type`, `name`, `aria-controls`. */
  readonly extra?: Readonly<Record<string, string>>;
}

/**
 * A button inside another piece. It carries no `data-xpui`, so no script on the page mounts it by itself: the piece around
 * it does, with `mount` from button.ts, and takes it down again.
 */
export function buttonMarkup({ kind = "main", size = "medium", slice = "end", tone = "plain", icon, state = "ready", className, extra, ...words }: ButtonMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-button" : `xpui-button ${className}`,
    ...(kind !== "main" && { "data-xpui-kind": kind }),
    ...(size !== "medium" && { "data-xpui-size": size }),
    ...(slice !== "end" && { "data-xpui-slice": slice }),
    ...(tone !== "plain" && { "data-xpui-tone": tone }),
    ...(icon && { "data-xpui-icon": icon }),
    ...(state !== "ready" && { "data-xpui-state": state }),
  });
  return buttonTag(root, words, state, extra);
}

const tick = html`<svg class="xpui-button__tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.4 8.4l3 3 6.2-6.6"/></svg>`;

const signs: Readonly<Record<string, Html>> = { done: tick, failed: needsAttention() };

/** A word the button may break. The script looks again, for words that were written by hand. */
const LONG_WORD = /[\p{L}\p{M}\p{N}]{14}/u;

/** `root` already says the state in `data-xpui-state`, as a piece's own root does. */
export function buttonTag(root: Html, { label, working, done, failed, resting }: ButtonWords, state: ButtonState, extra: Readonly<Record<string, string>> = {}): Html {
  const tag = attributes({
    type: "button",
    ...(state === "disabled" && { disabled: "" }),
    ...(state === "working" && { "aria-busy": "true", "aria-disabled": "true" }),
    ...(state === "resting" && { "aria-disabled": "true" }),
    ...([label, working, done, failed, resting].some((words) => LONG_WORD.test(String(words ?? "").replace(/<[^>]*>/g, " "))) && { "data-xpui-long": "" }),
    ...extra,
  });
  const say = (name: string, words: string | Html | undefined): Html | string =>
    words === undefined ? "" : html`<span class="${`xpui-button__${name}`}">${signs[name] ?? ""}${words}</span>`;
  return html`<button ${root} ${tag}><span class="xpui-button__body"><span class="xpui-button__block xpui-cut__block"><span class="xpui-button__words">${say("label", label)}${say("working", working)}${say("done", done)}${say("failed", failed)}${say("resting", resting)}</span></span><span class="xpui-button__slice xpui-cut__slice" aria-hidden="true"></span></span></button>`;
}
