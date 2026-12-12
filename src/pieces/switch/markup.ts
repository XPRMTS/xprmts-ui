import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

/** The line under the name, in words of its own for each moment. */
export interface SwitchWords {
  readonly on: string;
  readonly off: string;
  /** While it is being turned on, or off. */
  readonly turningOn?: string;
  readonly turningOff?: string;
  /** After a change that did not happen: what is wrong, and what to do now. */
  readonly failed?: string;
}

export interface Switch {
  readonly name: string | Html;
  /** One line for on and off alike, or a line for each. */
  readonly words?: string | SwitchWords;
  /** The name a form sends, with `value`, or "on" without one. */
  readonly field?: string;
  readonly value?: string;
  readonly on?: boolean;
  readonly disabled?: boolean;
  /** A server can send it as it stands: at work, or failed. */
  readonly state?: "working" | "failed";
  /** Anything else for the input: `id`, `form`, `aria-label`. */
  readonly extra?: Readonly<Record<string, string>>;
}

/** The edge of a part that moves: the rounded one around the whole track, and a line at each cut. What is outside the part is cut off. */
const edge = (more: Readonly<Record<string, string>>, cuts: readonly string[]): Html =>
  html`<svg class="xpui-switch__edge" ${attributes(more)}><rect class="xpui-switch__ring"/>${cuts.map((cut) => html`<rect class="${`xpui-switch__cut xpui-switch__cut--${cut}`}"/>`)}</svg>`;

const track = html`<span class="xpui-switch__track" aria-hidden="true"><span class="xpui-switch__on"></span><span class="xpui-switch__off">${edge({}, ["off"])}</span><span class="xpui-switch__slice" data-xpui-pair>${edge({ "data-xpui-pair": "" }, ["start", "end"])}</span></span>`;

const LONG_WORD = /[\p{L}\p{M}\p{N}]{14}/u;

/** A long word may be broken where the place is narrow. The stylesheet can't count letters. */
function wordsMarkup(name: string | Html, words: string | SwitchWords | undefined): Html {
  const inside = html`<span class="xpui-switch__name">${name}</span>${words === undefined ? "" : html` ${line(words)}`}`;
  const isLong = LONG_WORD.test(String(inside).replace(/<[^>]*>/g, " "));
  return html`<span ${attributes({ class: "xpui-switch__words", ...(isLong && { "data-xpui-long": "" }) })}>${inside}</span>`;
}

function line(words: string | SwitchWords): Html {
  const { on, off, turningOn = "Turning on", turningOff = "Turning off", failed = "That failed. Press to try again" } = typeof words === "string" ? { on: words, off: words } : words;
  const say = (name: string, text: string): Html => html`<span class="${`xpui-switch__${name}`}">${text}</span>`;
  // the same words for both are one line, so that nothing blinks between them
  const rest = on === off ? say("is-off xpui-switch__is-on", on) : html`${say("is-off", off)}${say("is-on", on)}`;
  return html`<span class="xpui-switch__line">${rest}${say("turning-on", turningOn)}${say("turning-off", turningOff)}<span class="xpui-switch__failed">${needsAttention()}<span>${failed}</span></span></span>`;
}

/** A switch inside another piece. It carries no `data-xpui`, so no script on the page mounts it by itself. */
export const switchMarkup = ({ className, ...one }: Switch & { readonly className?: string }): Html =>
  switchTag(
    attributes({
      class: className === undefined ? "xpui-switch" : `xpui-switch ${className}`,
      ...(one.state && { "data-xpui-state": one.state }),
    }),
    one,
  );

/** `root` already says the state, as a piece's own root does. */
export function switchTag(root: Html, { name, words, field, value, on, disabled, state, extra }: Switch): Html {
  const input = attributes({
    class: "xpui-switch__input",
    type: "checkbox",
    role: "switch",
    ...(field !== undefined && { name: field }),
    ...(value !== undefined && { value }),
    ...(on && { checked: "" }),
    ...(disabled && { disabled: "" }),
    ...(state === "working" && { "aria-busy": "true" }),
    ...extra,
  });
  return html`<div ${root}>
  <label class="xpui-switch__row">${wordsMarkup(name, words)}<span class="xpui-switch__box"><input ${input}>${track}</span></label>
  <span class="xpui-switch__said" role="status"></span>
</div>`;
}
