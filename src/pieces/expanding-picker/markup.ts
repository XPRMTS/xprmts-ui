import { attributes, html, type Html } from "../../core/index.ts";
import type { AccentName } from "../../tokens/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface Thing {
  /** What the form sends, and what the events carry. */
  readonly value: string;
  /** A short, plain name: it has to fit into the open field. */
  readonly name: string;
  /** One more line, seen under the name while the thing is open. */
  readonly detail?: string;
  /** Its own colour, as CSS writes it. The deep tone, the light and all the button shows of a colour are made from it. */
  readonly colour?: string;
  /** Or one of the library's accents, for a thing that is an accent. */
  readonly accent?: AccentName;
}

export interface Choice {
  /** What the row is called for a screen reader. Not the words of the title: they would be heard twice. */
  readonly label: string;
  /** The name of the form field. */
  readonly field: string;
  /** Two to six. The first is open, unless another is in use. */
  readonly things: readonly Thing[];
  /** The value of the one in use. Left out, nothing has been chosen yet. */
  readonly used?: string | undefined;
}

/** A row of slices, one of them open: radio buttons, so it is a choice without any script. (In Chromium a stretched fieldset gives them no height.) */
export const choiceMarkup = ({ label, field, things, used }: Choice): Html => html`<div class="xpui-expanding-picker__choice" role="radiogroup" aria-label="${label}">${things.map(({ value, name, detail, colour, accent }) => {
      const look = accent && { "data-xpui-accent": accent };
      const deep = { "data-xpui-ground": "light", ...look };
      const radio = { type: "radio", name: field, value, ...(used === undefined ? { required: "" } : value === used && { checked: "" }) };
      const own = colour !== undefined && { style: `--xpui-expanding-picker-colour: ${colour}` };
      return html`
    <label ${attributes({ class: "xpui-expanding-picker__field", ...look, ...own })}>
      <input ${attributes({ class: "xpui-expanding-picker__radio", ...radio })}>
      <span class="xpui-expanding-picker__body">
        <span ${attributes({ class: "xpui-expanding-picker__deep", ...deep })}></span>
        <span ${attributes({ class: "xpui-expanding-picker__words", ...deep })}><span class="xpui-expanding-picker__name">${name}</span>${detail === undefined ? "" : html` <span class="xpui-expanding-picker__detail">${detail}</span>`}</span>
      </span>
    </label>`;
    })}
  </div>`;

export interface ChooseWords {
  readonly choose: string;
  /** While the page works on it. Only for a page that takes its time. */
  readonly working?: string;
  readonly chosen: string;
  /** When the page said no. */
  readonly failed?: string;
  /** Then it also stands in place of the count, for who sees it. Short. */
  readonly notDone?: string;
  readonly inUse: string;
  /** Where in the row the open one stands. `{at}` and `{all}` are numbers. */
  readonly count: string;
  /** For a screen reader, when it is done. `{name}` is the one that was chosen. */
  readonly heard: string;
  /** For a screen reader, when the page said no. */
  readonly heardFailed?: string;
}

/** What stands at the foot: where you are in the row, and the button. It rests on the one in use. */
export const chooseMarkup = ({ choose, working, chosen, failed, notDone, inUse, count, heard, heardFailed }: ChooseWords): Html =>
  html`<span ${attributes({ class: "xpui-expanding-picker__count", "aria-hidden": "true", "data-xpui-words": count, ...(notDone !== undefined && { "data-xpui-failed": notDone }) })}></span>${buttonMarkup({
    label: choose,
    done: chosen,
    resting: inUse,
    ...(working !== undefined && { working }),
    ...(failed !== undefined && { failed }),
    size: "small",
    className: "xpui-expanding-picker__choose",
    extra: { type: "submit" },
  })}<span class="xpui-expanding-picker__in-use" hidden>${inUse}</span><span ${attributes({
    class: "xpui-expanding-picker__status",
    role: "status",
    "data-xpui-chosen": heard,
    ...(heardFailed !== undefined && { "data-xpui-failed": heardFailed }),
  })}></span>`;
