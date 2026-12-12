import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

export interface Choice {
  /** What the form sends for it. */
  readonly value: string;
  readonly words: string | Html;
  /** What it means, in one line that is there before anyone chooses. */
  readonly note?: string | Html;
  /** What follows from it, in a line or two. It shows only while this one is chosen. */
  readonly more?: string | Html;
  readonly disabled?: boolean;
  /** Anything else for the input: `id`, `form`. */
  readonly extra?: Readonly<Record<string, string>>;
}

export interface RadioGroup {
  /** The question. */
  readonly title: string;
  /** The name the form sends. Each question on a page needs one of its own: radio buttons with one name are one question. */
  readonly name: string;
  readonly choices: readonly Choice[];
  /** The value of the one that is chosen from the start. */
  readonly chosen?: string;
  /** One has to be chosen before the form goes out. */
  readonly required?: boolean;
  /** What is wrong while none is, below the rows. It keeps its room, and shows once someone has tried without. */
  readonly trouble?: string;
  /** A server that has refused it sends it so, and the trouble shows from the start. */
  readonly refused?: boolean;
  /** All of them off. */
  readonly disabled?: boolean;
}

const mark = html`<svg class="xpui-radio-group__mark" viewBox="0 0 22 22" aria-hidden="true"><circle class="xpui-radio-group__ring" cx="11" cy="11" r="10"/><circle class="xpui-radio-group__dot" cx="11" cy="11" r="5.5"/></svg>`;

function row({ value, words, note, more, disabled, extra }: Choice, { name, chosen, required }: RadioGroup): Html {
  const input = attributes({
    class: "xpui-radio-group__input",
    type: "radio",
    name,
    value,
    ...(value === chosen && { checked: "" }),
    ...(disabled && { disabled: "" }),
    ...(required && { required: "" }),
    ...extra,
  });
  return html`<div class="xpui-radio-group__row"><span class="xpui-radio-group__face"></span><label class="xpui-radio-group__head"><input ${input}>${mark}<span class="xpui-radio-group__words"><span class="xpui-radio-group__name">${words}</span>${note === undefined ? "" : html` <span class="xpui-radio-group__note">${note}</span>`}</span></label>${more === undefined ? "" : html`<p class="xpui-radio-group__more">${more}</p>`}</div>`;
}

/** A question inside another piece. It carries no `data-xpui`, so no script on the page mounts it by itself. `rows` says how it looks. */
export const radioGroupMarkup = ({ className, rows = "cards", ...group }: RadioGroup & { readonly className?: string; readonly rows?: "cards" | "quiet" | "list" }): Html =>
  radioGroupTag(
    attributes({
      class: className === undefined ? "xpui-radio-group" : `xpui-radio-group ${className}`,
      ...(rows !== "cards" && { "data-xpui-rows": rows }),
    }),
    group,
  );

export function radioGroupTag(root: Html, group: RadioGroup): Html {
  const { title, choices, trouble, refused, disabled } = group;
  return html`<fieldset ${root} role="radiogroup" ${refused ? html`aria-invalid="true"` : ""} ${disabled ? html`disabled` : ""}>
  <legend class="xpui-radio-group__title">${title}</legend>
  <div class="xpui-radio-group__block"><div class="xpui-radio-group__rows">
    ${choices.map((one, i) => html`${i === 0 ? "" : "\n    "}${row(one, group)}`)}
  </div></div>${trouble === undefined ? "" : html`
  <p class="xpui-radio-group__trouble">${needsAttention()}<span>${trouble}</span></p>`}
  <p class="xpui-radio-group__said" role="status"></p>
</fieldset>`;
}
