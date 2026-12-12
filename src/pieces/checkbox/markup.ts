import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";
import { defaults } from "./checkbox.ts";
import { countWords, fillOf } from "./fill.ts";

export interface Checkbox {
  /** Left out where the box stands alone, as in a table. Then it needs an `aria-label` in `extra`. */
  readonly words?: string | Html;
  readonly name?: string;
  /** What the form sends for it. Without one the browser sends "on". */
  readonly value?: string;
  readonly checked?: boolean;
  readonly disabled?: boolean;
  /** It has to be ticked before the form goes out. */
  readonly required?: boolean;
  /** What is wrong while it is not ticked, below the words. It keeps its room, and shows once someone has tried without it. */
  readonly trouble?: string;
  /** A server that has refused it sends it so, and the trouble shows from the start. */
  readonly refused?: boolean;
  /** Anything else for the input: `id`, `form`, `aria-label`. */
  readonly extra?: Readonly<Record<string, string>>;
}

export interface CheckboxList {
  /** The question above the boxes. Several boxes need one. */
  readonly title?: string;
  /** The words for a box that stands for all the others. */
  readonly all?: string;
  /** The count beside it in another language, such as "{on} von {all}". */
  readonly count?: string;
  readonly boxes: readonly Checkbox[];
  /** All of them off. */
  readonly disabled?: boolean;
}

const LONG_WORD = /[\p{L}\p{M}\p{N}]{14}/u;
/** A long word may be broken where the place is narrow. The stylesheet can't count letters. */
const wordsAttributes = (words: string | Html): Html =>
  attributes({ class: "xpui-checkbox__words", ...(LONG_WORD.test(String(words).replace(/<[^>]*>/g, " ")) && { "data-xpui-long": "" }) });

const tick = html`<svg class="xpui-checkbox__tick" viewBox="0 0 24 24"><path d="M6.6 12.6l3.7 3.7 7.3-8.2"/></svg>`;
const drawing = (at?: number): Html =>
  html`<span class="xpui-checkbox__box" aria-hidden="true" ${at === undefined ? "" : html`style="--xpui-checkbox-at: ${at}"`}><span class="xpui-checkbox__fill xpui-cut__block">${tick}</span><svg class="xpui-checkbox__rest xpui-cut__slice"><rect class="xpui-checkbox__ring"/></svg></span>`;

/** A row to add to a list that is on the page already. */
export function checkboxRow({ words, name, value, checked, disabled, required, trouble, refused, extra }: Checkbox): Html {
  const input = attributes({
    class: "xpui-checkbox__input",
    type: "checkbox",
    ...(name !== undefined && { name }),
    ...(value !== undefined && { value }),
    ...(checked && { checked: "" }),
    ...(disabled && { disabled: "" }),
    ...(required && { required: "" }),
    ...(refused && { "aria-invalid": "true" }),
    ...extra,
  });
  return html`<label class="xpui-checkbox__row"><input ${input}>${drawing()}${words === undefined ? "" : html`<span ${wordsAttributes(words)}><span>${words}</span>${trouble === undefined ? "" : html` <span class="xpui-checkbox__trouble">${needsAttention()}<span>${trouble}</span></span>`}</span>`}</label>`;
}

/** It has no name, so a form sends nothing for it, and it opens as full as the list, also before the script is there. */
function allRow(words: string, count: string, boxes: readonly Checkbox[]): Html {
  const counted = boxes.filter(({ disabled }) => !disabled);
  const on = counted.filter(({ checked }) => checked).length;
  const isAll = on > 0 && on === counted.length;
  return html`<label class="xpui-checkbox__row" data-xpui-all><input class="xpui-checkbox__input" type="checkbox" ${isAll ? html`checked` : ""}>${drawing(fillOf(on, counted.length))}<span ${wordsAttributes(words)}><span>${words}</span></span> <span class="xpui-checkbox__count">${countWords(count, on, counted.length)}</span></label>`;
}

/** Boxes inside another piece. They carry no `data-xpui`, so no script on the page mounts them by itself. */
export const checkboxMarkup = ({ className, ...list }: CheckboxList & { readonly className?: string }): Html =>
  checkboxTag(
    attributes({
      class: className === undefined ? "xpui-checkbox" : `xpui-checkbox ${className}`,
      ...(list.count !== undefined && { "data-xpui-count": list.count }),
    }),
    list,
  );

export function checkboxTag(root: Html, { title, all, count = defaults.count, boxes, disabled }: CheckboxList): Html {
  const rows = html`${all === undefined ? "" : html`${allRow(all, count, boxes)}\n  `}${boxes.map((one, i) => html`${i === 0 ? "" : "\n  "}${checkboxRow(one)}`)}`;
  if (title === undefined && all === undefined && boxes.length === 1) return html`<div ${root}>${disabled ? checkboxRow({ ...boxes[0]!, disabled }) : rows}</div>`;
  return html`<fieldset ${root} ${disabled ? html`disabled` : ""}>${title === undefined ? "" : html`
  <legend class="xpui-checkbox__title">${title}</legend>`}
  ${rows}
</fieldset>`;
}
