import { attributes, html, type Html } from "../../core/index.ts";
import type { AccentName } from "../../tokens/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface Colour {
  /** What the form sends, and what the events carry. */
  readonly value: string;
  /** A short, plain name: it has to fit into the open field. */
  readonly name: string;
  /** Where its two tones come from. Without it, set `--xpui-card-deep` and `--xpui-card-tone` on the field. */
  readonly accent?: AccentName;
}

export interface Choice {
  /** Heard before the names, never seen. */
  readonly legend: string;
  /** The name of the form field. */
  readonly field: string;
  readonly colours: readonly Colour[];
  /** The one in use. */
  readonly used: string;
}

/** A row of slices, one of them open: radio buttons in a fieldset, so it is a choice without any script. */
export const choiceMarkup = ({ legend, field, colours, used }: Choice): Html => html`<fieldset class="xpui-card__choice">
    <legend class="xpui-card__legend">${legend}</legend>
    ${colours.map(({ value, name, accent }) => {
      const own = accent && { "data-xpui-accent": accent };
      const deep = { "data-xpui-ground": "light", ...own };
      return html`<label ${attributes({ class: "xpui-card__field", ...own })}><input ${attributes({ class: "xpui-card__radio", type: "radio", name: field, value, ...(value === used && { checked: "" }) })}><span ${attributes({ class: "xpui-card__deep", ...deep })}></span><span ${attributes({ class: "xpui-card__name", ...deep })}>${name}</span></label>`;
    })}
  </fieldset>`;

export interface ChooseWords {
  readonly choose: string;
  readonly chosen: string;
  readonly inUse: string;
  /** Where in the row the open colour stands. `{at}` and `{all}` are numbers. */
  readonly count: string;
}

/** What stands at the foot of a card with a choice: where you are in the row, and the button. It rests on the colour in use. */
export const chooseMarkup = ({ choose, chosen, inUse, count }: ChooseWords): Html =>
  html`<span class="xpui-card__count" aria-hidden="true" data-xpui-words="${count}"></span>${chooseButton(choose, chosen, inUse)}`;

const chooseButton = (label: string, done: string, resting: string): Html =>
  buttonMarkup({ label, done, resting, size: "small", className: "xpui-card__choose", extra: { type: "submit" } });
